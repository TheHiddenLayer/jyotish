"""Oracle tests for yogas.py: the yoga predicate DSL and the catalog core@1, docs/spec/yogas.md (Y), package E10b.

Expected values come only from the spec text (read from the markdown at test time where it is tabular, so a
transcription slip in yogas.py shows up) and from test/fixtures/external/E10b.json (external vectors: text-clause,
published-example, enumeration), never from the TypeScript engine. The 300-chart incidence guards use the oracle's own
shipped predicates against the a-priori bands of Y §9.4.

Package IR-YO (docs/spec/redesign/IR-YO.md, cited YO §x): the refs, label, fact and figure template of every condition
and item, and the §4.4 varies fields of an undetermined item, decided on the oracle's own window. Its §1 conventions,
§2.4 test and label table and §3.1 template table are read from that markdown at test time; its §7 vectors (RAMAN-300
Charts 2, 6, 8, 10, 12, 20, 66; the text clauses; the derived Ananya charts YO-D-AN and YO-D-AN-Sc) are transcribed
below from §7, on E10b's placed longitudes, and its §4.4 vectors from §4.4.

Run: python -I -m pytest oracle/tests/test_yogas.py
"""

# Run as a script (python -I oracle/tests/test_<unit>.py [more test files, pytest options]): the same run under pytest,
# whose conftest.py puts the oracle's modules on sys.path before the imports below. The further arguments are passed
# on, so the glob form python -I oracle/tests/test_*.py runs every file it names, not the first alone.
if __name__ == "__main__":
    import sys

    import pytest

    raise SystemExit(pytest.main(["-q", "-p", "no:cacheprovider", __file__, *sys.argv[1:]]))

import bisect
import json
import os
import random
import re
import unicodedata
from collections import Counter

import _vec
from _vec import Checker, SIGNS


import swisseph as swe

import astro
import dignity as dg
import dump
import dump_registry
import dump_settings
import functional
import gen_cases
from variants import run as variants
import strength
import yogas as yg

SPEC = _vec.read_spec("yogas.md")
with open(os.path.join(_vec.ROOT, "test", "fixtures", "external", "E10b.json"), encoding="utf-8") as _f:
    FIX = json.load(_f)
VEC = {v["id"]: v for v in FIX["vectors"]}
NINE = ["Su", "Mo", "Ma", "Me", "Ju", "Ve", "Sa", "Ra", "Ke"]
SEVEN = NINE[:7]
VARIANT_RUN = {"yogas": {"gajakesari": "moon-kendra", "kemadruma": "bj-13.3"}}

astro.init()


def _flat(patch, prefix=""):
    """A nested CalcSettings patch as {dotted path: value} (dump_settings.leaf_paths order)."""
    out = {}
    for k, v in patch.items():
        if isinstance(v, dict):
            out.update(_flat(v, prefix + k + "."))
        else:
            out[prefix + k] = v
    return out


def _eval(inp, patch=None, time_known=None):
    tk = inp.get("timeKnown", True) if time_known is None else time_known
    return yg.evaluate(inp["lagna"], inp["lon"], yg.settings(_flat(patch or {})), tk)


def _items(result):
    return {it["key"]: it for it in result["items"]}


def _chart(lagna_sign, signs, deg=15.0):
    """A test chart: the Lagna at `deg` in `lagna_sign`, each graha at `deg` in its sign (dict graha -> sign abbr or
    index); Ke opposite Ra unless given."""
    lon = {}
    for p in NINE:
        if p in signs:
            s = signs[p]
            lon[p] = 30.0 * (SIGNS.index(s) if isinstance(s, str) else s) + deg
    if "Ke" not in lon:
        lon["Ke"] = (lon["Ra"] + 180.0) % 360.0
    ls = SIGNS.index(lagna_sign) if isinstance(lagna_sign, str) else lagna_sign
    return {"lagna": 30.0 * ls + deg, "lon": lon}


# A filler chart (every sign explicit) used by constructed tests: La Ar, Su Ta, Mo Le, Ma Sg, Me Ta, Ju Vi, Ve Ge,
# Sa Aq, Ra Pi, Ke Vi.
FILLER = {"Su": "Ta", "Mo": "Le", "Ma": "Sg", "Me": "Ta", "Ju": "Vi", "Ve": "Ge", "Sa": "Aq", "Ra": "Pi", "Ke": "Vi"}


def _seeded_cases(n=300, seed=1010):
    """The random cases of `gen_cases.py n out --seed seed --edge-fraction 0` (Y §9.4), without the sweph ΔT field
    (SE's own ΔT is used; it moves the Moon by <= ~1.5e-4 deg, far below any sign-level effect in 300 charts)."""
    rng = random.Random(seed)
    return [gen_cases.random_case(rng, i) for i in range(n)]


_CASE_CACHE = {}


def _case_results(patch):
    """yogas_ext of the 300 Y §9.4 cases under a calc patch (cached)."""
    key = json.dumps(patch, sort_keys=True)
    if key not in _CASE_CACHE:
        out = []
        for c in _seeded_cases():
            cc = dict(c, dump_settings={"calc": patch})
            with dump_settings.case_scope(cc):
                out.append(yg.yogas_ext(cc))
        _CASE_CACHE[key] = out
    return _CASE_CACHE[key]


# ---------------------------------------------------------------------------------------------
# Spec transcription checks (Y §1.2, §3.2, §8, §9.5)
# ---------------------------------------------------------------------------------------------


def test_spec_tables():
    """Y §1.2: lords, OWN, EXALT/DEBIL and the neecha-bhanga D/E/X table as printed; consistent with dignity.py."""
    c = Checker("Y §1.2 tables")
    c.eq("LORD = dignity.LORD", yg.LORD, dg.LORD)
    lords = re.search(r"Single Parashari sign lords \(jaimini-misc §1\): (.*?)\.\s", SPEC, re.S).group(1)
    pairs = [t.split() for t in lords.replace("\n", " ").split(",")]
    c.eq("LORD as printed", [p[1] for p in pairs], yg.LORD)
    c.eq("sign order as printed", [p[0] for p in pairs], SIGNS)
    for p in SEVEN:
        c.eq("OWN %s" % p, yg.OWN[p], dg.OWN[p])
        c.eq("EXALT %s = dignity" % p, yg.EXALT[p], dg.EXALT_SIGN[p])
        c.eq("DEBIL %s = dignity" % p, yg.DEBIL[p], dg.DEBIL_SIGN[p])
    c.eq("nodes own no sign", (yg.OWN["Ra"], yg.OWN["Ke"]), ([], []))
    rows = _vec.md_table_after(SPEC, "### 1.2 Lordship and dignity tables")
    c.eq("table rows", [r[0] for r in rows], SEVEN)
    for r in rows:
        p = r[0]
        c.eq("EXALT %s" % p, SIGNS[yg.EXALT[p]], r[1])
        c.eq("DEBIL %s" % p, SIGNS[yg.DEBIL[p]], r[2])
        c.eq("D %s" % p, yg.NB_D[p], r[3].split()[0])
        c.eq("E %s" % p, yg.NB_E[p], r[4].split()[0])
        c.eq("X %s" % p, yg.NB_X[p] if yg.NB_X[p] is not None else "none", r[5])
        c.eq("never its own dispositor %s" % p, yg.NB_D[p] != p, True)
        c.eq("DEBIL not an own sign %s" % p, yg.DEBIL[p] in yg.OWN[p], False)
    c.done()


def _bt(cell):
    return re.findall(r"`([^`]+)`", cell)


def test_spec_catalog():
    """Y §3.2: ids, ruleVariant, minor, source.text and source.ref of every catalog row, as printed."""
    c = Checker("Y §3.2 catalog")
    rows = _vec.md_table_after(SPEC, "### 3.2 Catalog `core@1`")
    c.eq("15 rows", [r[0] for r in rows], [str(i) for i in range(1, 16)])
    gk = yg.GAJAKESARI_VARIANTS
    km = yg.KEMADRUMA_VARIANTS
    for r in rows:
        ids = _bt(r[1])
        family = ids[0].split(".")[0]
        full = [family + t if t.startswith(".") else t for t in ids]
        variants_ = _bt(r[3])
        minor = r[4].strip("*") == "yes"
        texts = [t.strip() for t in r[5].split(" / ")]
        refs = [t.strip() for t in r[6].split(" / ")]
        if family == "gajakesari":
            c.eq("gajakesari variants", list(gk), variants_)
            c.eq("gajakesari sources", [gk[v] for v in variants_], list(zip(texts, refs)))
            c.eq("gajakesari default", yg.DEFAULTS["yogas.gajakesari"], variants_[0])
            continue
        if family == "kemadruma":
            c.eq("kemadruma variants", list(km), variants_)
            c.eq("kemadruma sources", [km[v] for v in variants_], list(zip(texts, refs)))
            c.eq("kemadruma default", yg.DEFAULTS["yogas.kemadruma"], variants_[0])
            continue
        for yid in full:
            fam = yid.split(".")[0] if yid.split(".")[0] in ("mahapurusha", "viparita", "parivartana") else yid
            c.eq("%s rule" % yid, yg.FIXED_RULES[fam], (variants_[0], minor, texts[0], refs[0]))
    # Mahapurusha ids and grahas (Y §3.3), Viparita houses (Y §3.14)
    c.eq("mahapurusha ids", ["mahapurusha." + n for _p, n in yg.MAHAPURUSHA],
         ["mahapurusha" + t if t.startswith(".") else t for t in _bt(rows[0][1])])
    c.eq("mahapurusha grahas", [p for p, _n in yg.MAHAPURUSHA], ["Ma", "Me", "Ju", "Ve", "Sa"])
    c.eq("viparita ids", ["viparita." + n for _h, n in yg.VIPARITA],
         ["viparita" + t if t.startswith(".") else t for t in _bt(rows[12][1])])
    c.done()


def test_spec_variants_and_sweep():
    """Y §8 VARIANTS and Y §9.5 variant sweep file (oracle/variants/yogas.json), as printed in the spec."""
    c = Checker("Y §8 VARIANTS / §9.5 sweep")
    printed = re.search(r"Oracle `VARIANTS` for `yogas-ext`:(.*?)\.\s*\n", SPEC, re.S).group(1)
    c.eq("VARIANTS as printed", yg.VARIANTS, {"yogas-ext": _bt(printed)})
    c.eq("registered", dump_registry.EXTERNAL["yogas-ext"], [("yogas", "yogas_ext")])
    c.eq("ext key listed", "yogas-ext" in dump_registry.EXT_KEYS, True)
    sweep = SPEC[SPEC.index("### 9.5 Variant sweep"):SPEC.index("### 9.6")]
    patches = []
    for t in re.findall(r"`(\{.*?\})`", sweep, re.S):
        js = re.sub(r"([{,])\s*([A-Za-z]+)\s*:", r'\1"\2":', t.replace("\n", " ")).replace("'", '"')
        patches.append(json.loads(js))
    v = variants.load_variant(os.path.join(_vec.ORACLE, "variants", "yogas.json"))
    c.eq("sections", v["sections"], ["yogas-ext"])
    c.eq("seven patches as printed", v["patches"], patches)
    c.eq("seven patches", len(patches), 7)
    for i, patch in enumerate(v["patches"]):
        c.eq("patch %d leaves implemented" % i,
             [p for p in dump_settings.leaf_paths(patch) if p not in yg.VARIANTS["yogas-ext"]], [])
        c.eq("patch %d valid" % i, isinstance(yg.settings(_flat(patch)), dict), True)
    c.done()


def test_settings():
    """Y §6: defaults, allowed values; an invalid value or an unknown key raises (the dump section is then null)."""
    c = Checker("Y §6 settings")
    c.eq("defaults", yg.settings(), {"yogas.gajakesari": "bphs-36.3", "yogas.kemadruma": "bphs-37.11",
                                     "strength.common.mercuryRule": "majority",
                                     "strength.common.mercuryTieRule": "nearest",
                                     "strength.common.nodesCountForMercury": True,
                                     "jaimini.dignity.relationshipMode": "panchadha",
                                     "jaimini.dignity.exaltationScope": "bphsSplit"})
    for bad in ({"yogas.gajakesari": "moon"}, {"yogas.kemadruma": "bphs"}, {"strength.common.mercuryRule": "x"},
                {"strength.common.nodesCountForMercury": "true"}, {"jaimini.dignity.relationshipMode": "x"},
                {"jaimini.dignity.exaltationScope": "x"}):
        try:
            yg.settings(bad)
            c.eq("rejects %r" % bad, "accepted", "ValueError")
        except ValueError:
            c.eq("rejects %r" % bad, "ValueError", "ValueError")
    try:
        yg.settings({"yogas.catalog": "core@1"})
        c.eq("unknown key", "accepted", "KeyError")
    except KeyError:
        c.eq("unknown key", "KeyError", "KeyError")
    c.done()


# ---------------------------------------------------------------------------------------------
# External vectors (test/fixtures/external/E10b.json)
# ---------------------------------------------------------------------------------------------


def _check_expected(c, label, result, expected):
    """The partial expectation of E10b.json `schema.expected.<run>.<key>`."""
    items = _items(result)
    for key, exp in expected.items():
        lab = "%s %s" % (label, key)
        if key == "$presentCount":
            c.eq(lab, result["presentCount"], exp)
            continue
        if exp is None:
            c.eq(lab + " absent", key in items, False)
            continue
        c.eq(lab + " exists", key in items, True)
        if key not in items:
            continue
        it = items[key]
        for fld in ("present", "id", "participants", "applicable", "applicabilityReason", "source", "flags"):
            if fld in exp:
                c.eq("%s.%s" % (lab, fld), it[fld], exp[fld])
        unknown = set(exp) - {"present", "id", "participants", "applicable", "applicabilityReason", "source", "flags",
                              "conditions", "cancellations", "counted"}
        c.eq("%s known fields" % lab, sorted(unknown), [])
        if "counted" in exp:  # Y §5.3: present, applicable = true, not minor, no listed cancellation applies
            c.eq("%s.counted" % lab, it["present"] and it["applicable"] is True and not it["minor"]
                 and not any(q["applies"] for q in it["cancellations"]), exp["counted"])
        conds = {cd["id"]: cd for cd in it["conditions"]}
        for cid, ce in exp.get("conditions", {}).items():
            c.eq("%s.conditions.%s exists" % (lab, cid), cid in conds, True)
            for fld in ("value", "pass"):
                if fld in ce and cid in conds:
                    c.eq("%s.conditions.%s.%s" % (lab, cid, fld), conds[cid][fld], ce[fld])
        canc = {r["ruleId"]: r for r in it["cancellations"]}
        if isinstance(exp.get("cancellations"), list):  # list form: exactly these rule ids, in order ([] = none)
            c.eq("%s.cancellations" % lab, [r["ruleId"] for r in it["cancellations"]], exp["cancellations"])
            continue
        for rid, ap in exp.get("cancellations", {}).items():
            got = canc.get(rid)
            if isinstance(ap, bool):
                c.eq("%s.cancellations.%s" % (lab, rid), got["applies"] if got else None, ap)
                continue
            # object form {applies?, conditions?: {id: {value?, pass?}}} (fixture schema)
            c.eq("%s.cancellations.%s exists" % (lab, rid), got is not None, True)
            if got is None:
                continue
            c.eq("%s.cancellations.%s fields" % (lab, rid), sorted(set(ap) - {"applies", "conditions"}), [])
            if "applies" in ap:
                c.eq("%s.cancellations.%s.applies" % (lab, rid), got["applies"], ap["applies"])
            gconds = {cd["id"]: cd for cd in got["conditions"]}
            for cid, ce in ap.get("conditions", {}).items():
                c.eq("%s.cancellations.%s.%s exists" % (lab, rid, cid), cid in gconds, True)
                for fld in ("value", "pass"):
                    if fld in ce and cid in gconds:
                        c.eq("%s.cancellations.%s.%s.%s" % (lab, rid, cid, fld), gconds[cid][fld], ce[fld])


def test_external_vectors():
    """Every text-clause and published-example vector of E10b.json under each of its runs (Y §10)."""
    c = Checker("E10b external vectors")
    tiers = Counter()
    for v in FIX["vectors"]:
        if v["tier"] == "enumeration":
            continue
        tiers[v["tier"]] += 1
        for run, patch in v["runs"].items():
            c.eq("%s run %s declared" % (v["id"], run), run in v["expected"], True)
            _check_expected(c, "%s[%s]" % (v["id"], run), _eval(v["input"], patch), v["expected"].get(run, {}))
        for run in v["expected"]:
            c.eq("%s expected run %s has a patch" % (v["id"], run), run in v["runs"], True)
    c.eq("tiers", dict(tiers), {"text-clause": 58, "published-example": 39})
    c.done()


def test_vector_inputs():
    """Fixture integrity: the recorded `input.signs` are the half-open signs of `input.lon` / `input.lagna` (V §1.2);
    published charts re-derive from their birth data with SWE (the ayanamsa named in `birth`; differences come only
    from jdUt rounded to 1e-6 day: bodies <= 1e-4 deg, the Lagna <= 1e-3 deg) and keep every sign."""
    c = Checker("E10b vector inputs")
    ids = {"Su": swe.SUN, "Mo": swe.MOON, "Ma": swe.MARS, "Me": swe.MERCURY, "Ju": swe.JUPITER, "Ve": swe.VENUS,
           "Sa": swe.SATURN, "Ra": swe.MEAN_NODE}
    modes = {"RAMAN": swe.SIDM_RAMAN, "LAHIRI": swe.SIDM_LAHIRI}
    recomputed = 0
    try:
        for v in FIX["vectors"]:
            if v["tier"] == "enumeration":
                continue
            inp = v["input"]
            signs = {p: SIGNS[yg.sign_of(inp["lon"][p])] for p in NINE}
            signs["La"] = SIGNS[yg.sign_of(inp["lagna"])]
            c.eq("%s signs" % v["id"], signs, {k: inp["signs"][k] for k in ["La"] + NINE})
            c.eq("%s Ke = Ra + 180" % v["id"],
                 abs(((inp["lon"]["Ke"] - inp["lon"]["Ra"]) % 360.0) - 180.0) < 1e-6, True)
            b = v.get("birth")
            if not b or "jdUt" not in b:
                continue
            recomputed += 1
            swe.set_sid_mode(modes[b["ayanamsa"]], 0, 0)
            got = {p: swe.calc_ut(b["jdUt"], i, swe.FLG_SWIEPH | swe.FLG_SIDEREAL)[0][0] % 360.0
                   for p, i in ids.items()}
            got["Ke"] = (got["Ra"] + 180.0) % 360.0
            got["La"] = swe.houses_ex(b["jdUt"], b["lat"], b["lon"], b"W", swe.FLG_SIDEREAL)[1][0] % 360.0
            c.close("%s ayanamsa" % v["id"], swe.get_ayanamsa_ut(b["jdUt"]), b["ayanamsaDeg"], 1e-6)
            for p in NINE + ["La"]:
                exp = inp["lagna"] if p == "La" else inp["lon"][p]
                c.close("%s %s" % (v["id"], p), got[p], exp, 1e-3 if p == "La" else 1e-4, angle=True)
                c.eq("%s %s sign" % (v["id"], p), yg.sign_of(got[p]), yg.sign_of(exp))
    finally:
        astro.init()
    c.eq("published charts with birth data", recomputed, 28)
    c.done()


def test_raman_hand_check():
    """PF E10 external / Y §9.6: the five hand-checked RAMAN-300 charts (9, 12, 21, 67, 119) are flagged and hold
    under the rule and variant named in each vector (also run in test_external_vectors)."""
    c = Checker("Y §9.6 Raman hand-check")
    flagged = sorted(v["id"] for v in FIX["vectors"] if v.get("handCheck"))
    c.eq("flagged", flagged, ["E10b-P-R09", "E10b-P-R119", "E10b-P-R12", "E10b-P-R21", "E10b-P-R67"])
    for vid in flagged:
        v = VEC[vid]
        c.eq("%s source RAMAN-300" % vid, v["source"].startswith("RAMAN-300"), True)
        for run, patch in v["runs"].items():
            _check_expected(c, "%s[%s]" % (vid, run), _eval(v["input"], patch), v["expected"][run])
    # Chart 9: the bj-13.3 reading is Raman's "present but cancelled"; bphs-37.11 excludes it (Y §11 Q6)
    r9d = _items(_eval(VEC["E10b-P-R09"]["input"]))["kemadruma"]
    r9v = _items(_eval(VEC["E10b-P-R09"]["input"], VARIANT_RUN))["kemadruma"]
    c.eq("R09 default absent", r9d["present"], False)
    c.eq("R09 bj-13.3 present and cancelled", (r9v["present"], any(x["applies"] for x in r9v["cancellations"])),
         (True, True))
    c.eq("R09 bj-13.3 not counted", _eval(VEC["E10b-P-R09"]["input"], VARIANT_RUN)["presentCount"] ==
         _eval(VEC["E10b-P-R09"]["input"])["presentCount"], True)
    c.done()


def test_enumeration_bj_13_4():
    """E10b-E-BJ13.4 (BJ 13.4): the 3^5 placements of the five tara grahas in the 2nd / 12th from the Moon / elsewhere
    give 31 Sunapha, 31 Anapha, 180 Durudhara and 1 Kemadruma (bj-13.3), through the full evaluator."""
    c = Checker("E10b-E-BJ13.4")
    v = VEC["E10b-E-BJ13.4"]
    counts = Counter()
    places = {"2nd": "Ta", "12th": "Pi", "elsewhere": "Li"}  # the Moon in Aries
    for k in range(3 ** 5):
        assign, code = {}, k
        for p in yg.TARA:
            assign[p] = ("2nd", "12th", "elsewhere")[code % 3]
            code //= 3
        signs = dict(Su="Le", Mo="Ar", Ra="Ge", **{p: places[w] for p, w in assign.items()})
        res = _items(_eval(_chart("Cn", signs), VARIANT_RUN))
        present = [y for y in ("sunapha", "anapha", "durudhara") if res[y]["present"]]
        c.eq("k=%d at most one" % k, len(present) <= 1, True)
        for y in present:
            counts[y] += 1
        if res["kemadruma"]["present"]:
            counts["neither (bj-13.3 kemadruma)"] += 1
        c.eq("k=%d exactly one of four (INV-Y1)" % k, len(present) + int(res["kemadruma"]["present"]), 1)
    c.eq("counts", dict(counts), v["expected"])
    c.done()


def test_enumeration_pd_6_32():
    """E10b-E-PD6.32 (PD 6.32): the 66 house pairs of an exchange classify as 30 dainya, 8 khala, 28 maha, both by
    the class rule and by building a real exchange for each pair and reading the evaluator's item."""
    c = Checker("E10b-E-PD6.32")
    v = VEC["E10b-E-PD6.32"]
    direct = Counter(yg.parivartana_class(a, b) for a in range(1, 13) for b in range(a + 1, 13))
    c.eq("class rule counts", dict(direct), v["expected"])
    built = Counter()
    for h1 in range(1, 13):
        for h2 in range(h1 + 1, 13):
            for lagna in range(12):  # a Lagna whose two signs have different lords
                s1, s2 = (lagna + h1 - 1) % 12, (lagna + h2 - 1) % 12
                l1, l2 = yg.LORD[s1], yg.LORD[s2]
                if l1 != l2:
                    break
            signs = {p: (lagna + 1) % 12 for p in SEVEN}  # the rest together in the 2nd sign
            signs.update({l2: s1, l1: s2, "Ra": (lagna + 2) % 12})
            # keep the others out of either exchange sign and out of any other exchange with l1 / l2
            res = _eval(_chart(lagna, signs))
            a, b = sorted((l1, l2), key=NINE.index)
            it = _items(res).get("parivartana:%s-%s" % (a, b))
            c.eq("h%d-h%d item" % (h1, h2), it is not None, True)
            if it is None:
                continue
            klass = it["id"].split(".")[1]
            built[klass] += 1
            c.eq("h%d-h%d class" % (h1, h2), klass, yg.parivartana_class(h1, h2))
            c.eq("h%d-h%d present" % (h1, h2), it["present"], True)
    c.eq("built counts", dict(built), v["expected"])
    c.done()


# ---------------------------------------------------------------------------------------------
# Constructed fixtures (Y §9.1, §9.2, §3.15 self-reference, §4)
# ---------------------------------------------------------------------------------------------


def test_orc_b1():
    """Y §9.2 / ORC-B1: E10b-T-AD3/AD4 differ only by the Sun moved into Mercury's sign; Mercury flips to malefic and
    Adhi from absent to present (default settings), and back under nodesCountForMercury/anyMalefic it stays malefic."""
    c = Checker("Y §9.2 ORC-B1")
    a, b = VEC["E10b-T-AD3"]["input"], VEC["E10b-T-AD4"]["input"]
    c.eq("same Lagna", a["lagna"], b["lagna"])
    c.eq("only the Sun differs", [p for p in NINE if a["lon"][p] != b["lon"][p]], ["Su"])
    c.eq("AD4 Sun with Mercury, alone", [p for p in NINE if yg.sign_of(b["lon"][p]) == yg.sign_of(b["lon"]["Me"])],
         ["Su", "Me"])
    for patch in ({}, {"strength": {"common": {"mercuryRule": "anyMalefic"}}},
                  {"strength": {"common": {"nodesCountForMercury": False}}}):
        ia, ib = _items(_eval(a, patch))["adhi"], _items(_eval(b, patch))["adhi"]
        nat = {cd["id"]: cd["value"] for cd in ia["conditions"]}, {cd["id"]: cd["value"] for cd in ib["conditions"]}
        c.eq("%r Mercury nature" % patch, (nat[0]["mercuryMalefic"], nat[1]["mercuryMalefic"]), ("benefic", "malefic"))
        c.eq("%r adhi flips" % patch, (ia["present"], ib["present"]), (False, True))
    c.done()


def test_neechabhanga_self_reference():
    """Y §3.15 [IMPL] nulls: D = Mo (P = Ma), E = Mo (P = Ju), X undefined (P = Mo); P = Me's b reads Mercury
    itself; P = Ve repeats the Mercury facts in a.* and c.*; participants by passing condition."""
    c = Checker("Y §3.15 self-reference")
    # P = Ma (debilitated in Cn): D = Mo -> a.moon null; E = Sa; X = Ju
    ch = _chart("Ar", dict(FILLER, Ma="Cn", Mo="Ar", Sa="Li", Ju="Ge"))
    nb = _items(_eval(ch))["neechabhanga:Ma"]
    cd = {x["id"]: x for x in nb["conditions"]}
    c.eq("Ma a.moon", (cd["a.moon"]["factKey"], cd["a.moon"]["value"], cd["a.moon"]["pass"]),
         ("houseFrom(Mo,Mo)", None, False))
    c.eq("Ma a.lagna (Mo in Ar, Lagna Ar)", (cd["a.lagna"]["factKey"], cd["a.lagna"]["value"], cd["a.lagna"]["pass"]),
         ("houseFrom(Mo,La)", 1, True))
    c.eq("Ma b.lagna (Sa in Li)", (cd["b.lagna"]["factKey"], cd["b.lagna"]["value"]), ("houseFrom(Sa,La)", 7))
    c.eq("Ma c.moon (Ju Ge from Mo Ar)", (cd["c.moon"]["factKey"], cd["c.moon"]["value"], cd["c.moon"]["pass"]),
         ("houseFrom(Ju,Mo)", 3, False))
    c.eq("Ma d (Moon Ar aspects Li? no: Cn)", (cd["d"]["factKey"], cd["d"]["value"]), ("fullAspect(Mo,Ma)", False))
    c.eq("Ma f key", cd["f"]["factKey"], "exchange(Ma,Mo)")
    c.eq("Ma participants", nb["participants"], ["Mo", "Ma", "Sa"])
    c.eq("Ma condition order", [x["id"] for x in nb["conditions"]],
         ["debilitated", "a.lagna", "a.moon", "b.lagna", "b.moon", "c.lagna", "c.moon", "d", "e", "f"])
    c.eq("Ma groups", [x["group"] for x in nb["conditions"]], ["debilitated"] + ["bhanga"] * 9)
    # P = Ju (debilitated in Cp): E = Mo -> b.moon null
    ch = _chart("Ar", dict(FILLER, Ju="Cp"))
    cd = {x["id"]: x for x in _items(_eval(ch))["neechabhanga:Ju"]["conditions"]}
    c.eq("Ju b.moon", (cd["b.moon"]["factKey"], cd["b.moon"]["value"], cd["b.moon"]["pass"]),
         ("houseFrom(Mo,Mo)", None, False))
    c.eq("Ju a key", (cd["a.lagna"]["factKey"], cd["a.moon"]["factKey"]), ("houseFrom(Sa,La)", "houseFrom(Sa,Mo)"))
    c.eq("Ju c key", cd["c.lagna"]["factKey"], "houseFrom(Ma,La)")
    # P = Mo (debilitated in Sc): X undefined -> c.* null
    ch = _chart("Ar", dict(FILLER, Mo="Sc"))
    cd = {x["id"]: x for x in _items(_eval(ch))["neechabhanga:Mo"]["conditions"]}
    c.eq("Mo c.lagna", (cd["c.lagna"]["factKey"], cd["c.lagna"]["value"], cd["c.lagna"]["pass"]),
         ("houseFrom(none,La)", None, False))
    c.eq("Mo c.moon", (cd["c.moon"]["factKey"], cd["c.moon"]["value"], cd["c.moon"]["pass"]),
         ("houseFrom(none,Mo)", None, False))
    c.eq("Mo a.moon is Mars from the Moon", cd["a.moon"]["factKey"], "houseFrom(Ma,Mo)")
    # Sc 15 deg: fixed sign, D9 from the 9th (Cn), part 4 -> Sc; no Scorpio navamsa is Taurus, so e never passes
    c.eq("Mo e", (cd["e"]["factKey"], cd["e"]["value"], cd["e"]["pass"]), ("d9Sign(Mo)", 7, False))
    # P = Me (debilitated in Pi): E = Me itself -> b reads Mercury's own house (literal)
    # D = Ju and X = Ve put in Ta, out of every kendra from the Lagna (Ar) and the Moon (Sg)
    ch = _chart("Ar", dict(FILLER, Me="Pi", Mo="Sg", Ju="Ta", Ve="Ta"))
    nb = _items(_eval(ch))["neechabhanga:Me"]
    cd = {x["id"]: x for x in nb["conditions"]}
    c.eq("Me b.lagna", (cd["b.lagna"]["factKey"], cd["b.lagna"]["value"], cd["b.lagna"]["pass"]),
         ("houseFrom(Me,La)", 12, False))
    c.eq("Me b.moon", (cd["b.moon"]["factKey"], cd["b.moon"]["value"], cd["b.moon"]["pass"]),
         ("houseFrom(Me,Mo)", 4, True))
    c.eq("Me only b.moon passes", [x["id"] for x in nb["conditions"] if x["pass"]], ["debilitated", "b.moon"])
    c.eq("Me participants (E = Me)", nb["participants"], ["Me"])
    # P = Ve (debilitated in Vi): D = X = Me, so a.* and c.* repeat the same facts
    ch = _chart("Ar", dict(FILLER, Ve="Vi", Me="Cn"))
    nb = _items(_eval(ch))["neechabhanga:Ve"]
    cd = {x["id"]: x for x in nb["conditions"]}
    c.eq("Ve a = c", [(cd[k]["factKey"], cd[k]["value"], cd[k]["pass"]) for k in ("a.lagna", "a.moon")],
         [(cd[k]["factKey"], cd[k]["value"], cd[k]["pass"]) for k in ("c.lagna", "c.moon")])
    c.eq("Ve a.lagna Me Cn", (cd["a.lagna"]["value"], cd["a.lagna"]["pass"]), (4, True))
    c.eq("Ve participants (Me once)", nb["participants"], ["Me", "Ve"])
    c.eq("Ve f (Me Cn is not a Venus sign)", cd["f"]["value"], False)
    # d is an aspect, not a conjunction: D in P's sign does not pass d (Y §3.15)
    ch = _chart("Ar", dict(FILLER, Su="Li", Ve="Li", Mo="Ar"))
    cd = {x["id"]: x for x in _items(_eval(ch))["neechabhanga:Su"]["conditions"]}
    c.eq("Su with its dispositor: d false", (cd["d"]["value"], cd["d"]["pass"]), (False, False))
    c.done()


def test_constructed_fixtures():
    """Y §9.1 additions not covered by a vector: the Sun alone in the 2nd from the Moon (no Sunapha, Kemadruma
    present), a positive and a negative for every single-instance id, the Kemadruma cancellations (kendraFromLagna and
    kendraFromMoon each alone; moonConjunct cannot apply alone, it implies kendraFromMoon because house 1 is a
    kendra), one item per parivartana class, Raja/Dhana candidate sets."""
    c = Checker("Y §9.1 constructed fixtures")
    # Sun alone in the 2nd from the Moon: Sunapha absent, Kemadruma (both variants) present
    signs = {"Mo": "Ar", "Su": "Ta", "Ma": "Le", "Me": "Ge", "Ju": "Sg", "Ve": "Ge", "Sa": "Le", "Ra": "Le"}
    ch = _chart("Ta", signs)  # 2nd from the Moon (Ta): the Sun only; 12th (Pi): empty
    it = _items(_eval(ch))
    c.eq("Sun in 2nd: sunapha", it["sunapha"]["present"], False)
    c.eq("Sun in 2nd: 2nd value", {x["id"]: x["value"] for x in it["sunapha"]["conditions"]}["second"], [])
    itv = _items(_eval(ch, VARIANT_RUN))
    c.eq("Sun in 2nd: kemadruma bj-13.3", itv["kemadruma"]["present"], True)
    # Kemadruma cancellations (bj-13.3): the set that applies in each constructed chart
    cases = {
        # Ve and Me with the Moon in Ar; Lagna Ta (kendras Ta Le Sc Aq) holds no tara graha
        ("kemadruma.cancel.moonConjunct", "kemadruma.cancel.kendraFromMoon"):
            _chart("Ta", {"Mo": "Ar", "Ve": "Ar", "Me": "Ar", "Su": "Pi", "Ma": "Ge", "Ju": "Ge", "Sa": "Ge",
                          "Ra": "Ge"}),
        # Lagna Ge (kendras Ge Vi Sg Pi): Ma, Ju in Vi; none in a kendra from the Moon (Ar Cn Li Cp)
        ("kemadruma.cancel.kendraFromLagna",):
            _chart("Ge", {"Mo": "Ar", "Su": "Le", "Ma": "Vi", "Me": "Le", "Ju": "Vi", "Ve": "Le", "Sa": "Le",
                          "Ra": "Le"}),
        # Ma in Cn and Ju in Li (kendras from the Moon in Ar); Lagna Ta (kendras Ta Le Sc Aq) holds none
        ("kemadruma.cancel.kendraFromMoon",):
            _chart("Ta", {"Mo": "Ar", "Su": "Ge", "Ma": "Cn", "Me": "Ge", "Ju": "Li", "Ve": "Ge", "Sa": "Sg",
                          "Ra": "Ge"}),
    }
    for rids, ch in cases.items():
        rid = rids[0]
        km = _items(_eval(ch, VARIANT_RUN))["kemadruma"]
        applies = {x["ruleId"]: x["applies"] for x in km["cancellations"]}
        c.eq("%s present" % rid, km["present"], True)
        c.eq("%s applying set" % rid, [k for k, a in applies.items() if a], list(rids))
        c.eq("%s order" % rid, list(applies), ["kemadruma.cancel.moonConjunct", "kemadruma.cancel.kendraFromLagna",
                                               "kemadruma.cancel.kendraFromMoon"])
    # positive and negative per single-instance id, built from the clause
    pos = {
        "chandraMangala": _chart("Ar", dict(FILLER, Mo="Sc", Ma="Sc")),
        "budhaditya": _chart("Ar", dict(FILLER, Su="Ta", Me="Ta")),
        "sakata": _chart("Ta", dict(FILLER, Ju="Ar", Mo="Vi")),
        "amala": _chart("Ar", dict(FILLER, Ju="Cp")),
        "adhi": _chart("Ar", dict(FILLER, Mo="Ar", Ju="Vi", Ve="Li", Me="Sc", Su="Li")),
        "vesi": _chart("Ar", dict(FILLER, Su="Ar", Ve="Ta", Me="Ar")),
        "vasi": _chart("Ar", dict(FILLER, Su="Ar", Ve="Pi", Me="Ar")),
        "ubhayachari": _chart("Ar", dict(FILLER, Su="Ar", Ve="Pi", Me="Ta")),
        "sunapha": _chart("Ar", dict(FILLER, Mo="Ar", Ju="Ta")),
        "anapha": _chart("Ar", dict(FILLER, Mo="Ge", Me="Ta", Su="Ta", Ve="Le")),
        "durudhara": _chart("Ar", dict(FILLER, Mo="Ge", Ve="Ta", Ma="Cn")),
    }
    neg = {
        "chandraMangala": _chart("Ar", dict(FILLER, Mo="Sc", Ma="Sg")),
        "budhaditya": _chart("Ar", dict(FILLER, Su="Ta", Me="Ge")),
        "sakata": _chart("Ta", dict(FILLER, Ju="Ar", Mo="Ar")),
        "amala": _chart("Ar", dict(FILLER, Ju="Cp", Sa="Cp")),
        "adhi": _chart("Ar", dict(FILLER, Mo="Ar", Ju="Vi", Ve="Sg", Me="Sc", Su="Li")),
        "vesi": _chart("Ar", dict(FILLER, Su="Ar", Ve="Ge", Me="Ar")),
        "vasi": _chart("Ar", dict(FILLER, Su="Ar", Ve="Aq", Me="Ar")),
        "ubhayachari": _chart("Ar", dict(FILLER, Su="Ar", Ve="Pi", Me="Ar")),
        "sunapha": _chart("Ar", dict(FILLER, Mo="Ar", Ju="Ta", Sa="Pi")),
        "anapha": _chart("Ar", dict(FILLER, Mo="Ge", Me="Ta", Su="Ta", Ve="Cn")),
        "durudhara": _chart("Ar", dict(FILLER, Mo="Ge", Ve="Ta", Ma="Le")),
    }
    for yid in pos:
        c.eq("%s positive" % yid, _items(_eval(pos[yid]))[yid]["present"], True)
        c.eq("%s negative" % yid, _items(_eval(neg[yid]))[yid]["present"], False)
    # one item of each parivartana class (houses from an Aries Lagna)
    for klass, a, b, sa, sb in (("maha", "Ma", "Ve", "Ta", "Ar"),     # Ma in 2nd (Ve's), Ve in 1st (Ma's)
                                ("khala", "Me", "Sa", "Aq", "Ge"),    # Me in 11th, Sa in 3rd
                                ("dainya", "Me", "Ju", "Sg", "Vi")):  # Me in 9th, Ju in 6th
        ch = _chart("Ar", dict(FILLER, **{a: sa, b: sb}))
        it = _items(_eval(ch))["parivartana:%s-%s" % (a, b)]
        c.eq("%s class" % klass, it["id"], "parivartana." + klass)
        c.eq("%s conditions" % klass, [x["id"] for x in it["conditions"]],
             {"maha": ["exchange", "mahaA", "mahaB"],
              "khala": ["exchange", "noDusthanaA", "noDusthanaB", "thirdA", "thirdB"],
              "dainya": ["exchange", "dusthanaA", "dusthanaB"]}[klass])
        c.eq("%s present, participants" % klass, (it["present"], it["participants"]), (True, [a, b]))
    # Raja / Dhana candidates for an Aries Lagna: KL = {Ma, Mo, Ve, Sa}, TL = {Ma, Su, Ju};
    # WL = {Ve, Sa}, PL = {Ma, Su, Ju}
    res = _eval(_chart("Ar", FILLER))
    raja = [it["key"] for it in res["items"] if it["id"] == "raja"]
    c.eq("raja candidates Ar", raja, ["raja:Su-Mo", "raja:Su-Ma", "raja:Su-Ve", "raja:Su-Sa", "raja:Mo-Ma",
                                      "raja:Mo-Ju", "raja:Ma-Ju", "raja:Ma-Ve", "raja:Ma-Sa", "raja:Ju-Ve",
                                      "raja:Ju-Sa"])
    dhana = [it["key"] for it in res["items"] if it["id"] == "dhana"]
    c.eq("dhana candidates Ar", dhana, ["dhana:Su-Ve", "dhana:Su-Sa", "dhana:Ma-Ve", "dhana:Ma-Sa", "dhana:Ju-Ve",
                                        "dhana:Ju-Sa"])
    c.done()


def test_applicability_unknown_time():
    """Y §4: timeKnown false without the chart's unknown-time keys (a chart with no window) -> every item undetermined
    with the listed reason, presentCount null (Y §5.3); known -> applicable
    true with no reason. The reason list equals 'some condition or cancellation reads the Lagna' (a fact key naming
    La, a lordship fact, or a parivartana class)."""
    c = Checker("Y §4 applicability")
    lagna_ids = {"mahapurusha", "kemadruma", "amala", "sakata", "raja", "dhana", "viparita", "neechabhanga",
                 "parivartana"}
    for vec_id in ("E10b-T-UT1", "E10b-P-R20", "E10b-P-R119", "E10b-T-RJ1", "E10b-P-SAN"):
        inp = VEC[vec_id]["input"]
        for patch in ({}, VARIANT_RUN):
            known = _eval(inp, patch, True)
            c.eq("%s known: all applicable" % vec_id,
                 {(it["applicable"], it["applicabilityReason"]) for it in known["items"]}, {(True, None)})
            res = _eval(inp, patch, False)
            c.eq("%s %r presentCount null" % (vec_id, patch), res["presentCount"], None)
            c.eq("%s %r presentCount known is an int" % (vec_id, patch), isinstance(known["presentCount"], int), True)
            for it in res["items"]:
                fam = it["id"].split(".")[0]
                lagna = fam in lagna_ids or (fam == "gajakesari" and it["ruleVariant"] == "bphs-36.3")
                reads_la = any("La)" in x["factKey"] or "La," in x["factKey"] or x["factKey"].startswith(
                    ("housesRuled(", "lordOf(")) for x in it["conditions"] + [y for r in it["cancellations"]
                                                                               for y in r["conditions"]])
                reads_la = reads_la or fam == "parivartana"  # the class itself is read from the Lagna houses
                c.eq("%s %s reason" % (vec_id, it["key"]), it["applicabilityReason"],
                     "birth-time-unknown" if lagna else "positions-vary-in-window")
                c.eq("%s %s reason = reads Lagna" % (vec_id, it["key"]), lagna, reads_la)
                c.eq("%s %s undetermined" % (vec_id, it["key"]), it["applicable"], "undetermined")
                c.eq("%s %s present still evaluated" % (vec_id, it["key"]), it["present"],
                     _items(known)[it["key"]]["present"])
    c.done()


# Y §4 (Wave 2A close, ruling W8): the items of the spec's "positions vary" list, which read no Lagna fact
POSITION_ITEMS = ["sunapha", "anapha", "durudhara", "vesi", "vasi", "ubhayachari", "adhi", "chandraMangala",
                  "budhaditya"]


_UT_WINDOWS = {}


def _ut_window(date):
    """An unknown-time chart of Chennai (13.0878 N, 80.2785 E, 14 m; IST, UTC+05:30 with no DST in 1987, so the
    zone's window equals the fixed-offset one) on `date`: the oracle's own unknown-time analysis (UT-3 … UT-7), with its
    sky, and the Y §4.1 window of its day (unknown_time.yoga_window), computed once per date: (resolution, analysis,
    place, window)."""
    if date not in _UT_WINDOWS:
        import unknown_time as ut  # the unknown-time oracle, an independent module of its own spec
        place = {"lat": 13.0878, "lon": 80.2785, "elevation": 14.0}
        s = ut.settings()
        res = ut.resolve_unknown({"date": date, "place": place, "timeMode": "fixedOffset", "fixedOffsetMinutes": 330,
                                  "timeKnown": False}, s)
        a = ut.analyse(res, place, True)
        win = ut.yoga_window(a["sky"], a["arcs"], res["U0"], res["U1"], place["lat"], place["lon"], s)
        _UT_WINDOWS[date] = (res, a, place, win)
    return _UT_WINDOWS[date]


def _ut_at(date, t):
    """`_ut_window(date)`'s chart at the instant `t` (JD UT): (Lagna, longitudes, retrograde flags)."""
    _res, a, place, _win = _ut_window(date)
    sky = a["sky"]
    astro.set_sid_mode(*sky._sid)  # the chart's mode (helpers change it), recorded for astro.lagna (IR-PA3 R13)
    return (astro.lagna(t, place["lat"], place["lon"]), {p: sky.body(t, p)["lon"] for p in NINE},
            {p: sky.body(t, p)["retro"] for p in NINE})


def _ut_day(date):
    """`_ut_window(date)`'s chart at its working moment, with what the oracle's yogas read of it: (Lagna, longitudes,
    retrograde flags, the chart's unknown-time keys, the D1 signs at the window's first and last instants U0 and
    U1)."""
    res, a, _place, _win = _ut_window(date)
    lagna, lons, retro = _ut_at(date, res["working"]["jd"])
    signs = [{p: int(a["sky"].body(t, p)["lon"] // 30) for p in NINE} for t in (res["U0"], res["U1"])]
    return lagna, lons, retro, a["indeterminate"], signs


def test_applicability_per_item():
    """Y §4 (Wave 2A close, ruling W8): under an unknown time an item is applicable when none of the unknown-time keys
    of the facts it reads (the Y §4 table) is in the chart's `indeterminate` list.
    - Hand-made lists on the E10b-T-UT1 chart: only the Lagna varying leaves exactly the spec's "positions vary" items
      applicable (and Gajakesari under moon-kendra); the Moon's sign varying takes the Moon-counted ones out; Mercury's
      nature varying takes Adhi out (its malefic-Mercury clause).
    - E2E Ananya (Chennai 1987-08-23, local noon; pyswisseph positions at both ends of the day: Mo Cn, Su Ma Me Ve
      Le, Ju Ar, Sa Sc, Ra Pi): no graha changes sign, so every item of the list is applicable, Sunaphā present (Ma, Me
      and Ve in the 2nd from the Moon, the 12th empty) and Budhāditya present (Su, Me in Le); every Lagna item stays
      undetermined (the Rāja pairs read their lordships from the Lagna).
    - The next day the Moon moves Cn -> Le: the Moon-counted items are undetermined (positions-vary-in-window), the
      Sun-counted ones and Budhāditya stay applicable."""
    c = Checker("Y §4 applicability per item")
    inp = VEC["E10b-T-UT1"]["input"]
    s_mk = yg.settings(_flat(VARIANT_RUN))
    for label, keys, want, want_mk in (
            ("Lagna only", {"lagna", "houses"}, POSITION_ITEMS, POSITION_ITEMS + ["gajakesari"]),
            ("Lagna and the Moon's sign", {"lagna", "bodies.Mo.sign"}, ["vesi", "vasi", "ubhayachari", "budhaditya"],
             ["vesi", "vasi", "ubhayachari", "budhaditya"]),
            ("Lagna and Mercury's nature", {"lagna", "natures.Me"}, [x for x in POSITION_ITEMS if x != "adhi"],
             [x for x in POSITION_ITEMS if x != "adhi"] + ["gajakesari"])):
        r = yg.evaluate(inp["lagna"], inp["lon"], yg.settings(), False, None, keys)
        c.eq("UT1 %s: applicable" % label, sorted(it["key"] for it in r["items"] if it["applicable"] is True),
             sorted(want))
        r2 = yg.evaluate(inp["lagna"], inp["lon"], s_mk, False, None, keys)
        c.eq("UT1 %s, moon-kendra: applicable" % label,
             sorted(it["key"] for it in r2["items"] if it["applicable"] is True), sorted(want_mk))
        for rr in (r, r2):
            c.eq("UT1 %s presentCount" % label, rr["presentCount"], None)
            for it in rr["items"]:
                c.eq("UT1 %s %s reason only when undetermined" % (label, it["key"]),
                     it["applicabilityReason"] is None, it["applicable"] is True)
    lagna, lons, retro, keys, signs = _ut_day((1987, 8, 23))
    c.eq("Ananya: signs at U0 and U1", signs, [{"Su": 4, "Mo": 3, "Ma": 4, "Me": 4, "Ju": 0, "Ve": 4, "Sa": 7, "Ra": 11,
                                                "Ke": 5}] * 2)
    # the D1 sign keys only: since the Wave 2A close the varga sign keys vargas.<K>.<P>.sign (K != D1) end in ".sign"
    # too, and the Moon's D9 sign does change this day (a stale check, narrowed to what it meant)
    c.eq("Ananya: no D1 sign key", [k for k in keys if k.startswith("bodies.") and k.endswith(".sign")], [])
    for patch, extra in (({}, []), (VARIANT_RUN, ["gajakesari"])):
        r = yg.evaluate(lagna, lons, yg.settings(_flat(patch)), False, retro, keys)
        it = _items(r)
        c.eq("Ananya %r: applicable items" % patch, sorted(k for k, x in it.items() if x["applicable"] is True),
             sorted(POSITION_ITEMS + extra))
        c.eq("Ananya %r: Sunapha present" % patch, (it["sunapha"]["present"], it["sunapha"]["participants"]),
             (True, ["Mo", "Ma", "Me", "Ve"]))
        c.eq("Ananya %r: Budhaditya present" % patch, it["budhaditya"]["present"], True)
        c.eq("Ananya %r: the Raja pairs undetermined" % patch,
             {(x["applicable"], x["applicabilityReason"]) for k, x in it.items() if k.startswith("raja:")},
             {("undetermined", "birth-time-unknown")})
        c.eq("Ananya %r: every other item reads the Lagna" % patch,
             {x["applicabilityReason"] for x in it.values() if x["applicable"] is not True}, {"birth-time-unknown"})
        c.eq("Ananya %r: presentCount" % patch, r["presentCount"], None)
    lagna, lons, retro, keys, signs = _ut_day((1987, 8, 24))
    c.eq("next day: the Moon Cn -> Le", (signs[0]["Mo"], signs[1]["Mo"]), (3, 4))
    c.eq("next day: Moon sign key", "bodies.Mo.sign" in keys, True)
    it = _items(yg.evaluate(lagna, lons, yg.settings(), False, retro, keys))
    c.eq("next day: applicable", sorted(k for k, x in it.items() if x["applicable"] is True),
         ["budhaditya", "ubhayachari", "vasi", "vesi"])
    c.eq("next day: the Moon-counted items vary",
         {k: x["applicabilityReason"] for k, x in it.items() if k in ("sunapha", "anapha", "durudhara", "adhi",
                                                                       "chandraMangala")},
         {k: "positions-vary-in-window" for k in ("sunapha", "anapha", "durudhara", "adhi", "chandraMangala")})
    c.done()


# Y §4.1 vectors (E2E Ananya, Chennai 1987-08-23, unknown time): the undetermined items whose outcome and participants
# differ between instants of the window; every other undetermined item is false/false
ANANYA_VARY = {"raja:Su-Ma", "raja:Ma-Ve", "raja:Ma-Sa", "dhana:Ma-Me", "viparita.harsha", "viparita.sarala",
               "viparita.vimala"}
# A Mercury whose nature comes from the nearest-tie rule: in Libra with Mars, Jupiter, Venus and Saturn (two malefics,
# two benefics), Venus and Saturn equidistant (5 degrees each side); the Moon in Aries, the Sun in Cancer
MERCURY_TIE = {"Su": 100.0, "Mo": 5.0, "Ma": 205.0, "Me": 195.0, "Ju": 185.0, "Ve": 190.0, "Sa": 200.0, "Ra": 50.0,
               "Ke": 230.0}


def _outcome(it):
    """Y §4.1 outcome and participants of an item at one instant (None: not emitted)."""
    if it is None or not it["present"]:
        return "absent", ()
    return ("present", it["id"], any(c["applies"] for c in it["cancellations"])), tuple(it["participants"])


def test_presence_over_window():
    """Y §4.1: presenceVaries / participantsVary of the undetermined items, decided per segment between consecutive cuts.
    - E2E Ananya (both Gajakesari variants): the spec's vectors (the five Mahāpuruṣas, Gajakesarī bphs-36.3, Kemadruma,
      Śakaṭa, Amala false/false; raja:Su-Ma, raja:Ma-Ve, raja:Ma-Sa, dhana:Ma-Me and the three Viparītas true/true; the
      other emitted pairs false/false), and the same decisions as known-time charts at 289 instants of the window (the
      sweep can only miss a change, never invent one; here it finds each). Applicable items carry neither field.
    - The window's segments read every Lagna sign (the Lagna turns once a day) and cover each instant of the sweep.
    - Without a window both are true. A free Lagna (one segment, every Lagna sign): the Rāja pair varies, Rucaka not.
    - Mercury's nearest tie (Ve and Sa equidistant): both natures, so Adhi's participants vary (Me joins only as a
      benefic); under mercuryTieRule = benefic they do not."""
    c = Checker("Y §4.1 presence over the window")
    res, a, place, win = _ut_window((1987, 8, 23))
    sky = a["sky"]
    lagna, lons, retro = _ut_at((1987, 8, 23), res["working"]["jd"])
    c.eq("Ananya: Lagna stable", win["lagnaFree"], False)
    c.eq("Ananya: every Lagna sign has a segment", sorted({int(L // 30) for L, _l, _r in win["points"]}),
         list(range(12)))
    U0, U1 = res["U0"], res["U1"]
    N = 288
    sweep_t = [U0 + j * (U1 - U0) / N for j in range(N)] + [U1 - 1e-9]
    for patch in ({}, VARIANT_RUN):
        s = yg.settings(_flat(patch))
        r = yg.evaluate(lagna, lons, s, False, retro, a["indeterminate"], win)
        it = _items(r)
        und = {k: x for k, x in it.items() if x["applicable"] is not True}
        c.eq("Ananya %r: applicable items carry neither field" % patch,
             [k for k, x in it.items() if x["applicable"] is True and ("presenceVaries" in x or "participantsVary" in x)],
             [])
        c.eq("Ananya %r: decisions" % patch, {k: (x["presenceVaries"], x["participantsVary"]) for k, x in und.items()},
             {k: (k in ANANYA_VARY, k in ANANYA_VARY) for k in und})
        named = ["mahapurusha.ruchaka", "mahapurusha.bhadra", "mahapurusha.hamsa", "mahapurusha.malavya",
                 "mahapurusha.sasa", "kemadruma", "sakata", "amala"] + (["gajakesari"] if not patch else [])
        c.eq("Ananya %r: the named false/false items are undetermined" % patch, sorted(set(named) - set(und)), [])
        c.eq("Ananya %r: Amala present with Jupiter" % patch, (it["amala"]["present"], it["amala"]["participants"]),
             (True, ["Ju"]))
        seen = {k: (set(), set()) for k in und}
        for t in sweep_t:
            kl = {p: sky.body(t, p)["lon"] for p in NINE}
            kr = {p: sky.body(t, p)["retro"] for p in NINE}
            astro.set_sid_mode(*sky._sid)
            known = _items(yg.evaluate(astro.lagna(t, place["lat"], place["lon"]), kl, s, True, kr))
            for k in und:
                o, pp = _outcome(known.get(k))
                seen[k][0].add(o)
                seen[k][1].add(pp)
        c.eq("Ananya %r: the 289-instant sweep agrees" % patch,
             {k: (len(o) > 1, len(pp) > 1) for k, (o, pp) in seen.items()},
             {k: (x["presenceVaries"], x["participantsVary"]) for k, x in und.items()})
        none = _items(yg.evaluate(lagna, lons, s, False, retro, a["indeterminate"]))
        c.eq("Ananya %r: without a window both true" % patch,
             {(x["presenceVaries"], x["participantsVary"]) for x in none.values() if x["applicable"] is not True},
             {(True, True)})
    s = yg.settings()
    free = yg.window_presence({"points": [(lagna, lons, retro)], "lagnaFree": True}, s,
                              ["raja:Su-Ma", "mahapurusha.ruchaka"])
    c.eq("free Lagna: raja:Su-Ma varies, Rucaka does not", free,
         {"raja:Su-Ma": {"presenceVaries": True, "participantsVary": True},
          "mahapurusha.ruchaka": {"presenceVaries": False, "participantsVary": False}})
    one = {"points": [(10.0, MERCURY_TIE, {})], "lagnaFree": False}
    c.eq("Mercury tie: the rule", functional.chart_natures(MERCURY_TIE)["Me"]["ruleId"],
         "mercury-tie-nearest-equidistant")
    c.eq("Mercury tie: Adhi's participants vary", yg.window_presence(one, s, ["adhi"]),
         {"adhi": {"presenceVaries": False, "participantsVary": True}})
    c.eq("Mercury tie broken by the benefic rule", yg.window_presence(
        one, yg.settings({"strength.common.mercuryTieRule": "benefic"}), ["adhi"]),
        {"adhi": {"presenceVaries": False, "participantsVary": False}})
    c.done()


def _combust_reads(items):
    """The grahas X whose key dignity.combustion.<X> (Y §4 table: combust(X)) some rule or listed cancellation of the
    items reads."""
    return {k.rsplit(".", 1)[1] for it in items for k in yg.item_keys(it["conditions"], it["cancellations"])
            if k.startswith("dignity.combustion.")}


def test_combust_read():
    """Y §4.1 Decision: COMBUST_READ, the grahas at whose combust flag changes the window cuts, is the set of grahas
    whose flag the catalog reads, under either Gajakesari variant: Jupiter's, through Gajakesari's notCombust under
    bphs-36.3 (§3.4), and none under moon-kendra. Checked over the 300 charts under the defaults and every sweep patch
    (each emits every catalog id there) and over the facts of every segment of E2E Ananya's window under both
    Gajakesari variants."""
    c = Checker("Y §4.1 COMBUST_READ")
    want = {"bphs-36.3": ["Ju"], "moon-kendra": []}
    seen = set()
    for patch in [{}] + variants.load_variant(os.path.join(_vec.ORACLE, "variants", "yogas.json"))["patches"]:
        lab = json.dumps(patch, sort_keys=True)
        results = _case_results(patch)
        c.eq("%s: every catalog id emitted" % lab,
             sorted(set(yg.TEMPLATE) - {it["id"] for r in results for it in r["items"]}), [])
        reads = set().union(*(_combust_reads(r["items"]) for r in results))
        c.eq("%s: the flags read" % lab, sorted(reads), want[yg.settings(_flat(patch))["yogas.gajakesari"]])
        seen |= reads
    _res, _a, _place, win = _ut_window((1987, 8, 23))
    for patch in ({}, VARIANT_RUN):
        s = yg.settings(_flat(patch))
        reads = set().union(*(_combust_reads(yg.catalog_items(yg.Facts(lagna, lons, s, retro), True, s))
                              for lagna, lons, retro in win["points"]))
        c.eq("Ananya's window %s: the flags read" % json.dumps(patch), sorted(reads), want[s["yogas.gajakesari"]])
        seen |= reads
    c.eq("COMBUST_READ: the flags read under either variant", yg.COMBUST_READ, sorted(seen))
    c.done()


def _window_ends(date):
    """The ends of the segments of `_ut_window(date)`'s window, recovered from its points: each midpoint's instant from
    the Moon's longitude there (it increases strictly; bisection on the chart's own Moon over the window), then
    e_0 = U0 and e_k+1 = 2 m_k - e_k. The last end equals U1 up to the rounding of the instants."""
    res, a, _place, win = _ut_window(date)
    sky, U0, U1 = a["sky"], res["U0"], res["U1"]
    m0 = sky.body(U0, "Mo")["lon"]

    def advance(lon):
        return (lon - m0) % 360.0

    ends = [U0]
    for _lagna, lons, _retro in win["points"]:
        target, lo, hi = advance(lons["Mo"]), U0, U1
        for _ in range(50):
            mid = (lo + hi) / 2
            lo, hi = (mid, hi) if advance(sky.body(mid, "Mo")["lon"]) < target else (lo, mid)
        ends.append(2 * ((lo + hi) / 2) - ends[-1])
    return ends


def test_window_combust_cuts():
    """Y §4.1 Decision: the window cuts at each change of a combust flag that the catalog reads (COMBUST_READ:
    Jupiter's) and at no other graha's, whose flags are read at the segments' midpoints and can change inside one.
    Chennai 1994-11-04 with an unknown time (the oracle's own facts under the default longitude measure, read every
    minute of the civil day): Jupiter becomes combust at about 00:47:21 IST (its distance from the Sun falls below
    11°) and the Moon leaves combustion at about 15:22:36 IST (its distance passes 12°); no other flag changes. The
    segment ends come from _window_ends.
    - Jupiter's flag at every minute inside a segment, and 1 s inside each of its ends, is its flag at the segment's
      midpoint, so each change of it lies within 1 s of an end; its flags at the midpoints, with repeats folded, equal
      the minutes' folded.
    - No end lies between the two minutes around the Moon's change: its segment holds both of its values."""
    c = Checker("Y §4.1 window combust cuts")
    date = (1994, 11, 4)
    res, _a, _place, win = _ut_window(date)
    U0, U1 = res["U0"], res["U1"]
    s = yg.settings()

    def flags(t):
        lagna, lons, retro = _ut_at(date, t)
        return yg.Facts(lagna, lons, s, retro).combust

    minutes = [U0 + j / 1440.0 for j in range(1440)] + [U1 - 1e-9]
    by_minute = [flags(t) for t in minutes]
    changes = {P: [(j, by_minute[j][P]) for j in range(1440) if by_minute[j][P] != by_minute[j + 1][P]]
               for P in ("Mo", "Ma", "Me", "Ju", "Ve", "Sa")}
    c.eq("the flag changes of the day (minute, value before)", changes,
         {"Mo": [(922, True)], "Ma": [], "Me": [], "Ju": [(47, False)], "Ve": [], "Sa": []})
    ends = _window_ends(date)
    c.close("the last recovered end is U1 (s)", (ends[-1] - U1) * 86400.0, 0.0, 1e-3)
    one_s = 1.0 / 86400.0
    at_mid = [yg.Facts(lagna, lons, s, retro).combust["Ju"] for lagna, lons, retro in win["points"]]
    off = []
    for k, (ea, eb) in enumerate(zip(ends, ends[1:])):
        reads = [(t, f) for t, f in zip(minutes, by_minute) if ea + one_s < t < eb - one_s]
        reads += [(t, flags(t)) for t in (ea + one_s, eb - one_s)] if eb - ea > 2 * one_s else []
        off += [(k, t) for t, f in reads if f["Ju"] != at_mid[k]]
    c.eq("Jupiter's flag holds on each segment", off, [])

    def fold(xs):
        return [x for i, x in enumerate(xs) if i == 0 or x != xs[i - 1]]
    c.eq("Jupiter's flags at the midpoints, folded", fold(at_mid), fold([f["Ju"] for f in by_minute]))
    c.eq("the Moon's change inside one segment", bisect.bisect(ends, minutes[922]), bisect.bisect(ends, minutes[923]))
    c.done()


def test_fact_keys_table():
    """Y §4 table, row by row (hand-worked from the table's definitions)."""
    c = Checker("Y §4 fact keys")
    tara_mo = {"bodies.Mo.sign"} | {"bodies.%s.sign" % p for p in ("Ma", "Me", "Ju", "Ve", "Sa")}
    c.eq("houseFrom(Ju,Mo)", yg.fact_keys("houseFrom(Ju,Mo)"), {"bodies.Ju.sign", "bodies.Mo.sign"})
    c.eq("houseFrom(Ma,La)", yg.fact_keys("houseFrom(Ma,La)"), {"bodies.Ma.sign", "lagna"})
    c.eq("houseFrom(none,La)", yg.fact_keys("houseFrom(none,La)"), set())
    c.eq("houseFrom(Mo,Mo)", yg.fact_keys("houseFrom(Mo,Mo)"), set())
    c.eq("grahasIn(2,Mo,TARA)", yg.fact_keys("grahasIn(2,Mo,TARA)"), tara_mo)
    c.eq("grahasInKendra(La,SEVEN_NOT_MO)", yg.fact_keys("grahasInKendra(La,SEVEN_NOT_MO)"),
         {"lagna"} | {"bodies.%s.sign" % p for p in ("Su", "Ma", "Me", "Ju", "Ve", "Sa")})
    c.eq("grahasIn(10,Mo,ALL) only benefics", yg.fact_keys("grahasIn(10,Mo,ALL)", True),
         {"bodies.%s.sign" % p for p in NINE} | {"natures.%s" % p for p in NINE if p != "Mo"})
    c.eq("dignity(Ju)", yg.fact_keys("dignity(Ju)"), {"vargas.D1.Ju.dignity"})
    c.eq("combust(Ju)", yg.fact_keys("combust(Ju)"), {"dignity.combustion.Ju"})
    c.eq("nature(Me)", yg.fact_keys("nature(Me)"), {"natures.Me"})
    c.eq("beneficsConjunct(Ju)", yg.fact_keys("beneficsConjunct(Ju)"),
         {"bodies.%s.sign" % p for p in SEVEN} | {"natures.%s" % p for p in SEVEN if p != "Ju"})
    for f in ("sameSign(Su,Me)", "mutualFullAspect(Su,Me)", "exchange(Su,Me)", "fullAspect(Su,Me)"):
        c.eq(f, yg.fact_keys(f), {"bodies.Su.sign", "bodies.Me.sign"})
    # the D9 sign alone (UT-7.2 vargas.<K>.<P>.sign, Wave 2A close): a change of part that keeps the sign moves no fact
    c.eq("d9Sign(Ma)", yg.fact_keys("d9Sign(Ma)"), {"vargas.D9.Ma.sign"})
    c.eq("lordOf(6)", yg.fact_keys("lordOf(6)"), {"lagna"})
    c.eq("housesRuled(Sa)", yg.fact_keys("housesRuled(Sa)"), {"lagna"})
    c.done()


# ---------------------------------------------------------------------------------------------
# Invariants and incidence over the 300 seeded charts (Y §9.3, §9.4)
# ---------------------------------------------------------------------------------------------

_FAMILY_ORDER = (["mahapurusha.ruchaka", "mahapurusha.bhadra", "mahapurusha.hamsa", "mahapurusha.malavya",
                  "mahapurusha.sasa", "gajakesari", "sunapha", "anapha", "durudhara", "kemadruma", "vesi", "vasi",
                  "ubhayachari", "adhi", "amala", "sakata", "chandraMangala", "budhaditya", "raja", "dhana",
                  "viparita.harsha", "viparita.sarala", "viparita.vimala", "neechabhanga", "parivartana"])


def _order_key(it):
    fam = "parivartana" if it["id"].startswith("parivartana.") else it["id"]
    rank = _FAMILY_ORDER.index(fam)
    tail = it["key"].split(":")[1] if ":" in it["key"] else ""
    return (rank, [NINE.index(g) for g in tail.split("-")] if tail else [])


def _leaf_types_ok(x):
    if isinstance(x, dict):
        return all(isinstance(k, str) and _leaf_types_ok(v) for k, v in x.items())
    if isinstance(x, list):
        return all(_leaf_types_ok(v) for v in x)
    return x is None or isinstance(x, (bool, int, str))  # no float anywhere (Y §1.1, §8)


def test_invariants():
    """Y §9.3 INV-Y1..Y8 on the 300 charts under the defaults and every sweep patch; Y §3.0 every condition is
    evaluated (the condition ids of an item do not depend on the chart)."""
    c = Checker("Y §9.3 invariants")
    patches = [{}] + variants.load_variant(os.path.join(_vec.ORACLE, "variants", "yogas.json"))["patches"]
    shapes = {}
    cases = _seeded_cases()
    for patch in patches:
        lab = json.dumps(patch, sort_keys=True)
        kd_default = [_items(r)["kemadruma"]["present"] for r in _case_results({})]
        kd_bj = [_items(r)["kemadruma"]["present"] for r in _case_results({"yogas": {"kemadruma": "bj-13.3"}})]
        for i, r in enumerate(_case_results(patch)):
            items = r["items"]
            it = _items(r)
            c.eq("%s c%d json leaves" % (lab, i), _leaf_types_ok(r), True)
            c.eq("%s c%d top keys" % (lab, i), list(r), ["catalog", "ruleVariants", "presentCount", "items"])
            # INV-Y1 (with the bj-13.3 Kemadruma of the same chart)
            n1 = sum(it[y]["present"] for y in ("sunapha", "anapha", "durudhara")) + int(kd_bj[i])
            c.eq("%s c%d INV-Y1" % (lab, i), n1, 1)
            # INV-Y2
            c.eq("%s c%d INV-Y2" % (lab, i), sum(it[y]["present"] for y in ("vesi", "vasi", "ubhayachari")) <= 1, True)
            # INV-Y3
            c.eq("%s c%d INV-Y3" % (lab, i), (not kd_default[i]) or kd_bj[i], True)
            # INV-Y4
            for x in items:
                c.eq("%s c%d INV-Y4 %s" % (lab, i, x["key"]), x["participants"] == [], not x["present"])
                c.eq("%s c%d participants CANON %s" % (lab, i, x["key"]), x["participants"],
                     sorted(set(x["participants"]), key=NINE.index))
            # INV-Y5: below, with the chart positions (default run)
            # INV-Y7
            c.eq("%s c%d INV-Y7" % (lab, i), sum(x["id"].startswith("parivartana.") for x in items) <= 3, True)
            # INV-Y8
            keys = [x["key"] for x in items]
            c.eq("%s c%d INV-Y8 unique" % (lab, i), len(keys), len(set(keys)))
            c.eq("%s c%d INV-Y8 order" % (lab, i), [_order_key(x) for x in items],
                 sorted(_order_key(x) for x in items))
            c.eq("%s c%d INV-Y8 modifiers" % (lab, i), {json.dumps(x["modifiers"]) for x in items}, {"[]"})
            c.eq("%s c%d catalog" % (lab, i), {x["catalog"] for x in items} | {r["catalog"]}, {"core@1"})
            c.eq("%s c%d presentCount" % (lab, i), r["presentCount"], yg.present_count(items))
            c.eq("%s c%d ruleVariants" % (lab, i), r["ruleVariants"],
                 {"gajakesari": yg.settings(_flat(patch))["yogas.gajakesari"],
                  "kemadruma": yg.settings(_flat(patch))["yogas.kemadruma"]})
            for x in items:
                c.eq("item keys", list(x), ["key", "id", "catalog", "ruleVariant", "present", "applicable",
                                            "applicabilityReason", "minor", "participants", "conditions",
                                            "cancellations", "modifiers", "source", "flags", "figure"])
                shape = (x["id"], x["ruleVariant"], tuple((y["id"], y["group"]) for y in x["conditions"]),
                         tuple((q["ruleId"], tuple(y["id"] for y in q["conditions"])) for q in x["cancellations"]))
                shapes.setdefault((x["id"], x["ruleVariant"]), set()).add(shape)
                # YO §6: the Condition record, own and in cancellations alike
                c.eq("cond keys", {tuple(y) for y in x["conditions"] + [z for q in x["cancellations"]
                                                                         for z in q["conditions"]]},
                     {("id", "group", "factKey", "value", "pass", "refs", "label", "fact")})
                c.eq("present = CNF", x["present"], yg.cnf(x["conditions"]))
                # INV-Y9 (Y §5.4, §3.12, §3.13): flags; no Raja or Dhana item lists a cancellation (Q1: any house)
                fam = x["id"]
                cd = {y["id"]: y for y in x["conditions"]}
                want_flags = (["unverified:yogas.dhana.pairTable"] if fam == "dhana" else
                              ["unverified:yogas.neechabhanga.f"] if fam == "neechabhanga" and cd["f"]["pass"] else [])
                c.eq("INV-Y9 flags %s" % x["key"], x["flags"], want_flags)
                if fam in ("raja", "dhana"):
                    c.eq("INV-Y9 no cancellation %s" % x["key"], x["cancellations"], [])
                c.eq("cancel applies = CNF", [q["applies"] for q in x["cancellations"]],
                     [yg.cnf(q["conditions"]) for q in x["cancellations"]])
    # every condition evaluated: one shape per (id, ruleVariant)
    for k, s in sorted(shapes.items()):
        c.eq("one condition shape for %s" % (k,), len(s), 1)
    # INV-Y6: the raja / dhana candidate keys depend only on the Lagna sign
    by_lagna = {}
    for c_, r in zip(cases, _case_results({})):
        _aya, b = astro.positions(c_)
        ls = yg.sign_of(b["As"]["lon"])
        cand = tuple(x["key"] for x in r["items"] if x["id"] in ("raja", "dhana"))
        by_lagna.setdefault(ls, set()).add(cand)
        for p, name in yg.MAHAPURUSHA:  # INV-Y5 with real positions
            d = {x["id"]: x for x in _items(r)["mahapurusha." + name]["conditions"]}["dignity"]
            s = yg.sign_of(b[p]["lon"])
            c.eq("INV-Y5 %s" % name, d["pass"], s in yg.OWN[p] or s == yg.EXALT[p])
    for ls, cands in by_lagna.items():
        c.eq("INV-Y6 Lagna %s" % SIGNS[ls], len(cands), 1)
    c.eq("INV-Y6 Lagnas seen", len(by_lagna), 12)
    c.done()


def test_mahapurusha_dignity_scope():
    """Y §3.3 / INV-Y5 over a 0.25-deg grid: for Ma Me Ju Ve Sa the label is exalted / moolatrikona / own exactly when
    the sign is an own or the exaltation sign, under both exaltationScope values and both relationship modes."""
    c = Checker("Y §3.3 dignity test")
    others = {"Su": 75.0, "Mo": 105.0, "Ma": 255.0, "Me": 45.0, "Ju": 195.0, "Ve": 135.0, "Sa": 315.0}
    for p, _name in yg.MAHAPURUSHA:
        for k in range(0, 1440):
            lon = k * 0.25
            signs = {q: yg.sign_of(v) for q, v in others.items()}
            signs[p] = yg.sign_of(lon)
            for scope in ("bphsSplit", "wholeSign"):
                for mode in ("panchadha", "naisargika"):
                    lab = dg.DIGNITY_KEY[dg.dignity(p, lon, signs, relationship_mode=mode, exaltation_scope=scope)]
                    s = yg.sign_of(lon)
                    if (lab in yg.MP_DIGNITIES) != (s in yg.OWN[p] or s == yg.EXALT[p]):
                        c.eq("%s %.2f %s %s" % (p, lon, scope, mode), lab, "own/exalted iff sign")
    c.eq("grid done", True, True)
    c.done()


def test_nature_upstream():
    """Y §2: nature() is the FN §1 / strength §B0.3 rule. functional.chart_natures (used here) and strength.natures
    (the B0.3 oracle) agree on the 300 charts under every Mercury setting (exact ties aside, which FN §1.3 fixes)."""
    c = Checker("Y §2 natures upstream")
    combos = [(r, t, n) for r in ("majority", "anyMalefic") for t in ("nearest", "benefic", "malefic")
              for n in (True, False)]
    for case in _seeded_cases():
        _aya, b = astro.positions(case)
        lons = {p: b[p]["lon"] for p in NINE}
        for rule, tie, nodes in combos:
            s = {"strength.common.mercuryRule": rule, "strength.common.mercuryTieRule": tie,
                 "strength.common.nodesCountForMercury": nodes}
            fn_n = functional.chart_natures(lons, s)
            st_n = strength.natures(lons, tie, nodes, rule)
            c.eq("%s %s/%s/%s" % (case["id"], rule, tie, nodes),
                 {p: fn_n[p]["nature"] for p in SEVEN}, {p: "benefic" if st_n[p] > 0 else "malefic" for p in SEVEN})
            c.eq("%s nodes" % case["id"], (fn_n["Ra"]["nature"], fn_n["Ke"]["nature"]), ("malefic", "malefic"))
    c.done()


def _band_rows():
    """Y §9.4 table rows -> (label, [(ids, any), ...], variant run?, (lo, hi))."""
    rows = _vec.md_table_after(SPEC, "### 9.4 Incidence guards (300 seeded charts)")
    out = []
    for r in rows:
        toks = _bt(r[0])
        lo, hi = (float(x) for x in re.fullmatch(r"\[([\d.]+), ([\d.]+)\]( each)?", r[2]).groups()[:2])
        variant = any(t in ("moon-kendra", "bj-13.3") for t in toks)
        ids = [t for t in toks if t not in ("bphs-36.3", "moon-kendra", "bphs-37.11", "bj-13.3")]
        groups = []
        for t in ids:
            if t.endswith(".*"):
                fam = t[:-2]
                members = {"mahapurusha": ["mahapurusha." + n for _p, n in yg.MAHAPURUSHA],
                           "viparita": ["viparita." + n for _h, n in yg.VIPARITA],
                           "parivartana": ["parivartana.maha", "parivartana.khala", "parivartana.dainya"]}[fam]
                if r[0].startswith("each"):
                    groups += [[m] for m in members]
                else:
                    groups.append(members)
            else:
                groups.append([t])
        out.append((r[0], groups, variant, (lo, hi)))
    return out


def test_incidence_bands():
    """Y §9.4: the fraction of the 300 charts in which at least one item of the id is present lies in its band."""
    c = Checker("Y §9.4 incidence")
    rows = _band_rows()
    c.eq("18 band rows", len(rows), 18)
    runs = {False: _case_results({}), True: _case_results(VARIANT_RUN)}
    seen = set()
    for label, groups, variant, (lo, hi) in rows:
        for ids in groups:
            n = sum(any(x["present"] and x["id"] in ids for x in r["items"]) for r in runs[variant])
            frac = n / 300.0
            seen.update(ids)
            c.eq("%s %s %.3f in [%g, %g]" % (label, ids, frac, lo, hi), lo <= frac <= hi, True)
    c.eq("every id banded", seen >= set(_FAMILY_ORDER) - {"parivartana"} | {"parivartana.maha"}, True)
    for k, rv, mine in incidence_table():  # informational (pytest -s)
        print("  incidence %-26s spec reference %-16s oracle %-16s %s" % (k, rv, mine, "same" if rv == mine else
                                                                          "DIFFERENT"))
    c.done()


def incidence_table():
    """The Y §9.4 incidence of every id (printed by test_incidence_bands, visible with pytest -s; compared with E10b.json
    `handWorked`)."""
    ref = FIX["handWorked"][0]["values"]
    d, v = _case_results({}), _case_results(VARIANT_RUN)

    def frac(results, pred):
        return round(sum(any(pred(x) for x in r["items"]) for r in results) / 300.0, 3)
    rows = []
    for k, rv in ref.items():
        if k.startswith("parivartana"):
            def pred(x):
                return x["present"] and x["id"].startswith("parivartana.")
        else:
            def pred(x, k=k):
                return x["present"] and x["id"] == k
        mine = frac(d, pred)
        if isinstance(rv, list):
            mine = [mine, frac(v, pred)]
        rows.append((k, rv, mine))
    return rows


# ---------------------------------------------------------------------------------------------
# Dump section (Y §8) through dump.py
# ---------------------------------------------------------------------------------------------


def test_dump_section():
    """yogas_ext through dump.py: registered key, VARIANTS honoured, every sweep patch computed and equal to evaluate()
    on the dumped bodies, unsupported leaf and invalid value -> null."""
    c = Checker("Y §8 yogas-ext dump")
    fnc, supported = dump._resolve("yogas-ext")
    c.eq("resolves to yogas_ext", fnc, yg.yogas_ext)
    c.eq("supported leaves", list(supported), yg.VARIANTS["yogas-ext"])
    externals = {"yogas-ext": (fnc, supported)}
    base = {"id": "yx", "jd_ut": 2451545.25, "lat": 28.6, "lon": 77.2, "alt": 0.0, "tz_offset_hours": 5.5,
            "delta_t": 0.000739}
    out = dump.dump_case(dict(base), externals, dump.core_variants())
    c.eq("no error", out.get("error"), None)
    sec = out["yogas-ext"]
    c.eq("computed", sec is not None, True)
    lons = {p: out["bodies"][p]["lon"] for p in NINE}
    retro = {p: out["bodies"][p]["retro"] for p in NINE}
    c.eq("default = evaluate(dumped bodies)", sec, yg.evaluate(out["bodies"]["As"]["lon"], lons, yg.settings(), True,
                                                               retro))
    c.eq("json round trip", json.loads(json.dumps(sec)), sec)
    c.eq("leaf types", _leaf_types_ok(sec), True)
    patches = variants.load_variant(os.path.join(_vec.ORACLE, "variants", "yogas.json"))["patches"]
    for i, patch in enumerate(patches):
        case = dict(base, id="yx#p%d" % i, dump_settings={"calc": patch})
        got = dump.dump_case(case, externals, dump.core_variants())["yogas-ext"]
        exp = yg.evaluate(out["bodies"]["As"]["lon"], lons, yg.settings(_flat(patch)), True, retro)
        c.eq("patch %d computed" % i, got is not None, True)
        c.eq("patch %d value" % i, got, exp)
    got = dump.dump_case(dict(base, dump_settings={"calc": patches[2]}), externals, dump.core_variants())["yogas-ext"]
    c.eq("patch 2 ruleVariants", got["ruleVariants"], {"gajakesari": "moon-kendra", "kemadruma": "bj-13.3"})
    c.eq("patch 2 item variants", {x["key"]: x["ruleVariant"] for x in got["items"]
                                   if x["key"] in ("gajakesari", "kemadruma")},
         {"gajakesari": "moon-kendra", "kemadruma": "bj-13.3"})
    c.eq("patch 2 sources", {x["key"]: x["source"] for x in got["items"] if x["key"] in ("gajakesari", "kemadruma")},
         {"gajakesari": {"text": "Three Hundred Important Combinations", "ref": "yoga 1"},
          "kemadruma": {"text": "Brihat Jataka", "ref": "13.3"}})
    # Jupiter's combustion orb: an upstream setting (Y §6) the oracle's combustion helper does not take
    bad = dict(base, dump_settings={"calc": {"core": {"combustion": {"orbs": {"Ju": {"direct": 12, "retrograde": 12}}}}}})
    c.eq("unsupported leaf -> null", dump.dump_case(bad, externals, dump.core_variants())["yogas-ext"], None)
    inv = dict(base, dump_settings={"calc": {"yogas": {"gajakesari": "bphs"}}})
    c.eq("invalid value -> null", dump.dump_case(inv, externals, dump.core_variants())["yogas-ext"], None)
    c.done()


# ---------------------------------------------------------------------------------------------
# IR-YO: condition refs (YO1), figure template (YO2), label and fact (YO3); docs/spec/redesign/IR-YO.md, cited YO §x.
# The tables are read from the markdown at test time (YO §8), so a transcription slip in yogas.py shows up.
# ---------------------------------------------------------------------------------------------

YO = _vec.read_spec(os.path.join("redesign", "IR-YO.md"))
_VARIANT_TOKENS = ("bphs-36.3", "moon-kendra", "bphs-37.11", "bj-13.3")
_PH = re.compile(r"\{(ord\(h\)|[A-Za-z]+)\}")
_REFS_KEYS = ["grahas", "houses", "signs", "from", "count", "role", "veto"]


def _yo_part(start, end):
    """The IR-YO text from the heading `start` up to `end`."""
    return YO[YO.index(start):YO.index(end)]


def _yo_ids(cell):
    """The catalog ids of a YO table cell: backticked ids, a leading '.' continuing the previous id's family."""
    out = []
    for t in _bt(cell):
        if t in _VARIANT_TOKENS:
            continue
        out.append(out[-1].split(".")[0] + t if t.startswith(".") else t)
    return out


def _yo_expand(labels):
    """YO §2.4's abbreviations of a slash row's second label: '… from {Mo}' repeats the first label up to its last
    'from'; '{B} …' repeats it after its first placeholder."""
    if len(labels) < 2:
        return labels
    first, second = labels
    if second.startswith("… "):
        word = second.split()[1]
        return [first, first[:first.rindex(word)] + second[2:]]
    if second.endswith(" …"):
        head = second[:-2]
        return [first, head + first[first.index("}") + 1:]]
    return labels


class _YoSpec:
    """The IR-YO tables as printed: YO §1 names and sign tables, §2.2 roles, §2.3 pair sets, §2.4 rules and the
    bindings its first column names (X, R, h), §3.1 templates, §4.2 empty-set words, Y §1.2's D, E, Xc."""

    def __init__(self):
        conv = _yo_part("## 1. Conventions", "## 2. YO1")
        self.names = dict(re.findall(r'`N\((\w\w)\) = "([^"]+)"`', conv))
        self.sign_names = re.search(r"`SIGN\(s\)` = `([^`]+)`", conv).group(1).split()
        self.ordinals = re.search(r"`ord\(n\)` = `([^`]+)`", conv).group(1).split()
        self.exalt = {p: int(s) for p, s in re.findall(r"(\w\w) (\d+)",
                                                       re.search(r"`EXALT`: ([^.]+)\.", conv).group(1))}
        self.mt = {p: int(s) for p, s in re.findall(r"(\w\w) (\d+)",
                                                    re.search(r"`MT_SIGN`: ([^.]+)\.", conv).group(1))}
        self.own = {p: [int(x) for x in s.split(",")] for p, s in re.findall(
            r"(\w\w) \{([\d, ]+)\}", re.search(r"`OWN`: (.+?)\.\n", conv).group(1))}
        self.kendra = [int(x) for x in re.search(r"`KENDRA = ([\d ]+)`", conv).group(1).split()]
        enc = conv[conv.index("**Encoding.**"):]
        self.chars = {chr(int(h, 16)) for h in re.findall(r"U\+([0-9A-F]{4})", enc)}
        self.roles = re.search(r"closed set of ASCII ids: `([^`]+)`", YO).group(1).split()
        pairs = _yo_part("### 2.3", "### 2.4")
        dh = re.search(r"`dhana:A-B` they are `\(P, Q\) = \(\{([\d, ]+)\},\s*\{([\d, ]+)\}\)`", pairs)
        self.pair_sets = {"raja": re.search(r"`raja:A-B` the family sets are `\(P, Q\) = \((\w+), (\w+)\)`",
                                            pairs).groups(),
                          "dhana": tuple([int(x) for x in g.split(",")] for g in dh.groups())}
        self.empty = dict(re.findall(r"- (TARA|ALL|SEVEN|SEVEN_NOT_MO): `([^`]+)`", _yo_part("### 4.2", "### 4.3")))
        self.templates = {}
        for r in _vec.md_table_after(YO, "### 3.1 The template of each catalog id"):
            for yid in _yo_ids(r[0]):
                self.templates[yid] = _bt(r[1])[0]
        self.rules, self.none_labels, self.x, self.r, self.h = {}, {}, {}, {}, {}
        last, scopes = {}, []
        for ids_cell, cid_cell, fact_cell, test_cell, label_cell in _vec.md_table_after(
                YO, "### 2.4 The conditions of `core@1`"):
            if ids_cell:
                scopes = self._scopes(ids_cell)
            cids = _bt(cid_cell)
            if fact_cell == "as above":
                rows = [last[cids[0]]]
            else:
                main, _sep, indefinite = label_cell.partition("; with `none`: ")
                facts, labels = _bt(fact_cell)[:len(cids)], _yo_expand(_bt(main))
                if indefinite:
                    self.none_labels.update(zip(cids, _yo_expand(_bt(indefinite))))
                assert len(facts) == len(labels) == len(cids), cid_cell
                rows = [(fct, _bt(test_cell)[0], lab) for fct, lab in zip(facts, labels)]
            for cid, row in zip(cids, rows):
                last[cid] = row
                for s in scopes:
                    assert self.rules.get((s, cid), row) == row, (s, cid)  # a repeated row agrees with the first
                    self.rules[(s, cid)] = row
        rows = _vec.md_table_after(SPEC, "### 1.2 Lordship and dignity tables")
        self.nb = {r[0]: (r[3].split()[0], r[4].split()[0], None if r[5] == "none" else r[5]) for r in rows}

    def _scopes(self, cell):
        """A §2.4 first cell -> its catalog ids or cancellation ruleId; records the X, R and h it names."""
        if cell.startswith("cancellation "):
            return _bt(cell)
        if "`mahapurusha.*`" in cell:
            ids = [i for i in self.templates if i.startswith("mahapurusha.")]
            grahas = re.search(r"\(X = ([^)]+)\)", cell).group(1).split(", ")
            self.x.update(zip(ids, grahas))
            return ids
        if "(R = " in cell:
            out = []
            for part in cell.split(";"):
                ids = _yo_ids(part)
                self.r.update((i, re.search(r"\(R = (\w\w)\)", part).group(1)) for i in ids)
                out += ids
            return out
        if "(h = " in cell:
            ids = _yo_ids(cell)
            self.h.update(zip(ids, [int(x) for x in re.findall(r"\((?:h = )?(\d+)\)", cell)]))
            return ids
        return _yo_ids(cell)

    def bindings(self, it):
        """The placeholders of an item's labels and fact keys, from the YO and Y tables (independent of yogas.py)."""
        yid, key = it["id"], it["key"]
        if yid in self.x:
            return {"X": self.x[yid]}
        if yid in self.r:
            return {"R": self.r[yid]}
        if yid in ("raja", "dhana") or yid.startswith("parivartana."):
            a, b = key.split(":")[1].split("-")
            return {"A": a, "B": b}
        if yid in self.h:
            return {"h": self.h[yid], "L": {x["id"]: x["value"] for x in it["conditions"]}["lord"]}
        if yid == "neechabhanga":
            p = key.split(":")[1]
            d, e, xc = self.nb[p]
            return {"P": p, "D": d, "E": e, "Xc": xc}
        return {}

    def label(self, scope, cid, bind):
        """YO §4.1: the §2.4 template, placeholders by N(·) and ord(h), then Cap."""
        template = self.rules[(scope, cid)][2]
        if cid in self.none_labels and bind.get("Xc", "") is None:
            template = self.none_labels[cid]

        def fill(m):
            k = m.group(1)
            if k == "ord(h)":
                return self.ordinals[bind["h"] - 1]
            return self.names[k] if k in self.names else self.names[bind[k]]
        t = _PH.sub(fill, template)
        return t[:1].upper() + t[1:]

    def fact_key(self, scope, cid, bind):
        """The §2.4 fact column with the item's bindings (Xc = `none` for P = Mo)."""
        name, args = re.fullmatch(r"(\w+)\((.*)\)", self.rules[(scope, cid)][0]).groups()
        out = []
        for a in args.split(","):
            v = bind[a] if a in bind else a
            out.append("none" if v is None else str(v))
        return "%s(%s)" % (name, ",".join(out))

    def holds(self, test, value, nature, bind):
        """YO §2.1 / §2.4: the test of a condition applied to its value (the catalog's `pass` must agree)."""
        if test == "always":
            return True
        if test == "≥ 1":
            return len(value) >= 1
        if test == "= 0":
            return len(value) == 0
        if test == "only benefics":
            return len(value) >= 1 and all(nature[p] == "benefic" for p in value)
        op, arg = test.split(" ", 1)
        if op in ("∈", "∉"):
            members = self.kendra if arg == "KENDRA" else [
                int(m) if m.strip().isdigit() else m.strip() for m in arg[1:-1].split(",")]
            return value is not None and ((value in members) == (op == "∈"))
        if test == "= true":
            return value is True
        if test == "≠ true":
            return value is not True
        if test == "= EXALT[P]":
            return value == self.exalt[bind["P"]]
        assert op == "=", test
        return value == arg


YOS = _YoSpec()


def test_yo_spec_tables():
    """YO §1, §2.2-§2.4, §3.1, §4.2 as printed, against yogas.py's transcription and the shipped tables."""
    c = Checker("YO tables")
    c.eq("§2.4 rule keys", sorted(yg.CONDITION_RULES), sorted(YOS.rules))
    for k, (_fact, test, label) in sorted(YOS.rules.items()):
        c.eq("§2.4 %s test" % (k,), yg.CONDITION_RULES[k][0], test)
        c.eq("§2.4 %s label" % (k,), yg.CONDITION_RULES[k][1], label)
    c.eq("§2.4 indefinite labels", yg.LABEL_NONE, YOS.none_labels)
    c.eq("§2.4 X", {i: p for p, n in yg.MAHAPURUSHA for i in ["mahapurusha." + n]}, YOS.x)
    c.eq("§2.4 R", YOS.r, {**{i: "Mo" for i in ("sunapha", "anapha", "durudhara")},
                           **{i: "Su" for i in ("vesi", "vasi", "ubhayachari")}})
    c.eq("§2.4 h", {"viparita." + n: h for h, n in yg.VIPARITA}, YOS.h)
    c.eq("§3.1 templates", yg.TEMPLATE, YOS.templates)
    c.eq("§3.1 twelve templates", sorted(set(YOS.templates.values())),
         sorted("mahapurusha gajakesari flank kemadruma adhi amala sakata conjunction lordPair viparita neechabhanga "
                "parivartana".split()))
    ids = set(_FAMILY_ORDER) - {"parivartana"} | {"parivartana.maha", "parivartana.khala", "parivartana.dainya"}
    c.eq("§3.1 every catalog id has one template", set(YOS.templates), ids)
    c.eq("§2.4 every catalog id has rows", {s for s, _c in YOS.rules if ".cancel." not in s}, ids)
    c.eq("§2.3 raja sets", YOS.pair_sets["raja"], ("KENDRA", "TRIKONA"))
    c.eq("§2.3 pair sets", yg.PAIR_SETS, {"raja": (yg.KENDRA, yg.TRIKONA),
                                          "dhana": tuple(tuple(x) for x in YOS.pair_sets["dhana"])})
    c.eq("§1 names", yg.NAME, YOS.names)
    c.eq("§1 sign names", yg.SIGN_NAME, YOS.sign_names)
    c.eq("§1 ordinals", yg.ORDINAL, YOS.ordinals)
    c.eq("§1 EXALT", (yg.EXALT, {p: dg.EXALT_SIGN[p] for p in SEVEN}), (YOS.exalt, YOS.exalt))
    c.eq("§1 OWN", {p: yg.OWN[p] for p in SEVEN}, YOS.own)
    c.eq("§1 MT_SIGN", (yg.MT_SIGN, {p: dg.MT[p][0] for p in SEVEN}), (YOS.mt, YOS.mt))
    c.eq("§1 MT sign is an own or exaltation sign", all(YOS.mt[p] in YOS.own[p] + [YOS.exalt[p]] for p in SEVEN), True)
    c.eq("§1 KENDRA", list(yg.KENDRA), YOS.kendra)
    c.eq("§1 encoding characters", YOS.chars, set("āūṃṇś’"))
    c.eq("§4.2 E(SET)", yg.EMPTY, YOS.empty)
    c.eq("Y §1.2 D, E, Xc", {p: (yg.NB_D[p], yg.NB_E[p], yg.NB_X[p]) for p in SEVEN}, YOS.nb)
    # §2.2 S(X, {k}) key by key (core@1 reads only the union over exalted, moolatrikona and own, and debilitated)
    for p in SEVEN:
        c.eq("§2.2 S(%s, k)" % p, {k: yg.dignity_key_signs(p, k) for k in ("exalted", "moolatrikona", "own",
                                                                          "debilitated")},
             {"exalted": [YOS.exalt[p]], "moolatrikona": [YOS.mt[p]], "own": YOS.own[p],
              "debilitated": [(YOS.exalt[p] + 6) % 12]})
        c.eq("§2.2 S(%s, relational) = []" % p, [yg.dignity_key_signs(p, k) for k in (
            "greatFriend", "friend", "neutral", "enemy", "greatEnemy")], [[]] * 5)
    c.done()


# YO §3.2 A clause with no place, §8 (b): the fact keys of core@1's conditions whose value is null
_YO_NO_PLACE = ["houseFrom(Mo,Mo)", "houseFrom(none,La)", "houseFrom(none,Mo)"]


def _yo_strings_ok(s):
    """YO §1 Encoding: NFC, and every character ASCII or one of the listed six."""
    return unicodedata.normalize("NFC", s) == s and all(ord(ch) < 128 or ch in YOS.chars for ch in s)


def _yo_check(c, lab, it, f, constant=None, noplace=None):
    """YO §2.5 Y1-Y6 and the §8 (b) checks on one item evaluated with the Facts `f`: refs present and well formed,
    the role in §2.2's set, `from` and `count` by §2.1, the factKey and the label from §2.4, `pass` = the §2.4 test of
    the value, the strings NFC, the figure template from §3.1, and a condition with no place (§3.2: houses and signs
    empty, count and role null) exactly when its value is null. `constant` collects the labels for §8 (c) by
    ("id", catalog id, condition id, factKey) and by ("key", item key, condition id); `noplace` collects the fact keys
    of the conditions with no place."""
    bind = YOS.bindings(it)
    c.eq(lab + " figure", it["figure"], {"template": YOS.templates[it["id"]]})

    def bh(s):
        return (s - f.sign["La"]) % 12 + 1
    own = [(it["id"], x, False) for x in it["conditions"]]
    vetoes = [(q["ruleId"], x, True) for q in it["cancellations"] for x in q["conditions"]]
    reach = set()
    for scope, x, veto in own + vetoes:
        w = "%s %s/%s" % (lab, scope, x["id"])
        r, v, ok = x["refs"], x["value"], x["pass"]
        test = YOS.rules[(scope, x["id"])][1]
        c.eq(w + " refs keys", list(r), _REFS_KEYS)
        c.eq(w + " factKey (§2.4)", x["factKey"], YOS.fact_key(scope, x["id"], bind))
        c.eq(w + " label (§2.4, §4.1)", x["label"], YOS.label(scope, x["id"], bind))
        c.eq(w + " pass = test(value)", ok, YOS.holds(test, v, f.nature, bind))
        # the evaluator that YO §4.4 runs on the window's alternatives gives the catalog's value and pass here
        c.eq(w + " §4.4 evaluator", (yg.fact_value(f, x["factKey"]), yg.holds(f, x["factKey"], test, v)), (v, ok))
        c.eq(w + " strings", (_yo_strings_ok(x["label"]), _yo_strings_ok(x["fact"]), x["label"][:1].isupper(),
                              x["fact"][:1].isupper()), (True, True, True, True))
        c.eq(w + " grahas", r["grahas"], sorted(set(r["grahas"]) & set(NINE), key=NINE.index))
        c.eq(w + " houses", r["houses"], sorted(set(r["houses"]) & set(range(1, 13))))
        c.eq(w + " signs", r["signs"], sorted(set(r["signs"]) & set(range(12))))
        c.eq(w + " role", r["role"] is None or r["role"] in YOS.roles, True)
        c.eq(w + " Y6 veto", r["veto"], veto)
        name, args = re.fullmatch(r"(\w+)\((.*)\)", x["factKey"]).groups()
        args = args.split(",")
        ref = {"houseFrom": -1, "grahasIn": 1, "grahasInKendra": 0}.get(name)
        ref = None if ref is None else args[ref]
        c.eq(w + " from", r["from"], None if ref is None else ("As" if ref == "La" else ref))
        c.eq(w + " count", r["count"], v if name == "houseFrom" else int(args[0]) if name == "grahasIn" else None)
        if name == "houseFrom" and test.startswith("∈"):  # Y1
            if v is None:
                c.eq(w + " Y1 null", (ok, r["houses"]), (False, []))
            else:
                hs = YOS.kendra if test == "∈ KENDRA" else [int(m) for m in test[3:-1].split(",")]
                c.eq(w + " Y1 pass", ok, bh(f.sign[args[0]]) in r["houses"])
                c.eq(w + " Y1 B(R, H)", r["houses"], sorted(bh((f.sign[ref] + n - 1) % 12) for n in hs))
        if test.startswith("∉") or test == "≠ true":  # YO §9 D2
            c.eq(w + " negated test", (r["houses"], r["signs"]), ([], []))
        if name in ("grahasIn", "grahasInKendra"):  # Y2
            c.eq(w + " Y2 grahas = value", set(r["grahas"]), set(v))
            if test in ("≥ 1", "= 0"):
                c.eq(w + " Y2 pass", ok, (r["grahas"] != []) == (test == "≥ 1"))
            c.eq(w + " Y2 members lit", all(bh(f.sign[g]) in r["houses"] for g in r["grahas"]), True)
        if name == "dignity" and test.startswith("∈"):  # Y3, D1 signs
            c.eq(w + " Y3", ok, f.sign[args[0]] in r["signs"])
        if name == "d9Sign":  # Y3, navāṃśa signs (YO §2.2, what `signs` holds by role)
            c.eq(w + " Y3 d9Sign", ok, v in r["signs"])
        place = (r["houses"], r["signs"], r["count"], r["role"]) != ([], [], None, None)
        c.eq(w + " no place (§3.2) = value null", place, v is not None)
        if not place and noplace is not None:
            noplace.add(x["factKey"])
        if name == "sameSign":  # Y4
            c.eq(w + " Y4", ok, len(r["houses"]) == 1)
        if ok and not veto:
            reach |= set(r["grahas"]) | {r["from"]}
        if constant is not None:
            constant.setdefault(("id", scope, x["id"], x["factKey"]), set()).add(x["label"])
            constant.setdefault(("key", it["key"], scope, x["id"]), set()).add(x["label"])
    c.eq(lab + " Y5 participants reached", set(it["participants"]) <= reach, True)
    # YO §4.4 "Where they are set" (IC §4): valueVaries and passVaries on every condition of an undetermined item's own
    # rule and cancellations, appliesVaries on each of its cancellations; none of the three on an applicable item
    names = {"valueVaries", "passVaries", "appliesVaries"}
    undetermined = it["applicable"] is not True
    c.eq(lab + " §4.4 fields present exactly when undetermined",
         ([names & set(x) for _s, x, _v in own + vetoes], [names & set(q) for q in it["cancellations"]]),
         ([{"valueVaries", "passVaries"} if undetermined else set()] * len(own + vetoes),
          [{"appliesVaries"} if undetermined else set()] * len(it["cancellations"])))


def test_yo_invariants():
    """YO §8 (b), (c) on the 300 charts of Y §9.4 under the defaults and every Y §9.5 sweep patch: every condition of
    every item and cancellation has refs, label and fact; Y1-Y6; lists sorted and in range; roles in §2.2's set; labels
    and fact keys from §2.4; strings NFC; the §3.1 template on every item; the conditions with no place (§3.2) are
    those whose value is null, and their fact keys are exactly houseFrom(Mo,Mo), houseFrom(none,La), houseFrom(none,Mo).
    (c): one label per (catalog id, condition id, fact key) across all charts and settings, but for Neecha-bhanga's
    b.*, the one exception of YO §4.1: their label names P, and their fact key houseFrom(Ve,·) serves two keys (Venus
    rules Taurus, the Moon's exaltation sign, and Libra, Saturn's). For Neecha-bhanga, YO §8 (c) asks one label per
    (key, condition id, fact key); the stricter per-key check covers it: one label per (item key, condition id), but
    for Viparīta's lordInDusthana, whose {L} is read from the Lagna (YO §4.1)."""
    c = Checker("YO §8 invariants")
    patches = [{}] + variants.load_variant(os.path.join(_vec.ORACLE, "variants", "yogas.json"))["patches"]
    positions = []
    for case in _seeded_cases():
        _aya, b = astro.positions(case)
        positions.append((b["As"]["lon"], {p: b[p]["lon"] for p in NINE}, {p: b[p]["retro"] for p in NINE}))
    constant, noplace = {}, set()
    templates = set()
    for patch in patches:
        s = yg.settings(_flat(patch))
        for i, r in enumerate(_case_results(patch)):
            f = yg.Facts(positions[i][0], positions[i][1], s, positions[i][2])
            for it in r["items"]:
                _yo_check(c, "%s c%d %s" % (json.dumps(patch), i, it["key"]), it, f, constant, noplace)
                templates.add(it["figure"]["template"])
    c.eq("(b) the fact keys of the conditions with no place", sorted(noplace), _YO_NO_PLACE)
    varies = {k: v for k, v in constant.items() if len(v) != 1}
    c.eq("(c) one label per (id, condition, factKey)", {k for k in varies if k[0] == "id"},
         {("id", "neechabhanga", b, "houseFrom(Ve,%s)" % r) for b, r in (("b.lagna", "La"), ("b.moon", "Mo"))})
    c.eq("(c) the two b.* labels are the Moon's and Saturn's",
         sorted(varies.get(("id", "neechabhanga", "b.lagna", "houseFrom(Ve,La)"), ())),
         ["Venus, lord of Saturn’s exaltation sign, in a kendra from the Lagna",
          "Venus, lord of the Moon’s exaltation sign, in a kendra from the Lagna"])
    c.eq("(c) one label per (item key, condition)", {k[1:] for k in varies if k[0] == "key"},
         {(v, v, "lordInDusthana") for v in ("viparita.harsha", "viparita.sarala", "viparita.vimala")})
    c.eq("every template drawn", templates, set(YOS.templates.values()))
    c.done()


# YO §7: the external vectors. Each entry: (vector id, input, {item key: expectation}); an expectation lists the item's
# template and, per condition (own, or `cancellations` by ruleId), the fields asserted; `refs` is partial.
_AN_SIGNS = {"Mo": "Cn", "Su": "Le", "Ma": "Le", "Me": "Le", "Ve": "Le", "Ju": "Ar", "Sa": "Sc", "Ra": "Pi", "Ke": "Vi"}
_AN = _chart("Cn", _AN_SIGNS)  # YO-D-AN: CHART1's signs, Lagna Cancer
_AN_SC = _chart("Sc", _AN_SIGNS)  # YO-D-AN-Sc: the same graha signs, the Lagna in Scorpio (E2E Ananya's working moment)
YO_VECTORS = [
    ("YO-P-R02", "E10b-P-R02", {"gajakesari": {"template": "gajakesari", "participants": ["Mo", "Ju"], "conditions": {
        "kendraFromMoon": {"value": 7, "pass": True, "fact": "Jupiter in house 7 from the Moon",
                           "label": "Jupiter in a kendra from the Moon",
                           "refs": {"grahas": ["Ju"], "houses": [2, 5, 8, 11], "from": "Mo", "count": 7, "role": None}},
        "kendraFromLagna": {"value": 8, "pass": False, "fact": "Jupiter in house 8 from the Lagna",
                            "refs": {"houses": [1, 4, 7, 10], "from": "As", "count": 8}},
        "beneficAspect": {"value": ["Mo"], "pass": True, "fact": "The Moon aspecting Jupiter",
                          "refs": {"grahas": ["Mo", "Ju"], "houses": [8], "role": "aspect"}},
        "beneficConjunct": {"pass": False, "fact": "No benefic with Jupiter",
                            "refs": {"grahas": ["Ju"], "houses": [8], "role": "conjunct"}},
        "notEnemySign": {"value": "neutral", "fact": "Jupiter in a neutral sign",
                         "refs": {"signs": [], "role": "dignity"}},
        "notCombust": {"pass": True, "fact": "Jupiter not combust", "refs": {"grahas": ["Ju"], "role": "combust"}}}}}),
    ("YO-P-R06", "E10b-P-R06", {
        "anapha": {"template": "flank", "conditions": {
            "twelfth": {"value": ["Ju", "Sa"], "fact": "Jupiter and Saturn in house 12 from the Moon",
                        "refs": {"grahas": ["Ju", "Sa"], "houses": [4], "from": "Mo", "count": 12, "role": None}},
            "secondEmpty": {"value": [], "fact": "No tārāgraha in house 2 from the Moon",
                            "label": "No tārāgraha in the 2nd from the Moon",
                            "refs": {"grahas": [], "houses": [6], "count": 2, "role": "none"}}}},
        "neechabhanga:Ju": {"template": "neechabhanga", "conditions": {
            "debilitated": {"fact": "Jupiter debilitated", "refs": {"grahas": ["Ju"], "signs": [9], "role": "dignity"}},
            "a.lagna": {"value": 4, "pass": True, "fact": "Saturn in house 4 from the Lagna",
                        "label": "Dispositor Saturn in a kendra from the Lagna",
                        "refs": {"grahas": ["Sa"], "houses": [1, 4, 7, 10], "from": "As", "count": 4}},
            "a.moon": {"value": 12, "pass": False, "refs": {"houses": [2, 5, 8, 11]}},
            "b.moon": {"value": None, "fact": "The Moon not counted from itself",
                       "label": "The Moon, lord of Jupiter’s exaltation sign, in a kendra from the Moon",
                       "refs": {"grahas": ["Mo"], "houses": [], "count": None, "from": "Mo"}},
            "e": {"value": 2, "pass": False, "fact": "Jupiter in Gemini in the navāṃśa",
                  "refs": {"signs": [3], "role": "navamsha"}},
            "d": {"pass": False, "fact": "Saturn not aspecting Jupiter",
                  "refs": {"grahas": ["Ju", "Sa"], "houses": [4]}},
            "f": {"pass": False, "fact": "Jupiter and Saturn not in exchange", "refs": {"houses": [4]}}}}}),
    ("YO-P-R08", "E10b-P-R08", {"kemadruma": {
        "template": "kemadruma", "present": True, "ruleVariant": "bphs-37.11", "conditions": {
            "moonSignEmpty": {"fact": "No tārāgraha with the Moon",
                              "refs": {"houses": [6], "count": 1, "role": "none"}},
            "secondEmpty": {"refs": {"houses": [7], "count": 2}},
            "twelfthEmpty": {"refs": {"houses": [5], "count": 12}},
            "kendraFromLagnaEmpty": {
                "fact": "None of the Sun, Mars, Mercury, Jupiter, Venus and Saturn in a kendra from the Lagna",
                "refs": {"grahas": [], "houses": [1, 4, 7, 10], "from": "As", "count": None, "role": "none"}}},
        "cancellations": {
            "kemadruma.cancel.moonConjunct": {"moonConjunct": {
                "pass": False, "fact": "No tārāgraha with the Moon",
                "refs": {"houses": [6], "count": 1, "role": None, "veto": True}}},
            "kemadruma.cancel.kendraFromLagna": {"kendraFromLagna": {
                "pass": False, "refs": {"houses": [1, 4, 7, 10], "role": "occupied", "veto": True}}},
            "kemadruma.cancel.kendraFromMoon": {"kendraFromMoon": {
                "pass": False, "fact": "No tārāgraha in a kendra from the Moon",
                "refs": {"houses": [3, 6, 9, 12], "role": "occupied", "veto": True}}}}}}),
    ("YO-P-R10", "E10b-P-R10", {
        "chandraMangala": {"template": "conjunction", "conditions": {"conjunct": {
            "pass": True, "fact": "The Moon and Mars in one sign", "label": "The Moon and Mars in one sign",
            "refs": {"grahas": ["Mo", "Ma"], "houses": [9], "role": "conjunct"}}}},
        # YO §4.2 W and G at a count of 1 from the Moon (YO §9 D14); the kendras from Sc are bhāvas 9, 12, 3, 6
        "kemadruma": {"conditions": {}, "cancellations": {
            "kemadruma.cancel.moonConjunct": {"moonConjunct": {
                "value": ["Ma"], "pass": True, "fact": "Mars with the Moon",
                "refs": {"grahas": ["Ma"], "houses": [9], "from": "Mo", "count": 1, "role": None, "veto": True}}},
            "kemadruma.cancel.kendraFromMoon": {"kendraFromMoon": {
                "value": ["Ma", "Sa"], "pass": True, "fact": "Mars with the Moon; Saturn in house 10 from the Moon",
                "refs": {"grahas": ["Ma", "Sa"], "houses": [3, 6, 9, 12], "from": "Mo", "count": None,
                         "role": "occupied", "veto": True}}}}},
        # YO §5 `none`: Ketu stands in Scorpio, exalted there under the default node scheme; the fact names the seven
        "neechabhanga:Mo": {"template": "neechabhanga", "conditions": {
            "a.moon": {"value": 1, "pass": True, "fact": "Mars with the Moon",
                       "label": "Dispositor Mars in a kendra from the Moon",
                       "refs": {"grahas": ["Ma"], "houses": [3, 6, 9, 12], "from": "Mo", "count": 1}},
            "c.lagna": {"value": None, "pass": False,
                        "fact": "No graha of the seven exalted in the Moon’s debilitation sign",
                        "refs": {"grahas": [], "houses": [], "signs": [], "from": "As", "count": None,
                                 "role": None}}}}}),
    ("YO-P-R12", "E10b-P-R12", {
        "adhi": {"template": "adhi", "conditions": {
            "jupiter": {"value": 8, "pass": True, "fact": "Jupiter in house 8 from the Moon",
                        "refs": {"count": 8, "houses": [10, 11, 12]}},
            "venus": {"value": 7, "pass": True, "fact": "Venus in house 7 from the Moon", "refs": {"count": 7}},
            "mercury": {"value": 5, "pass": False, "fact": "Mercury in house 5 from the Moon",
                        "refs": {"count": 5, "houses": [10, 11, 12]}},
            "mercuryMalefic": {"value": "malefic", "pass": True, "fact": "Mercury a natural malefic",
                               "label": "Mercury a malefic, so not required",
                               "refs": {"grahas": ["Me"], "role": "nature"}}}},
        "neechabhanga:Ve": {"conditions": {"debilitated": {"refs": {"signs": [5]}}}},
        # the default panchadha value beside Raman's "inimical house", a recorded disagreement (YO §0, §7.1; §8 (a))
        "gajakesari": {"conditions": {"notEnemySign": {
            "value": "neutral", "pass": True, "label": "Jupiter not in an inimical sign",
            "fact": "Jupiter in a neutral sign", "refs": {"grahas": ["Ju"], "signs": [], "role": "dignity"}}}}}),
    ("YO-P-R20", "E10b-P-R20", {
        "mahapurusha.hamsa": {"template": "mahapurusha", "conditions": {
            "kendraFromLagna": {"value": 10, "pass": True, "fact": "Jupiter in house 10 from the Lagna",
                                "refs": {"count": 10, "houses": [1, 4, 7, 10]}},
            "dignity": {"value": "own", "pass": True, "fact": "Jupiter in its own sign",
                        "refs": {"signs": [3, 8, 11]}}}},
        "raja:Ju-Ve": {"template": "lordPair", "conditions": {
            "lordshipA": {"value": [7, 10], "fact": "Jupiter rules houses 7 and 10", "refs": {"houses": [7, 10]}},
            "lordshipB": {"value": [5, 12], "fact": "Venus rules houses 5 and 12", "refs": {"houses": [5]}},
            "conjunct": {"pass": True, "refs": {"houses": [10]}},
            "mutualAspect": {"pass": False, "fact": "Jupiter and Venus not in mutual full aspect",
                             "refs": {"houses": [10]}}}},
        "raja:Ju-Sa": {"conditions": {"lordshipB": {"value": [8, 9], "refs": {"houses": [9]}}}},
        "raja:Me-Ju": {"conditions": {"lordshipA": {"value": [1, 4], "refs": {"houses": [1]}},
                                      "lordshipB": {"value": [7, 10], "refs": {"houses": [7, 10]}}}}}),
    ("YO-P-R66", "E10b-P-R66", {
        "dhana:Ma-Me": {"template": "lordPair", "conditions": {
            "lordshipA": {"value": [2, 7], "refs": {"houses": [2]}},
            "lordshipB": {"value": [9, 12], "refs": {"houses": [9]}},
            "conjunct": {"pass": True, "refs": {"houses": [11]}}}},
        "dhana:Su-Me": {"conditions": {"lordshipA": {"label": "Houses the Sun rules", "refs": {"houses": [11]}},
                                       "lordshipB": {"refs": {"houses": [9]}},
                                       "conjunct": {"pass": True, "refs": {"houses": [11]}}}}}),
    ("YO-T-PV1", "E10b-T-PV1", {"parivartana:Me-Sa": {"id": "parivartana.khala", "template": "parivartana",
                                                      "conditions": {
        "exchange": {"label": "Mercury and Saturn exchange signs",
                     "refs": {"grahas": ["Me", "Sa"], "houses": [3, 11], "role": "exchange"}},
        "noDusthanaA": {"value": 11, "pass": True, "fact": "Mercury in house 11 from the Lagna",
                        "label": "Mercury not in the 6th, 8th or 12th", "refs": {"count": 11, "houses": []}},
        "thirdA": {"value": 11, "pass": False, "refs": {"count": 11, "houses": [3]}},
        "thirdB": {"value": 3, "pass": True, "fact": "Saturn in house 3 from the Lagna",
                   "refs": {"count": 3, "houses": [3]}}}}}),
    ("YO-T-PV2", "E10b-T-PV2", {"parivartana:Me-Ju": {"id": "parivartana.dainya", "conditions": {
        "exchange": {"refs": {"houses": [6, 9]}},
        "dusthanaA": {"value": 9, "pass": False, "refs": {"count": 9, "houses": [6, 8, 12]}},
        "dusthanaB": {"value": 6, "pass": True, "refs": {"count": 6, "houses": [6, 8, 12]}}}}}),
    ("YO-T-VP1", "E10b-T-VP1", {"viparita.harsha": {"template": "viparita", "conditions": {
        "lord": {"value": "Me", "fact": "Mercury rules house 6", "label": "Lord of the 6th",
                 "refs": {"grahas": ["Me"], "houses": [6], "role": "lord", "count": None}},
        "lordInDusthana": {"value": 12, "pass": True, "fact": "Mercury in house 12 from the Lagna",
                           "label": "Mercury in the 6th, 8th or 12th", "refs": {"count": 12, "houses": [6, 8, 12]}}}}}),
    ("YO-T-NB-d", "E10b-T-NB-d", {"neechabhanga:Su": {"conditions": {"d": {
        "pass": True, "fact": "Venus aspecting the Sun", "label": "Dispositor Venus aspecting the Sun",
        "refs": {"grahas": ["Su", "Ve"], "houses": [6], "role": "aspect"}}}}}),
    ("YO-T-NB-e", "E10b-T-NB-e", {"neechabhanga:Su": {"conditions": {"e": {
        "value": 0, "pass": True, "fact": "The Sun in Aries in the navāṃśa",
        "label": "The Sun in its exaltation sign in the navāṃśa",
        "refs": {"grahas": ["Su"], "signs": [0], "role": "navamsha"}}}}}),
    ("YO-T-NB-moon", "E10b-T-NB-moon", {"neechabhanga:Mo": {"conditions": {
        "c.lagna": {"factKey": "houseFrom(none,La)", "value": None, "pass": False,
                    "fact": "No graha of the seven exalted in the Moon’s debilitation sign",
                    "label": "A graha exalted in the Moon’s debilitation sign, in a kendra from the Lagna",
                    "refs": {"grahas": [], "houses": [], "from": "As", "count": None, "role": None}},
        "c.moon": {"factKey": "houseFrom(none,Mo)", "value": None, "pass": False,
                   "fact": "No graha of the seven exalted in the Moon’s debilitation sign",
                   "label": "A graha exalted in the Moon’s debilitation sign, in a kendra from the Moon",
                   "refs": {"grahas": [], "houses": [], "from": "Mo", "count": None, "role": None}}}}}),
    ("YO-D-AN", _AN, {
        # YO §7.3: absent under bphs-36.3 (the Moon waning, Mercury with two malefics: no benefic with or aspecting Ju)
        "gajakesari": {"present": False, "conditions": {
            "kendraFromLagna": {"value": 10, "pass": True, "fact": "Jupiter in house 10 from the Lagna",
                                "refs": {"houses": [1, 4, 7, 10], "from": "As", "count": 10}},
            "kendraFromMoon": {"value": 10, "pass": True, "fact": "Jupiter in house 10 from the Moon",
                               "refs": {"houses": [1, 4, 7, 10]}},
            "beneficConjunct": {"pass": False, "fact": "No benefic with Jupiter",
                                "refs": {"houses": [10], "role": "conjunct"}},
            "beneficAspect": {"pass": False, "fact": "No benefic aspecting Jupiter",
                              "refs": {"houses": [10], "role": "aspect"}}}},
        "amala": {"conditions": {"tenthFromLagna": {
            "value": ["Ju"], "pass": True, "fact": "Jupiter (benefic) in house 10 from the Lagna",
            "refs": {"grahas": ["Ju"], "houses": [10], "from": "As", "count": 10, "role": "onlyBenefic"}}}},
        "raja:Ma-Ve": {"conditions": {"lordshipA": {"value": [5, 10], "refs": {"houses": [5]}},
                                      "lordshipB": {"value": [4, 11], "refs": {"houses": [4]}},
                                      "conjunct": {"pass": True, "refs": {"houses": [2]}}}},
        "raja:Ma-Sa": {"conditions": {"lordshipA": {"refs": {"houses": [5]}},
                                      "lordshipB": {"value": [7, 8], "refs": {"houses": [7]}}}},
        "raja:Mo-Ma": {"conditions": {
            "lordshipA": {"value": [1], "refs": {"houses": [1]}},
            "lordshipB": {"value": [5, 10], "fact": "Mars rules houses 5 and 10", "refs": {"houses": [5, 10]}},
            "conjunct": {"pass": False, "fact": "The Moon and Mars in different signs", "refs": {"houses": [1, 2]}},
            "mutualAspect": {"pass": False, "refs": {"houses": [1, 2]}}}},
        "dhana:Su-Ma": {"conditions": {"lordshipA": {"value": [2], "fact": "The Sun rules house 2",
                                                     "refs": {"houses": [2]}},
                                       "lordshipB": {"refs": {"houses": [5]}}}},
        "viparita.harsha": {"present": False, "conditions": {
            "lord": {"value": "Ju", "pass": True, "refs": {"houses": [6]}},
            "lordInDusthana": {"value": 10, "pass": False, "label": "Jupiter in the 6th, 8th or 12th",
                               "fact": "Jupiter in house 10 from the Lagna",
                               "refs": {"houses": [6, 8, 12], "count": 10}}}},
        "sakata": {"conditions": {"moonFromJupiter": {"value": 4, "pass": False,
                                                      "refs": {"houses": [3, 5, 9], "from": "Ju", "count": 4}}},
                   "cancellations": {"sakata.cancel.moonKendraFromLagna": {"moonKendraFromLagna": {
                       "value": 1, "pass": True, "refs": {"count": 1, "houses": [1, 4, 7, 10], "veto": True}}}}}}),
    ("YO-D-AN-Sc", _AN_SC, {
        # YO §7.3: absent under bphs-36.3; the kendra group holds through kendraFromMoon (the bhāvas from Sc: Cp 3,
        # Ar 6, Cn 9, Le 10, Li 12), the benefic group fails
        "gajakesari": {"present": False, "conditions": {
            "kendraFromLagna": {"group": "kendra", "value": 6, "pass": False,
                                "fact": "Jupiter in house 6 from the Lagna",
                                "refs": {"grahas": ["Ju"], "houses": [1, 4, 7, 10], "from": "As", "count": 6}},
            "kendraFromMoon": {"group": "kendra", "value": 10, "pass": True,
                               "fact": "Jupiter in house 10 from the Moon",
                               "refs": {"houses": [3, 6, 9, 12], "from": "Mo", "count": 10}},
            "beneficConjunct": {"group": "benefic", "pass": False, "fact": "No benefic with Jupiter",
                                "refs": {"grahas": ["Ju"], "houses": [6], "role": "conjunct"}},
            "beneficAspect": {"group": "benefic", "pass": False, "fact": "No benefic aspecting Jupiter",
                              "refs": {"grahas": ["Ju"], "houses": [6], "role": "aspect"}}}}}),
]


def _yo_expect_condition(c, w, x, exp):
    """One condition of a YO_VECTORS expectation: each listed field, `refs` only in its listed keys."""
    for k, v in exp.items():
        if k == "refs":
            c.eq(w + " refs", {kk: x["refs"][kk] for kk in v}, v)
        else:
            c.eq(w + " " + k, x[k], v)


def test_yo_vectors():
    """YO §7: the published (RAMAN-300 Charts 2, 6, 8, 10, 12, 20, 66), text-clause and derived vectors, on the
    placed longitudes of E10b (and Y §4.1's Ananya signs for YO-D-AN, with the Lagna in Cancer, and YO-D-AN-Sc, with
    it in Scorpio), under the default settings."""
    c = Checker("YO §7 vectors")
    for vid, src, items in YO_VECTORS:
        inp = VEC[src]["input"] if isinstance(src, str) else src
        res = _eval(inp)
        got = _items(res)
        f = yg.Facts(inp["lagna"], inp["lon"], yg.settings())
        for key, exp in items.items():
            it = got[key]
            w = "%s %s" % (vid, key)
            for k in ("id", "present", "ruleVariant", "participants"):
                if k in exp:
                    c.eq(w + " " + k, it[k], exp[k])
            if "template" in exp:
                c.eq(w + " template", it["figure"]["template"], exp["template"])
            cd = {x["id"]: x for x in it["conditions"]}
            for cid, ce in exp["conditions"].items():
                _yo_expect_condition(c, "%s %s" % (w, cid), cd[cid], ce)
            for rid, conds in exp.get("cancellations", {}).items():
                rc = {q["ruleId"]: q for q in it["cancellations"]}[rid]
                for cid, ce in conds.items():
                    _yo_expect_condition(c, "%s %s %s" % (w, rid, cid), {x["id"]: x for x in rc["conditions"]}[cid],
                                         ce)
        for it in res["items"]:  # every vector chart also passes the §8 (b) checks
            _yo_check(c, "%s %s" % (vid, it["key"]), it, f)
    # YO §6's example: the whole Condition record of Chart 2's kendraFromMoon
    block = re.search(r"```json\n(.*?)```", _yo_part("## 6. Output", "## 7."), re.S).group(1)
    r02 = _items(_eval(VEC["E10b-P-R02"]["input"]))["gajakesari"]
    c.eq("YO §6 example", {x["id"]: x for x in r02["conditions"]}["kendraFromMoon"], json.loads(block))
    c.done()


def test_yo_relationship_mode():
    """YO §0, §7.1, §8 (a): Gajakesari's notEnemySign on Raman's Charts 12 and 2 under both relation modes (JM
    §3.1-§3.3). Under the default panchadha Jupiter is in a neutral sign on both: on Chart 12 Venus, Jupiter's natural
    enemy, is its temporal friend in Vi, the 12th from Li; on Chart 2 Mercury, its natural enemy, is its temporal
    friend in Cn, the 2nd from Ge. Under naisargika the natural enmity alone gives an enemy's sign on both, and the
    clause fails. Raman says "inimical" on Chart 12 and "neutral" on Chart 2, so no setting reproduces both."""
    c = Checker("YO §8 (a) relationship mode")
    for vid in ("E10b-P-R12", "E10b-P-R02"):
        for mode, want in (("panchadha", ("neutral", True, "Jupiter in a neutral sign")),
                           ("naisargika", ("enemy", False, "Jupiter in an enemy’s sign"))):
            gk = _items(_eval(VEC[vid]["input"], {"jaimini": {"dignity": {"relationshipMode": mode}}}))["gajakesari"]
            x = {y["id"]: y for y in gk["conditions"]}["notEnemySign"]
            c.eq("%s %s notEnemySign" % (vid, mode), (x["value"], x["pass"], x["fact"]), want)
    c.done()


def test_yo_fact_strings():
    """YO §4.2: the fact of every fact kind and value form, and YO §4.1's label examples, as the spec words them."""
    c = Checker("YO §4 strings")
    base = yg.Facts(_chart("Ar", FILLER)["lagna"], _chart("Ar", FILLER)["lon"], yg.settings())
    # Ar Lagna; the Moon, Mars and Venus in Cn (house 4 from the Lagna, 1 from the Moon); no other tārāgraha in a kendra
    # from either (Me Ta, Ju Vi, Sa Aq)
    kc = _chart("Ar", dict(FILLER, Mo="Cn", Ma="Cn", Ve="Cn"))
    kf = yg.Facts(kc["lagna"], kc["lon"], yg.settings())
    # Ar Lagna; Mars in Cn, Saturn in Li (houses 4 and 7), no other tārāgraha in a kendra
    lc = _chart("Ar", dict(FILLER, Ma="Cn", Sa="Li"))
    lf = yg.Facts(lc["lagna"], lc["lon"], yg.settings())
    # Ar Lagna; Mars in Ar, Saturn in Cn, Mercury and Venus in Li (houses 1, 4, 7), Jupiter in Vi
    gc = _chart("Ar", dict(FILLER, Ma="Ar", Sa="Cn", Me="Li", Ve="Li"))
    gf = yg.Facts(gc["lagna"], gc["lon"], yg.settings())
    # Ar Lagna; Mars with the Moon in Cn, Jupiter in Li (4th from Cn), Saturn in Ar (10th from Cn); YO §4.2 G, §9 D14
    mc = _chart("Ar", dict(FILLER, Mo="Cn", Ma="Cn", Ju="Li", Sa="Ar", Me="Ta", Ve="Ta"))
    mf = yg.Facts(mc["lagna"], mc["lon"], yg.settings())
    # Ar Lagna; Jupiter with the Moon in Ge, Mars and Mercury in Vi (the 4th from Ge), Saturn in Sg (the 7th), Venus in
    # Cn: YO §4.2 G's "; " keeps Mars and Mercury from reading as with the Moon (YO §9 D12)
    jc = _chart("Ar", dict(FILLER, Mo="Ge", Ju="Ge", Ma="Vi", Me="Vi", Sa="Sg", Ve="Cn"))
    jf = yg.Facts(jc["lagna"], jc["lon"], yg.settings())
    cases = [
        (base, "houseFrom(Ju,Mo)", "∈ KENDRA", 2, {}, "Jupiter in house 2 from the Moon"),
        (base, "houseFrom(Ju,Mo)", "∈ KENDRA", 1, {}, "Jupiter with the Moon"),
        (base, "houseFrom(Ju,La)", "∈ KENDRA", 1, {}, "Jupiter in house 1 from the Lagna"),
        (base, "houseFrom(Mo,Mo)", "∈ KENDRA", None, {}, "The Moon not counted from itself"),
        (base, "houseFrom(none,La)", "∈ KENDRA", None, {"P": "Mo"},
         "No graha of the seven exalted in the Moon’s debilitation sign"),
        (base, "grahasIn(1,Mo,TARA)", "≥ 1", ["Ma", "Ve"], {}, "Mars and Venus with the Moon"),
        (base, "grahasIn(1,Mo,TARA)", "= 0", [], {}, "No tārāgraha with the Moon"),
        (base, "grahasIn(1,La,TARA)", "≥ 1", ["Ma"], {}, "Mars in house 1 from the Lagna"),
        (base, "grahasIn(2,Su,TARA)", "≥ 1", ["Ma", "Me", "Ve"], {}, "Mars, Mercury and Venus in house 2 from the Sun"),
        (base, "grahasIn(10,La,ALL)", "only benefics", [], {}, "No graha in house 10 from the Lagna"),
        (base, "grahasIn(10,Mo,ALL)", "only benefics", ["Ju", "Ra"], {},
         "Jupiter (benefic) and Rāhu (malefic) in house 10 from the Moon"),
        (base, "grahasIn(3,Mo,SEVEN)", "= 0", [], {}, "None of the seven grahas in house 3 from the Moon"),
        (base, "grahasInKendra(La,SEVEN_NOT_MO)", "= 0", [], {},
         "None of the Sun, Mars, Mercury, Jupiter, Venus and Saturn in a kendra from the Lagna"),
        (base, "grahasInKendra(Mo,TARA)", "≥ 1", [], {}, "No tārāgraha in a kendra from the Moon"),
        (lf, "grahasInKendra(La,TARA)", "≥ 1", lf.grahas_in_kendra("La", "TARA"), {},
         "Mars in house 4; Saturn in house 7 from the Lagna"),
        (kf, "grahasInKendra(Mo,TARA)", "≥ 1", kf.grahas_in_kendra("Mo", "TARA"), {},
         "Mars and Venus with the Moon"),
        (mf, "grahasInKendra(Mo,TARA)", "≥ 1", mf.grahas_in_kendra("Mo", "TARA"), {},
         "Mars with the Moon; Jupiter in house 4; Saturn in house 10 from the Moon"),
        (jf, "grahasInKendra(Mo,TARA)", "≥ 1", jf.grahas_in_kendra("Mo", "TARA"), {},
         "Jupiter with the Moon; Mars and Mercury in house 4; Saturn in house 7 from the Moon"),
        (kf, "grahasInKendra(La,TARA)", "≥ 1", kf.grahas_in_kendra("La", "TARA"), {},
         "Mars and Venus in house 4 from the Lagna"),
        (gf, "grahasInKendra(La,TARA)", "≥ 1", gf.grahas_in_kendra("La", "TARA"), {},
         "Mars in house 1; Saturn in house 4; Mercury and Venus in house 7 from the Lagna"),
        (base, "dignity(Ju)", "∉ {debilitated}", "exalted", {}, "Jupiter exalted"),
        (base, "dignity(Ju)", "∉ {debilitated}", "moolatrikona", {}, "Jupiter in its moolatrikona sign"),
        (base, "dignity(Ju)", "∉ {debilitated}", "own", {}, "Jupiter in its own sign"),
        (base, "dignity(Ju)", "∉ {debilitated}", "greatFriend", {}, "Jupiter in a great friend’s sign"),
        (base, "dignity(Ju)", "∉ {debilitated}", "friend", {}, "Jupiter in a friend’s sign"),
        (base, "dignity(Ju)", "∉ {debilitated}", "neutral", {}, "Jupiter in a neutral sign"),
        (base, "dignity(Ju)", "∉ {debilitated}", "enemy", {}, "Jupiter in an enemy’s sign"),
        (base, "dignity(Ju)", "∉ {debilitated}", "greatEnemy", {}, "Jupiter in a great enemy’s sign"),
        (base, "dignity(Ju)", "∉ {debilitated}", "debilitated", {}, "Jupiter debilitated"),
        (base, "combust(Ju)", "≠ true", True, {}, "Jupiter combust"),
        (base, "combust(Ju)", "≠ true", False, {}, "Jupiter not combust"),
        (base, "nature(Me)", "= malefic", "benefic", {}, "Mercury a natural benefic"),
        (base, "nature(Me)", "= malefic", "malefic", {}, "Mercury a natural malefic"),
        (base, "beneficsConjunct(Ju)", "≥ 1", ["Mo", "Me"], {}, "The Moon and Mercury with Jupiter"),
        (base, "beneficsConjunct(Ju)", "≥ 1", [], {}, "No benefic with Jupiter"),
        (base, "beneficsFullAspect(Ju)", "≥ 1", ["Mo"], {}, "The Moon aspecting Jupiter"),
        (base, "beneficsFullAspect(Ju)", "≥ 1", [], {}, "No benefic aspecting Jupiter"),
        (base, "sameSign(Su,Me)", "= true", True, {}, "The Sun and Mercury in one sign"),
        (base, "sameSign(Mo,Ma)", "= true", False, {}, "The Moon and Mars in different signs"),
        (base, "fullAspect(Ve,Su)", "= true", True, {}, "Venus aspecting the Sun"),
        (base, "fullAspect(Sa,Ju)", "= true", False, {}, "Saturn not aspecting Jupiter"),
        (base, "mutualFullAspect(Ju,Ve)", "= true", True, {}, "Jupiter and Venus in mutual full aspect"),
        (base, "mutualFullAspect(Ju,Ve)", "= true", False, {}, "Jupiter and Venus not in mutual full aspect"),
        (base, "exchange(Ju,Sa)", "= true", True, {}, "Jupiter and Saturn in exchange"),
        (base, "exchange(Ju,Sa)", "= true", False, {}, "Jupiter and Saturn not in exchange"),
        (base, "d9Sign(Ju)", "= EXALT[P]", 2, {}, "Jupiter in Gemini in the navāṃśa"),
        (base, "d9Sign(Su)", "= EXALT[P]", 8, {}, "The Sun in Sagittarius in the navāṃśa"),
        (base, "lordOf(6)", "always", "Me", {}, "Mercury rules house 6"),
        (base, "housesRuled(Me)", "always", [], {}, "Mercury rules no house"),
        (base, "housesRuled(Su)", "always", [2], {}, "The Sun rules house 2"),
        (base, "housesRuled(Ju)", "always", [7, 10], {}, "Jupiter rules houses 7 and 10"),
    ]
    for f, key, test, value, bind, want in cases:
        c.eq("%s = %r" % (key, value), yg.fact_text(f, key, test, value, bind), want)
    c.eq("Ju benefic, Ra malefic (the note's source)", (base.nature["Ju"], base.nature["Ra"]), ("benefic", "malefic"))
    for scope, cid, bind, want in (
            ("sakata", "moonFromJupiter", {}, "The Moon in the 6th, 8th or 12th from Jupiter"),
            ("dhana", "lordshipA", {"A": "Su", "B": "Me"}, "Houses the Sun rules"),
            ("neechabhanga", "b.moon", {"P": "Ju", "D": "Sa", "E": "Mo", "Xc": "Ma"},
             "The Moon, lord of Jupiter’s exaltation sign, in a kendra from the Moon"),
            ("neechabhanga", "c.moon", {"P": "Mo", "D": "Ma", "E": "Ve", "Xc": None},
             "A graha exalted in the Moon’s debilitation sign, in a kendra from the Moon"),
            ("viparita.vimala", "lord", {"h": 12, "L": "Ju"}, "Lord of the 12th"),
            ("viparita.vimala", "lordInDusthana", {"h": 12, "L": "Ju"}, "Jupiter in the 6th, 8th or 12th"),
            ("amala", "tenthFromLagna", {}, "The 10th from the Lagna occupied, by benefics only"),
            ("vesi", "second", {"R": "Su"}, "A tārāgraha in the 2nd from the Sun")):
        c.eq("label %s/%s" % (scope, cid), yg.label_text(scope, cid, bind), want)
    c.done()


def test_yo_dignity_words():
    """YO §4.2 Dignity words, §9 D18 (W2): the words of a dignity fact hold display §2.5's English name of the value,
    lower-cased, read from docs/spec/display.md."""
    c = Checker("YO §4.2 dignity words")
    names = {r[0]: r[1] for r in _vec.md_table_after(_vec.read_spec("display.md"), "### 2.5 Dignity")}
    c.eq("display §2.5 keys", set(names), set(yg.DIGNITY_FACT))
    for k, english in sorted(names.items()):
        c.eq("%s names %s" % (k, english), english.lower() in yg.DIGNITY_FACT[k] % "Jupiter", True)
    c.done()


def test_yo_navamsha_boundaries():
    """YO §5 Nakṣatra and pāda boundaries, §8 (g): Saturn, debilitated in Aries, is in the Cancer, Leo, Virgo and Libra
    navāṃśas at 13°19′59″, 13°20′00″, 19°59′59″ and 20°00′00″ (vargas §1.3: the later part owns the boundary);
    Neecha-bhanga's `e` passes only in Libra, Saturn's exaltation sign, and its fact follows the sign."""
    c = Checker("YO navamsha boundaries")
    base = _chart("Cn", dict(FILLER, Sa="Ar"))
    for deg, sign, ok in ((13 + 19 / 60 + 59 / 3600, "Cancer", False), (40 / 3, "Leo", False),
                          (19 + 59 / 60 + 59 / 3600, "Virgo", False), (20.0, "Libra", True)):
        inp = {"lagna": base["lagna"], "lon": dict(base["lon"], Sa=deg)}
        e = {x["id"]: x for x in _items(_eval(inp))["neechabhanga:Sa"]["conditions"]}["e"]
        c.eq("Sa at Ar %.6f" % deg, (e["pass"], e["fact"]), (ok, "Saturn in %s in the navāṃśa" % sign))
    c.done()


_YO_VARIES = ", varies with birth time"  # YO §4.2 Unknown birth time: the shared varies words


def _yo_fold(s):
    """YO §4.2 `fold`: the marks folded into Latin letters ("tārāgraha" -> "taragraha", "navāṃśa" -> "navamsa")."""
    return "".join(ch for ch in unicodedata.normalize("NFD", s) if not unicodedata.combining(ch))


def _yo_drawn(it):
    """YO §3.2 The drawn clauses (SCOPE C94, §9 D21): a group of the item's own conditions holds when one of them
    passes and fails when none does (Y §3: one group OR-ed, the groups AND-ed). A present item draws its own
    conditions that pass; an absent item the own conditions of the groups that fail. A failing alternative of a group
    that holds is drawn in neither case."""
    holds = {x["group"] for x in it["conditions"] if x["pass"]}
    return [x for x in it["conditions"] if (x["pass"] if it["present"] else x["group"] not in holds)]


def _yo_marks(it):
    """YO §3.2's table, lit and dashed bhāvas: the union of refs.houses over the drawn clauses (_yo_drawn), lit for a
    present item and dashed for an absent one; the other set is empty. (lit, dashed), each sorted."""
    houses = sorted({h for x in _yo_drawn(it) for h in x["refs"]["houses"]})
    return (houses, []) if it["present"] else ([], houses)


def _yo_spoken(it):
    """YO §4.2 The clauses spoken, A clause and Unknown birth time, §9 D17, D19 and D21: the clauses the accessible
    line speaks, each as two sentences, the requirement and its result, then the fact found ("<fold(label)>: passes.
    <fold(fact)>." or "<fold(label)>: fails. <fold(fact)>."): the clauses the figure draws (_yo_drawn: of a present
    item its passing own clauses, of an absent one the own clauses of the groups that fail), in the order of the
    fields, then the cancellations' clauses. An undetermined item's YO §4.4 fields place the varies words, which applicable
    items never carry: after the result where `passVaries`, after the fact where `valueVaries`, and before the colon
    of Viparīta's `lordInDusthana` label where the item's `lord` condition has `valueVaries` (Unknown birth time,
    item 3)."""
    lord_varies = it["figure"]["template"] == "viparita" and any(
        x["id"] == "lord" and x.get("valueVaries") for x in it["conditions"])

    def say(x, label_varies):
        return "%s%s: %s%s. %s%s." % (_yo_fold(x["label"]), _YO_VARIES if label_varies else "",
                                      "passes" if x["pass"] else "fails", _YO_VARIES if x.get("passVaries") else "",
                                      _yo_fold(x["fact"]), _YO_VARIES if x.get("valueVaries") else "")
    return ([say(x, lord_varies and x["id"] == "lordInDusthana") for x in _yo_drawn(it)]
            + [say(y, False) for q in it["cancellations"] for y in q["conditions"]])


def test_yo_spoken_clauses():
    """YO §4.2 The clauses spoken, A clause and Unknown birth time, §7.3, §8 (h), §9 D19 and D21 (SCOPE C94):
    - YO-D-AN: Gajakesari is absent under bphs-36.3 and its line speaks the two clauses of its failing benefic group;
      under moon-kendra it is present and its line speaks its one passing clause, T1-09's example in D19's form.
    - YO-D-AN-Sc: Gajakesari under bphs-36.3 is absent and speaks the same two clauses, not the failing
      kendraFromLagna, an alternative of the kendra group, which holds through kendraFromMoon.
    - YO-P-R02: the present Gajakesari speaks its five passing clauses in the order of the fields, and neither failing
      alternative (kendraFromLagna, beneficConjunct).
    - CHART1 computed (Chennai 1987-08-23 04:52 IST, a known time): Lagna Cancer, and the same two clauses under
      bphs-36.3.
    - E2E Ananya (the same date and place, unknown time; working moment local noon, Lagna Scorpio), with the oracle's
      own window (YO §4.4): Gajakesari under bphs-36.3 is absent and undetermined, and speaks beneficConjunct and
      beneficAspect plain. Its kendraFromLagna fails, with both varies fields true, but its kendra group holds
      through kendraFromMoon, so it is not spoken, and the figure dashes [6], Jupiter's bhāva, not the kendras from
      the Lagna. Haṃsa (absent) speaks its two failing groups, the dignity clause plain, then kendraFromLagna with
      its result and fact marked. Viparīta's Harṣa (the lord of the 6th from Scorpio is Mars, in Leo, the 10th)
      speaks its failing lordInDusthana, its label, result and fact marked. Its absent Anaphā, an applicable item,
      speaks its two failing clauses plain, each fact true of the chart: the 12th from the Moon holds no tārāgraha,
      and Mars, Mercury and Venus stand in the 2nd (D19's reason)."""
    c = Checker("YO spoken clauses")
    benefic = ["A benefic with Jupiter: fails. No benefic with Jupiter.",
               "A benefic aspecting Jupiter: fails. No benefic aspecting Jupiter."]
    by_default = _items(_eval(_AN))["gajakesari"]
    c.eq("YO-D-AN bphs-36.3", (by_default["ruleVariant"], by_default["present"], _yo_spoken(by_default)),
         ("bphs-36.3", False, benefic))
    moon_kendra = _items(_eval(_AN, {"yogas": {"gajakesari": "moon-kendra"}}))["gajakesari"]
    c.eq("YO-D-AN moon-kendra", (moon_kendra["present"], _yo_spoken(moon_kendra)),
         (True, ["Jupiter in a kendra from the Moon: passes. Jupiter in house 10 from the Moon."]))
    sc = _items(_eval(_AN_SC))["gajakesari"]
    c.eq("YO-D-AN-Sc bphs-36.3", (sc["ruleVariant"], sc["present"], _yo_spoken(sc)), ("bphs-36.3", False, benefic))
    r02 = _items(_eval(VEC["E10b-P-R02"]["input"]))["gajakesari"]
    c.eq("YO-P-R02 present", (r02["ruleVariant"], r02["present"], _yo_spoken(r02)),
         ("bphs-36.3", True, ["Jupiter in a kendra from the Moon: passes. Jupiter in house 7 from the Moon.",
                              "A benefic aspecting Jupiter: passes. The Moon aspecting Jupiter.",
                              "Jupiter not debilitated: passes. Jupiter in a neutral sign.",
                              "Jupiter not combust: passes. Jupiter not combust.",
                              "Jupiter not in an inimical sign: passes. Jupiter in a neutral sign."]))
    # CHART1: 04:52 IST (UTC+05:30) = 1987-08-22 23:22 UT, at _ut_window's Chennai
    _aya, b = astro.positions({"jd_ut": swe.julday(1987, 8, 22, 23 + 22 / 60), "lat": 13.0878, "lon": 80.2785,
                               "alt": 14.0})
    chart1 = _items(yg.evaluate(b["As"]["lon"], {p: b[p]["lon"] for p in NINE}, yg.settings(), True,
                                {p: b[p]["retro"] for p in NINE}))["gajakesari"]
    c.eq("CHART1 Lagna Cancer, bphs-36.3",
         (yg.sign_of(b["As"]["lon"]), chart1["ruleVariant"], chart1["present"], _yo_spoken(chart1)),
         (3, "bphs-36.3", False, benefic))
    lagna, lons, retro, keys, _signs = _ut_day((1987, 8, 23))
    ananya = _items(yg.evaluate(lagna, lons, yg.settings(), False, retro, keys, _ut_window((1987, 8, 23))[3]))
    gk = ananya["gajakesari"]
    c.eq("E2E Ananya Lagna Scorpio, Gajakesari",
         (yg.sign_of(lagna), gk["ruleVariant"], gk["applicable"], gk["present"], _yo_spoken(gk)),
         (7, "bphs-36.3", "undetermined", False, benefic))
    gkc = {x["id"]: x for x in gk["conditions"]}
    c.eq("E2E Ananya Gajakesari: kendraFromLagna fails and varies, its kendra group holds, the figure dashes [6]",
         ([gkc["kendraFromLagna"][k] for k in ("group", "pass", "valueVaries", "passVaries", "fact")],
          [gkc["kendraFromMoon"][k] for k in ("group", "pass")], _yo_marks(gk)),
         (["kendra", False, True, True, "Jupiter in house 6 from the Lagna"], ["kendra", True], ([], [6])))
    hamsa = ananya["mahapurusha.hamsa"]
    c.eq("E2E Ananya Hamsa", (hamsa["applicable"], hamsa["present"], _yo_spoken(hamsa)),
         ("undetermined", False,
          ["Jupiter in own, mulatrikona or exaltation sign: fails. Jupiter in a neutral sign.",
           "Jupiter in a kendra from the Lagna: fails, varies with birth time. Jupiter in house 6 from the Lagna, "
           "varies with birth time."]))
    harsha = ananya["viparita.harsha"]
    c.eq("E2E Ananya Harsha", (harsha["applicable"], harsha["present"], _yo_spoken(harsha)),
         ("undetermined", False,
          ["Mars in the 6th, 8th or 12th, varies with birth time: fails, varies with birth time. Mars in house 10 from "
           "the Lagna, varies with birth time."]))
    c.eq("E2E Ananya Anapha", (ananya["anapha"]["applicable"], ananya["anapha"]["present"],
                               _yo_spoken(ananya["anapha"])),
         (True, False, ["A taragraha in the 12th from the Moon: fails. No taragraha in house 12 from the Moon.",
                        "No taragraha in the 2nd from the Moon: fails. Mars, Mercury and Venus in house 2 from the "
                        "Moon."]))
    c.done()


def test_yo_rasi_aspect_throws():
    """YO §2.2: rasiAspect has no refs rule (core@1 never reads it); meeting it is an error, as a malformed fact is."""
    f = yg.Facts(_chart("Ar", FILLER)["lagna"], _chart("Ar", FILLER)["lon"], yg.settings())
    for key in ("rasiAspect(Ma,Ju)", "notAFact"):
        try:
            yg.refs(f, key, "= true", True, False)
        except ValueError:
            continue
        raise AssertionError("refs(%s) did not raise" % key)


def _yo_scoped(it):
    """An item's conditions with their YO §2.4 scope: its own (scope its catalog id), then each cancellation's (scope
    the ruleId)."""
    return [(it["id"], x) for x in it["conditions"]] + [(q["ruleId"], x) for q in it["cancellations"]
                                                       for x in q["conditions"]]


def test_yo_unknown_time():
    """YO §4.3, §5, §8 (b) and (d): under an unknown birth time refs, label and fact are built from the working moment
    (E2E Ananya, Chennai 1987-08-23; the next day, when the Moon changes sign; and 1987-08-04, the Moon and Mars
    debilitated), and pass the §8 (b) checks; the YO §4.4 fields come from the oracle's own window. For every
    applicable item the signs of its lit and dashed bhāvas (YO §3.2, over the drawn clauses: _yo_marks), and the
    labels and facts of its conditions and of each cancellation's conditions, equal those of the same item evaluated
    at the window's last instant U1. R-K (_yo_rk)
    holds against known-time charts at each hour of the window from U0 and at U1."""
    c = Checker("YO unknown time")
    varying_off_lagna, nulls, noplace = set(), set(), set()

    def clauses(it):
        return [x for _s, x in _yo_scoped(it)]
    # 1987-08-04: the Moon debilitated in Scorpio and Mars in Cancer, so Neecha-bhanga lists conditions whose value is
    # null (YO §4.4 Consequences; §5 `none` and Self-reference)
    for date in ((1987, 8, 23), (1987, 8, 24), (1987, 8, 4)):
        res, _a, _place, win = _ut_window(date)
        lagna, lons, retro, keys, _signs = _ut_day(date)
        U0, U1 = res["U0"], res["U1"]
        charts = [_ut_at(date, t) for t in [U0 + j * (U1 - U0) / 24 for j in range(24)] + [U1]]
        lam1 = yg.sign_of(charts[-1][0])
        for patch in ({}, VARIANT_RUN):
            s = yg.settings(_flat(patch))
            f = yg.Facts(lagna, lons, s, retro)
            work = yg.evaluate(lagna, lons, s, False, retro, keys, win)
            samples = [_items(yg.evaluate(L, ls, s, True, rs)) for L, ls, rs in charts]
            last = samples[-1]
            compared = 0
            for it in work["items"]:
                lab = "%s %s %s" % (date, json.dumps(patch), it["key"])
                _yo_check(c, lab, it, f, noplace=noplace)
                _yo_rk(c, lab, date, it, samples, varying_off_lagna, nulls)
                if it["applicable"] is not True:
                    continue
                compared += 1
                other = last[it["key"]]
                signs = [[{(lam + h - 1) % 12 for h in hs} for hs in _yo_marks(y)]
                         for y, lam in ((it, f.sign["La"]), (other, lam1))]
                for i, what in enumerate((" lit signs", " dashed signs")):
                    c.eq(lab + what, signs[0][i], signs[1][i])
                c.eq(lab + " labels", [x["label"] for x in clauses(it)], [x["label"] for x in clauses(other)])
                c.eq(lab + " facts", [x["fact"] for x in clauses(it)], [x["fact"] for x in clauses(other)])
            c.eq("%s %s applicable items compared" % (date, json.dumps(patch)), compared >= 4, True)
    # YO §4.4's 1987-08-24 vector: the Moon moves Cn -> Le, and a fact that reads no Lagna varies, Sunaphā's `second`
    c.eq("08-24: Sunapha's second varies and reads no Lagna",
         ((1987, 8, 24), "sunapha sunapha second") in varying_off_lagna, True)
    c.eq("conditions whose value is null were checked", sorted(nulls), _YO_NO_PLACE)
    c.eq("(b) the fact keys of the conditions with no place", sorted(noplace), _YO_NO_PLACE)
    c.done()


def _yo_reads_lagna(fact_key):
    """YO §4.3 and §4.4's E2E Ananya vector: the fact key counts from the Lagna (houseFrom(X,La), grahasIn(n,La,·),
    grahasInKendra(La,·)) or is a lordship (lordOf, housesRuled)."""
    name, args = re.fullmatch(r"(\w+)\((.*)\)", fact_key).groups()
    return name in ("lordOf", "housesRuled") or (name in ("houseFrom", "grahasIn", "grahasInKendra")
                                                  and "La" in args.split(","))


def _yo_rk(c, lab, date, it, samples, varying_off_lagna, nulls):
    """YO §8 (d), R-K, between the working moment and known-time charts at instants spread across the window
    (`samples`, each {item key: item}); a sample can miss a change but never invent one (YO §4.4):
    - a condition whose fact or pass differs at a sample, or whose item or condition is not listed there, is an
      undetermined item's;
    - where the sample's condition has the working moment's fact key, a differing fact needs `valueVaries` and a
      differing pass `passVaries`; where it has another (Viparīta's {L}), the condition needs `valueVaries` or
      `passVaries`, and the item's `lord` condition `valueVaries`, so S13 marks the label (YO §4.2 Unknown birth
      time, item 3);
    - a lordship's pass and houseFrom(none,La)'s never differ;
    - the varying conditions that read no Lagna are collected as (date, "key owner id").
    A condition whose value is null (YO §4.4 Consequences; §5 `none` and Self-reference) has, wherever it is listed,
    the working moment's null, fact and pass, and both fields false; its fact key is collected in `nulls`."""
    lord = next((x for x in it["conditions"] if x["id"] == "lord"), None)
    undetermined = it["applicable"] is not True
    for scope, x in _yo_scoped(it):
        seen = []
        for sample in samples:
            other = sample.get(it["key"])
            conds = [] if other is None else _yo_scoped(other)
            seen.append(next((y for sc, y in conds if sc == scope and y["id"] == x["id"]), None))
        w = "%s %s/%s (%s)" % (lab, scope, x["id"], x["factKey"])
        if x["value"] is None:
            nulls.add(x["factKey"])
            c.eq(w + " null wherever listed",
                 {(y["value"], y["fact"], y["pass"]) for y in seen if y is not None} - {(None, x["fact"], x["pass"])},
                 set())
            if undetermined:
                c.eq(w + " null: both fields false", (x["valueVaries"], x["passVaries"]), (False, False))
        if all(y is not None and (y["fact"], y["pass"]) == (x["fact"], x["pass"]) for y in seen):
            continue
        c.eq(w + " varies, so its item is undetermined", it["applicable"], "undetermined")
        if undetermined:
            same = [y for y in seen if y is not None and y["factKey"] == x["factKey"]]
            c.eq(w + " a sampled change left unmarked (fact, pass)",
                 (any(y["fact"] != x["fact"] for y in same) and not x["valueVaries"],
                  any(y["pass"] != x["pass"] for y in same) and not x["passVaries"]), (False, False))
            if any(y is not None and y["factKey"] != x["factKey"] for y in seen):
                c.eq(w + " another fact key at a sample: marked, and the lord's value marked",
                     (x["valueVaries"] or x["passVaries"], lord is not None and lord["valueVaries"]), (True, True))
        if re.match(r"(lordOf|housesRuled)\(|houseFrom\(none,", x["factKey"]):
            c.eq(w + " pass never varies", {y["pass"] for y in seen if y is not None} - {x["pass"]}, set())
        if not _yo_reads_lagna(x["factKey"]):
            varying_off_lagna.add((date, "%s %s %s" % (it["key"], scope, x["id"])))


def _yo_fields(it):
    """An undetermined item's YO §4.4 fields: {(scope, condition id): (valueVaries, passVaries)} and {ruleId:
    appliesVaries}."""
    return ({(s, x["id"]): (x["valueVaries"], x["passVaries"]) for s, x in _yo_scoped(it)},
            {q["ruleId"]: q["appliesVaries"] for q in it["cancellations"]})


def _yo_no_window_ok(c, lab, result):
    """YO §4.4 "A chart with no window" on every undetermined item of `result`: every field true, but a null value's
    two fields and an `always` test's passVaries false. Returns the fact keys of the null-valued conditions seen."""
    nulls = set()
    for it in result["items"]:
        if it["applicable"] is True:
            continue
        for scope, x in _yo_scoped(it):
            known = x["value"] is not None
            nulls |= set() if known else {x["factKey"]}
            c.eq("%s %s %s/%s" % (lab, it["key"], scope, x["id"]), (x["valueVaries"], x["passVaries"]),
                 (known, known and YOS.rules[(scope, x["id"])][1] != "always"))
        c.eq("%s %s appliesVaries" % (lab, it["key"]), [q["appliesVaries"] for q in it["cancellations"]],
             [True] * len(it["cancellations"]))
    return nulls


def test_yo_varies_fields():
    """YO §4.4 and §8 (i), from the oracle's own window (unknown_time.yoga_window, Y §4.1's segments, each with its
    conservative alternatives); the fields' placement (present exactly on an undetermined item) is _yo_check's:
    - E2E Ananya (Chennai 1987-08-23) under both Gajakesari variants: valueVaries exactly where the fact key reads the
      Lagna and the value is not null; passVaries exactly there but for the tests `always`; appliesVaries exactly for
      the cancellations with a condition that reads the Lagna, kemadruma.cancel.kendraFromLagna and
      sakata.cancel.moonKendraFromLagna. On the spoken line (bphs-36.3) Gajakesari's beneficConjunct and
      beneficAspect are false/false and its kendraFromLagna true/true. The same holds on a window of one segment at
      the working moment with a free Lagna (every Lagna sign taken).
    - Chennai 1987-08-24 (the Moon Cn 28.39° at 00:00, Le 10.38° at 24:00): Sunaphā's `second` true/true (Mars,
      Mercury and Venus in the 2nd before the Moon leaves Cancer, none after), its `twelfthEmpty` false/false.
    - Chennai 1987-08-04 and 08-05: neechabhanga:Mo's `debilitated` (dignity(Mo)) true/true on the 4th, decided in
      the first segment, where the Moon is still in Libra and the catalog emits no neechabhanga:Mo, and false/false
      on the 5th, the Moon in Scorpio all day. On both days its `e` (d9Sign(Mo)) is true/false: the Moon crosses
      navāṃśa boundaries, and Scorpio holds no Taurus navāṃśa, so `e` fails all day (YO §5, Nakṣatra and pāda
      boundaries).
    - Without a window (E2E Ananya and 1987-08-04 with their keys, and E10b-T-UT1 with none): every field true, but a
      null value's two fields (houseFrom(none,La), houseFrom(none,Mo), houseFrom(Mo,Mo) on 1987-08-04) and an
      `always` test's passVaries false.
    - Mercury's nearest tie (MERCURY_TIE, one segment): Y §4.1 takes both natures, so Adhi's mercuryMalefic
      (nature(Me)) is true/true and its other conditions false/false (§4.4 Known over-marks: a nearest-tie Mercury).
      With the Moon moved to Capricorn, Amala's tenthFromMoon (grahasIn(10,Mo,ALL): Mars, Mercury, Jupiter, Venus and
      Saturn in Libra under both natures) has valueVaries true from Mercury's ` (benefic)`/` (malefic)` note alone,
      and passVaries false (Mars and Saturn are malefic either way): §4.4 compares the fact, not the value alone (§9
      D20). Under mercuryTieRule = benefic both are false/false."""
    c = Checker("YO §4.4 varies fields")
    lagna, lons, retro, keys, _signs = _ut_day((1987, 8, 23))
    windows = (("window", _ut_window((1987, 8, 23))[3]),
               ("free Lagna", {"points": [(lagna, lons, retro)], "lagnaFree": True}))
    for (wlab, win), patch in [(w, p) for w in windows for p in ({}, VARIANT_RUN)]:
        s = yg.settings(_flat(patch))
        lab = "Ananya %s %s" % (wlab, json.dumps(patch))
        r = yg.evaluate(lagna, lons, s, False, retro, keys, win)
        und = [it for it in r["items"] if it["applicable"] is not True]
        for it in und:
            conds, cancels = _yo_fields(it)
            want = {}
            for scope, x in _yo_scoped(it):
                reads = _yo_reads_lagna(x["factKey"]) and x["value"] is not None
                want[(scope, x["id"])] = (reads, reads and YOS.rules[(scope, x["id"])][1] != "always")
            c.eq("%s %s conditions" % (lab, it["key"]), conds, want)
            c.eq("%s %s cancellations" % (lab, it["key"]), cancels,
                 {q["ruleId"]: any(_yo_reads_lagna(y["factKey"]) for y in q["conditions"])
                  for q in it["cancellations"]})
        c.eq(lab + " the cancellations whose applies varies",
             sorted({q["ruleId"] for it in und for q in it["cancellations"] if q["appliesVaries"]}),
             ["kemadruma.cancel.kendraFromLagna", "sakata.cancel.moonKendraFromLagna"])
        if wlab != "window":
            continue
        if not patch:
            gk = _yo_fields(_items(r)["gajakesari"])[0]
            c.eq("Ananya Gajakesari's spoken clauses", [gk[("gajakesari", k)] for k in (
                "kendraFromLagna", "beneficConjunct", "beneficAspect")], [(True, True), (False, False), (False, False)])
        _yo_no_window_ok(c, "Ananya no window %s" % json.dumps(patch), yg.evaluate(lagna, lons, s, False, retro, keys))
    s = yg.settings()
    lagna, lons, retro, keys, _signs = _ut_day((1987, 8, 24))
    sunapha = _items(yg.evaluate(lagna, lons, s, False, retro, keys, _ut_window((1987, 8, 24))[3]))["sunapha"]
    c.eq("08-24 Sunapha", _yo_fields(sunapha)[0],
         {("sunapha", "second"): (True, True), ("sunapha", "twelfthEmpty"): (False, False)})
    for day, want in ((4, (True, True)), (5, (False, False))):
        lagna, lons, retro, keys, _signs = _ut_day((1987, 8, day))
        win = _ut_window((1987, 8, day))[3]
        moon = _items(yg.evaluate(lagna, lons, s, False, retro, keys, win))["neechabhanga:Mo"]
        c.eq("08-%02d neechabhanga:Mo debilitated" % day, _yo_fields(moon)[0][("neechabhanga", "debilitated")], want)
        c.eq("08-%02d neechabhanga:Mo e (YO §5)" % day, _yo_fields(moon)[0][("neechabhanga", "e")], (True, False))
        lagna0, lons0, retro0 = win["points"][0]
        c.eq("08-%02d first segment: the Moon's sign, and whether neechabhanga:Mo is emitted" % day,
             (yg.sign_of(lons0["Mo"]), "neechabhanga:Mo" in _items(yg.evaluate(lagna0, lons0, s, True, retro0))),
             (6, False) if day == 4 else (7, True))
        if day == 4:
            c.eq("08-04 no window: the null-valued conditions met",
                 sorted(_yo_no_window_ok(c, "08-04 no window", yg.evaluate(lagna, lons, s, False, retro, keys))),
                 _YO_NO_PLACE)
    inp = VEC["E10b-T-UT1"]["input"]
    _yo_no_window_ok(c, "UT1 no keys", yg.evaluate(inp["lagna"], inp["lon"], s, False))
    capricorn = dict(MERCURY_TIE, Mo=285.0)
    c.eq("Mercury tie, the Moon in Capricorn: the rule", functional.chart_natures(capricorn)["Me"]["ruleId"],
         "mercury-tie-nearest-equidistant")
    for rule, adhi_want, amala_want in (("nearest", (True, True), (True, False)),
                                        ("benefic", (False, False), (False, False))):
        s = yg.settings({"strength.common.mercuryTieRule": rule})
        adhi = _items(yg.evaluate(10.0, MERCURY_TIE, s, False, {}, None,
                                  {"points": [(10.0, MERCURY_TIE, {})], "lagnaFree": False}))["adhi"]
        conds = _yo_fields(adhi)[0]
        c.eq("Mercury tie (%s): Adhi's mercuryMalefic" % rule, conds.pop(("adhi", "mercuryMalefic")), adhi_want)
        c.eq("Mercury tie (%s): Adhi's other conditions" % rule, set(conds.values()), {(False, False)})
        amala = _items(yg.evaluate(10.0, capricorn, s, False, {}, None,
                                   {"points": [(10.0, capricorn, {})], "lagnaFree": False}))["amala"]
        tenth = {x["id"]: x for x in amala["conditions"]}["tenthFromMoon"]
        c.eq("Mercury tie (%s), the Moon in Capricorn: Amala's tenthFromMoon" % rule,
             (tenth["value"], tenth["pass"], tenth["valueVaries"], tenth["passVaries"]),
             (["Ma", "Me", "Ju", "Ve", "Sa"], False) + amala_want)
    c.done()


with open(os.path.join(_vec.ROOT, "test", "fixtures", "external", "IR-YO.json"), encoding="utf-8") as _f:
    YO_FIX = json.load(_f)
_YO_VECTOR_FIELDS = {"id", "provenance", "source", "publishedClaim", "agreement", "agreementSetting", "agreementNote",
                     "working", "input", "expected"}
_YO_AGREEMENT_FIELDS = ["agreement", "agreementNote", "agreementSetting"]
_YO_ITEM_FIELDS = {"id", "present", "figure", "conditions", "cancellations", "marks"}
_YO_COND_FIELDS = {"value", "pass", "refs", "label", "fact"}


def _yo_fixture_condition(w, x, exp):
    """(what, got, want) for one condition of IR-YO.json `expected` (each field only when present; an unknown field
    fails)."""
    out = [(w + " fields known", set(exp) - _YO_COND_FIELDS, set())]
    for k in sorted(_YO_COND_FIELDS & set(exp)):
        got = {kk: x["refs"][kk] for kk in exp["refs"]} if k == "refs" else x[k]
        out.append(("%s %s" % (w, k), got, exp[k]))
    return out


def _yo_fixture_pairs(vid, got, expected):
    """(what, got, want) for every field a vector's `expected` states, on the items `got` (item key -> item): the
    schema's conditions, cancellations, figure, present and id, and the YO §3.2 marks lit, litExcludes, dashed and
    hatched, formed here from refs, pass, group and present as §3.2 defines them (lit and dashed over the drawn
    clauses, _yo_marks)."""
    out = []
    for key, exp in expected.items():
        w = "%s %s" % (vid, key)
        it = got[key]
        out.append((w + " fields known", set(exp) - _YO_ITEM_FIELDS, set()))
        out += [("%s %s" % (w, k), it[k], exp[k]) for k in ("id", "present") if k in exp]
        if "figure" in exp:
            out.append((w + " figure", it["figure"]["template"], exp["figure"]))
        cd = {x["id"]: x for x in it["conditions"]}
        for cid, ce in exp.get("conditions", {}).items():
            out += _yo_fixture_condition("%s %s" % (w, cid), cd[cid], ce)
        rc = {q["ruleId"]: q for q in it["cancellations"]}
        for rid, re_ in exp.get("cancellations", {}).items():
            out.append(("%s %s fields known" % (w, rid), set(re_) - {"applies", "conditions"}, set()))
            if "applies" in re_:
                out.append(("%s %s applies" % (w, rid), rc[rid]["applies"], re_["applies"]))
            qd = {x["id"]: x for x in rc[rid]["conditions"]}
            for cid, ce in re_.get("conditions", {}).items():
                out += _yo_fixture_condition("%s %s %s" % (w, rid, cid), qd[cid], ce)
        marks = exp.get("marks", {})
        out.append((w + " marks known", set(marks) - {"lit", "litExcludes", "dashed", "hatched"}, set()))
        lit, dashed = _yo_marks(it)  # YO §3.2 over the drawn clauses (SCOPE C94)
        if "lit" in marks:
            out.append((w + " lit (YO §3.2)", lit, marks["lit"]))
        if "litExcludes" in marks:
            out.append((w + " lit excludes", sorted(set(lit) & set(marks["litExcludes"])), []))
        if "dashed" in marks:
            out.append((w + " dashed (YO §3.2)", dashed, marks["dashed"]))
        for rid, hs in marks.get("hatched", {}).items():
            out.append(("%s hatched %s (YO §3.2)" % (w, rid),
                        sorted({h for x in rc[rid]["conditions"] for h in x["refs"]["houses"]}), hs))
    return out


def test_yo_fixture():
    """Every vector of test/fixtures/external/IR-YO.json (a second transcription of YO §7, beside YO_VECTORS): its
    input through the oracle under the default settings, each field `expected` states (_yo_fixture_pairs); the
    positions copied from E10b exactly, and a derived vector's graha longitudes YO-D-AN's with its own Lagna (YO-D-AN
    Cancer, YO-D-AN-Sc Scorpio, YO §7.3); the same vector ids as YO §7; a source's parenthesised quote of yogas is
    yogas' own words (YO-T-NB-moon: "no graha among the seven", YO §5 `none`).
    A vector with `agreement` (the schema: published only, 'disagrees-by-setting', with `agreementSetting` and
    `agreementNote`) is YO-P-R12 alone, the one statement YO §7.1 records as a disagreement (YO §8 (a)). Evaluated
    under its agreementSetting, relationshipMode naisargika, its expectation fails exactly at Gajakesari's
    notEnemySign value, pass and fact: Raman's "inimical house" is that setting's value (test_yo_relationship_mode
    asserts the values)."""
    c = Checker("IR-YO.json vectors")
    c.eq("vector ids = YO §7", [v["id"] for v in YO_FIX["vectors"]], [vid for vid, _src, _exp in YO_VECTORS])
    own = {vid: src for vid, src, _exp in YO_VECTORS}
    quotes = 0
    disagreements = {}
    for v in YO_FIX["vectors"]:
        c.eq(v["id"] + " fields known", set(v) - _YO_VECTOR_FIELDS, set())
        for q in re.findall(r"yogas §[\d.]+ \(([^)]+)\)", v["source"]):  # a quote of yogas is its own words
            c.eq("%s quotes yogas: %s" % (v["id"], q), q.lower() in SPEC.lower(), True)
            quotes += 1
        inp = v["input"]
        if "positionsFrom" in inp:
            src = VEC[inp["positionsFrom"]]["input"]
            c.eq("%s positions = %s" % (v["id"], inp["positionsFrom"]), (inp["lagna"], inp["lon"]),
                 (src["lagna"], src["lon"]))
        else:  # a derived vector (YO §7.3): YO-D-AN's graha longitudes, and the Lagna of its own transcription
            c.eq("%s graha positions = YO-D-AN's" % v["id"], inp["lon"], _AN["lon"])
            c.eq("%s Lagna = YO §7.3's" % v["id"], inp["lagna"], own[v["id"]]["lagna"])
        for what, got, want in _yo_fixture_pairs(v["id"], _items(_eval(inp)), v["expected"]):
            c.eq(what, got, want)
        present = sorted(set(_YO_AGREEMENT_FIELDS) & set(v))
        if present:
            c.eq(v["id"] + " agreement", (present, v["provenance"], v["agreement"], v["agreementNote"].strip() != ""),
                 (_YO_AGREEMENT_FIELDS, "published", "disagrees-by-setting", True))
            alt = _items(yg.evaluate(inp["lagna"], inp["lon"], yg.settings(v["agreementSetting"]),
                                     inp.get("timeKnown", True)))
            disagreements[v["id"]] = (v["agreementSetting"], sorted(
                what for what, got, want in _yo_fixture_pairs(v["id"], alt, v["expected"]) if got != want))
    c.eq("the disagreements by setting (YO §7.1)", disagreements,
         {"YO-P-R12": ({"jaimini.dignity.relationshipMode": "naisargika"},
                       ["YO-P-R12 gajakesari notEnemySign %s" % k for k in ("fact", "pass", "value")])})
    c.eq("a vector quotes yogas", quotes > 0, True)
    c.done()
