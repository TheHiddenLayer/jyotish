"""Oracle tests for bhava_links.py: the bhāva link table, DA1 of the Wave 2A package IR-DA
(docs/spec/redesign/IR-DA.md, cited "DA §x").

Expected values come only from the spec text (DA §8.1-§8.2, transcribed below; the source strings, the reason templates,
the matter-varga table and the degrees DA §8.2 prints are read from the markdown at test time, so a transcription slip
in bhava_links.py or a stale copy here shows up), from the published inputs the spec cites
(test/fixtures/external/E10b.json; the state inputs of test/fixtures/instrument-states.json, whose positions the oracle
computes itself) and from other oracle modules' own transcriptions (dignity.graha_aspects, unknown_time.QUARTER_GRADES),
never from the TypeScript engine. DA §9 item 3: every DA1 vector, and the section keys of DA §7.1 (the oracle twin
row of ruling 16).

Run: python -I -m pytest oracle/tests/test_bhava_links.py
"""

# Run as a script (python -I oracle/tests/test_<unit>.py [more test files, pytest options]): the same run under pytest,
# whose conftest.py puts the oracle's modules on sys.path before the imports below. The further arguments are passed
# on, so the glob form python -I oracle/tests/test_*.py runs every file it names, not the first alone.
if __name__ == "__main__":
    import sys

    import pytest

    raise SystemExit(pytest.main(["-q", "-p", "no:cacheprovider", __file__, *sys.argv[1:]]))

import json
import math
import os
import random
import re
from datetime import datetime, timezone
from zoneinfo import ZoneInfo

import _vec
from _vec import Checker, SIGNS

import swisseph as swe

import astro
import bhava_links as bl
import dignity
import dump
import dump_registry
import dump_settings
import strength
import timeinput as ti
import unknown_time as ut
import vargas

SPEC = _vec.read_spec(os.path.join("redesign", "IR-DA.md"))
with open(os.path.join(_vec.ROOT, "test", "fixtures", "external", "E10b.json"), encoding="utf-8") as _f:
    E10B = {v["id"]: v["input"] for v in json.load(_f)["vectors"]}
with open(os.path.join(_vec.ROOT, "test", "fixtures", "instrument-states.json"), encoding="utf-8") as _f:
    STATES = json.load(_f)

NINE = ["Su", "Mo", "Ma", "Me", "Ju", "Ve", "Sa", "Ra", "Ke"]
SEVEN = NINE[:7]
EPOCH = datetime(1970, 1, 1, tzinfo=timezone.utc)
RECORD_KEYS = ["reference", "co_lord_variant", "source", "houses"]
HOUSE_KEYS = ["x", "sign", "lord", "lord_sign", "lord_house", "house_from_lagna", "occupants", "full_drishti",
              "partial_drishti", "sav", "matter_varga", "lords"]
MATTER_KEYS = ["varga", "ref_sign", "x_sign", "lord", "lord_sign", "house", "source"]
FLAG_INDEX = {"rules": 0, "occupies": 1, "nodeWithLord": 2, "aspects": 3, "conjunctLx": 4, "aspectsLx": 5}
# DA §1: the single Parāśarī lords (JM §1), transcribed here from the spec line, not from bhava_links.LORD
LORD_LINE = re.search(r"`LORD` = ([^(]+) \(JM §1\)", SPEC).group(1)

astro.init()


# ---------------------------------------------------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------------------------------------------------


def S(name):
    return SIGNS.index(name)


def _lords(spec):
    """{g: "flag flag d6"} (the DA §8 notation) -> {g: [7 flags..., dusthana]} (DA §7.1 lords)."""
    out = {}
    for g, text in spec.items():
        entry = [False] * 6 + [None]
        for tok in text.split():
            if tok.startswith("d"):
                entry[6] = int(tok[1:])
            else:
                entry[FLAG_INDEX[tok]] = True
        out[g] = entry
    return out


def _row(x, sign, lord, lord_sign, lord_house, hfl, occ, full, partial, lords, mv=None):
    """A DA §8 row, every field but sav (the oracle's own SAV is checked by test_sav)."""
    return {"x": x, "sign": S(sign), "lord": lord, "lord_sign": S(lord_sign), "lord_house": lord_house,
            "house_from_lagna": hfl, "occupants": occ, "full_drishti": full, "partial_drishti": partial,
            "matter_varga": None if mv is None else {"varga": mv[0], "ref_sign": S(mv[1]), "x_sign": S(mv[2]),
                                                     "lord": mv[3], "lord_sign": S(mv[4]), "house": mv[5]},
            "lords": _lords(lords)}


def _check_row(c, label, rec, exp):
    got = dict(rec["houses"][exp["x"] - 1])
    sav = got.pop("sav")
    c.eq(label + " sav is an int 0..56", isinstance(sav, int) and 0 <= sav <= 56, True)
    mv = got.get("matter_varga")
    if mv is not None:
        got["matter_varga"] = {k: v for k, v in mv.items() if k != "source"}
    for k in HOUSE_KEYS:
        if k != "sav":
            c.eq("%s %s" % (label, k), got[k], exp[k])


def _jd_of(state):
    """JD UT of a state's zone-time input: the IANA offset from the system tz database, then the oracle's own clock
    path (timeinput.clock_jd_ut, AC §4.1)."""
    i = state["input"]
    d = i["dateTime"]
    local = datetime(d["year"], d["month"], d["day"], d["hour"], d["minute"], d["second"],
                     tzinfo=ZoneInfo(i["place"]["tz"]))
    return ti.clock_jd_ut((local - EPOCH).total_seconds() * 1000)


def _state_chart(name):
    """(lagna_lon, lons) of the oracle's chart of a fixture state (default settings)."""
    st = STATES[name]
    p = st["input"]["place"]
    _aya, b = astro.positions({"jd_ut": _jd_of(st), "lat": p["lat"], "lon": p["lon"], "alt": p["elevation"] or 0.0})
    return b["As"]["lon"], {g: b[g]["lon"] for g in NINE}


def _vector(vid):
    i = E10B[vid]
    return i["lagna"], i["lon"]


def _truncated(lon):
    """DA §8.2 prints degrees truncated to two decimals."""
    return math.floor(lon * 100) / 100


# ---------------------------------------------------------------------------------------------------------------------
# DA §1, §2.5, §5: the tables and strings, read from the spec
# ---------------------------------------------------------------------------------------------------------------------


def _backticked(cell):
    return re.findall(r"`([^`]*)`", cell)


def test_tables_and_strings_from_the_spec():
    """DA §1 LORD and CANON, DA §2.5's matter table, DA §5's two record sources and coLordVariant, byte for byte."""
    c = Checker("DA §1 §2.5 §5 tables")
    lords = dict(pair.split() for pair in LORD_LINE.split(", "))
    c.eq("LORD (DA §1)", [lords[s] for s in SIGNS], list(bl.LORD))
    canon = re.search(r"`CANON` = ([A-Za-z ]+) \(`PLANET_IDS`\)", SPEC).group(1).split()
    c.eq("CANON (DA §1)", canon, bl.CANON)
    rows = _vec.md_table_after(SPEC, "### 2.5 The matter varga")
    c.eq("matter table (DA §2.5)", {int(r[0]): (_backticked(r[1])[0].strip("'"), _backticked(r[2])[0]) for r in rows},
         bl.MATTER)
    for ref in ("lagna", "moon"):
        m = re.search(r"- `reference = '%s'`: `([^`]*)`" % ref, SPEC)
        c.eq("source %s (DA §5)" % ref, bl.SOURCE[ref], m.group(1))
    c.eq("coLordVariant (DA §5)", bl.CO_LORD_VARIANT, re.search(r"`coLordVariant`: `([A-Za-z]+)`", SPEC).group(1))
    c.done()


def _reason_table():
    """DA §5 reason templates: {kind: (text template, source for the seven, source for the nodes)}; the aspects row
    names the seven's source first and the nodes' second, and aspectsLx reads "as `aspects`". The dusthana row is
    (text template, source for lordship alone, source when `occupies` also holds), read in the cell's order (the nodes
    rule no sign, so never have that reason)."""
    out = {}
    for r in _vec.md_table_after(SPEC, "Reason texts (ASCII but for"):
        kind, text = _backticked(r[0])[0], _backticked(r[1])[0]
        if r[2] == "as `aspects`":
            out[kind] = (text,) + out["aspects"][1:]
            continue
        if kind == "dusthana":
            out[kind] = (text,) + re.fullmatch(r"`([^`]*)`; when `occupies` also holds, `([^`]*)`", r[2]).groups()
            continue
        src = _backticked(r[2])
        out[kind] = (text, src[0], src[1] if kind == "aspects" else src[0])
    return out


REASONS = _reason_table()


def _expected_reasons(rec, x, g, nodes):
    """DA §2.4 + §5, built from the spec's templates (not from bhava_links): the reason items of g on bhāva x."""
    row = rec["houses"][x - 1]
    entry = row["lords"].get(g)
    if entry is None:
        return []
    G, L = bl.ENGLISH[g], bl.ENGLISH[row["lord"]]
    R = {"lagna": "the Lagna", "moon": "the Moon"}[rec["reference"]]
    kinds = [k for k, i in FLAG_INDEX.items() if entry[i]] + (["dusthana"] if entry[6] is not None else [])
    out = []
    for kind in kinds:
        tmpl, src_a, src_b = REASONS[kind]
        k = {6: "6th", 8: "8th", 12: "12th"}.get(entry[6])
        text = tmpl.replace("{G}", G).replace("{L}", L).replace("{x}", str(x)).replace("{R}", R).replace("{k}", str(k))
        if kind == "dusthana":  # DA §5: PD 15.5 only when g also occupies the bhāva
            src = src_b if entry[FLAG_INDEX["occupies"]] else src_a
        else:
            src = src_b.replace("<value>", nodes) if g in ("Ra", "Ke") else src_a
        out.append({"kind": kind, "text": text, "source": src})
    return out


def test_reasons_from_the_spec():
    """DA §9 item 1: the reason texts and sources of DA1-D-01 x = 10 equal DA §5's strings byte for byte (the printed
    example with both dusthana sources, and the templates for every entry); every graha and bhāva of the four published
    charts, both references, and the nodes' source under each drishti.nodes value; on those charts and 50 seeded ones
    the dusthana source cites PD 15.5 exactly when the graha also occupies the bhāva, and both cases occur."""
    c = Checker("DA §2.4 §5 reasons")
    lagna, lons = _state_chart("reference")
    rec = bl.bhava_links_from("lagna", lagna, lons)
    ex = re.search(r"Example \(DA1-D-01, x = 10, Jupiter\): (.*?)\n\n", SPEC, re.S).group(1)
    printed = [" ".join(t.split()) for t in _backticked(ex)]
    c.eq("DA §5 example: Jupiter's three texts, its dusthana source, Mars's text", len(printed), 5)
    ju_texts, ju_source, ma_text = printed[:3], printed[3], printed[4]
    ju = bl.reasons(rec, 10, "Ju")
    c.eq("DA1-D-01 x = 10 Jupiter (DA §5 example)", [r["text"] for r in ju], ju_texts)
    c.eq("DA1-D-01 x = 10 Jupiter dusthana source (DA §5 example: with the graha in the bhāva)",
         (ju[-1]["kind"], ju[-1]["source"]), ("dusthana", ju_source))
    c.eq("DA1-D-01 x = 10 Mars dusthana, the first source (DA §5 example: Mars is not in the 10th)",
         [(r["text"], r["source"]) for r in bl.reasons(rec, 10, "Ma") if r["kind"] == "dusthana"],
         [(ma_text, REASONS["dusthana"][1])])
    c.eq("DA1-D-01 x = 10 every reason", {g: bl.reasons(rec, 10, g) for g in NINE},
         {g: _expected_reasons(rec, 10, g, "seventhOnly") for g in NINE})
    charts = [(vid,) + _vector(vid) for vid in ("E10b-P-R20", "E10b-P-SAN", "E10b-P-R10", "E10b-P-R11")]
    rng = random.Random(51211)
    charts += [("seeded %d" % i,) + _random_chart(rng) for i in range(50)]
    seen = {}
    for vid, la, lo in charts:
        for ref in ("lagna", "moon"):
            for nodes in ("seventhOnly", "jupiterLike", "none"):
                r = bl.bhava_links_from(ref, la, lo, nodes)
                for x in range(1, 13):
                    for g in NINE:
                        got = bl.reasons(r, x, g, nodes)
                        c.eq("%s %s %s x %d %s" % (vid, ref, nodes, x, g), got, _expected_reasons(r, x, g, nodes))
                        for item in got:
                            if item["kind"] == "dusthana":
                                occupies = r["houses"][x - 1]["lords"][g][FLAG_INDEX["occupies"]]
                                seen.setdefault(occupies, set()).add("PD 15.5" in item["source"])
    c.eq("dusthana source cites PD 15.5 exactly when occupies holds, both cases occur (DA §9 item 1)", seen,
         {False: {False}, True: {True}})
    words = re.compile(r"\b(harmed|strong|weak|good|bad|benefic|malefic)\b|\d+\.\d+|°")
    c.eq("no verdict word, degree or strength in any text (DA §5)",
         [r["text"] for x in range(1, 13) for g in NINE for r in bl.reasons(rec, x, g) if words.search(r["text"])], [])
    names = re.search(r"`POINT_NAMES\[·\]\.english`, `(\w+)` … `(\w+)`, of\s+which `(\w+)` carries `ā` U\+0101",
                      SPEC)
    c.eq("names: Sun … Ketu, Rāhu with ā (DA §5)", (bl.ENGLISH["Su"], bl.ENGLISH["Ke"], bl.ENGLISH["Ra"]),
         names.groups())
    c.eq("names ASCII but for Rāhu's ā (DA §5)",
         {g: n.replace("\u0101", "a").isascii() and (g == "Ra") == ("\u0101" in n) for g, n in bl.ENGLISH.items()},
         {g: True for g in NINE})
    unnamed = [r["text"] for x in range(1, 13) for g in NINE for r in bl.reasons(rec, x, g)]
    for n in bl.ENGLISH.values():
        unnamed = [t.replace(n, "") for t in unnamed]
    c.eq("texts are ASCII but for {G} and {L} (DA §5)", all(t.isascii() for t in unnamed), True)
    c.done()


# ---------------------------------------------------------------------------------------------------------------------
# DA §8.1 published charts
# ---------------------------------------------------------------------------------------------------------------------

PUBLISHED = [
    ("DA1-P-R20", "E10b-P-R20", "lagna", _row(
        10, "Pi", "Ju", "Pi", 10, 10, ["Ve", "Me", "Ju", "Sa"], [], ["Ma"],
        {"Su": "d6", "Me": "occupies conjunctLx", "Ju": "rules occupies", "Ve": "occupies conjunctLx d8",
         "Sa": "occupies conjunctLx d12"}, ("D10", "Sc", "Le", "Su", "Ar", 6))),
    ("DA1-P-SAN", "E10b-P-SAN", "lagna", _row(
        10, "Ar", "Ma", "Ge", 12, 10, ["Me"], [], ["Mo", "Sa"],
        {"Ma": "rules d8", "Me": "occupies d6", "Ju": "d12", "Ve": "conjunctLx", "Sa": "aspectsLx"},
        ("D10", "Ar", "Cp", "Sa", "Ar", 1))),
    ("DA1-P-SAN", "E10b-P-SAN", "lagna", _row(
        12, "Ge", "Me", "Ar", 10, 12, ["Ve", "Ma"], ["Sa"], ["Me", "Ju"],
        {"Ma": "occupies d6", "Me": "rules", "Ve": "occupies d12", "Sa": "aspects d8"})),
    ("DA1-P-R10", "E10b-P-R10", "lagna", _row(
        9, "Sc", "Ma", "Sc", 9, 9, ["Ma", "Mo", "Ke"], ["Ra"], ["Su", "Me", "Ve", "Sa"],
        {"Mo": "occupies conjunctLx", "Ma": "rules occupies d6", "Me": "d8", "Ve": "d12", "Ra": "aspects aspectsLx",
         "Ke": "occupies nodeWithLord"})),
    ("DA1-P-R10", "E10b-P-R10", "lagna", _row(
        2, "Ar", "Ma", "Sc", 9, 2, [], [], ["Su", "Me", "Ju", "Ve", "Sa"],
        {"Mo": "conjunctLx", "Ma": "rules d8", "Me": "d6", "Ju": "d12", "Ra": "aspectsLx", "Ke": "nodeWithLord"})),
    ("DA1-P-R11", "E10b-P-R11", "moon", _row(
        7, "Cn", "Mo", "Cp", 1, 10, ["Ju"], ["Mo"], ["Ma", "Sa"],
        {"Mo": "rules aspects", "Me": "d12", "Ju": "occupies aspectsLx d6", "Sa": "d8"},
        ("D9", "Ar", "Li", "Ve", "Ta", 2))),
    ("DA1-P-R11", "E10b-P-R11", "moon", _row(
        8, "Le", "Su", "Vi", 9, 11, ["Me"], [], ["Mo", "Ma", "Sa"],
        {"Su": "rules", "Mo": "d12", "Me": "occupies", "Ju": "d8", "Ve": "conjunctLx", "Sa": "aspectsLx d6"})),
]

# DA §8.1: the signs each published chart lists (Lagna first, then Su .. Ke)
PUBLISHED_SIGNS = {
    "E10b-P-R20": "Ge Ar Ar Ge Pi Pi Pi Pi Sg Ge",
    "E10b-P-SAN": "Cn Ta Le Ge Ar Sc Ge Sg Vi Pi",
    "E10b-P-R10": "Pi Le Sc Sc Vi Cp Vi Le Ta Sc",
    "E10b-P-R11": "Li Vi Cp Sc Le Cn Vi Sg Ge Sg",
}


def test_published_vectors():
    """DA §8.1: DA1-P-R20, -SAN, -R10, -R11 field by field, through the pure core on E10b's positions (each vector's
    own settings, e.g. its ayanāṃśa, are already in those positions); the occupant longitudes DA1-P-R20 prints."""
    c = Checker("DA §8.1 published charts")
    for vid, signs in PUBLISHED_SIGNS.items():
        la, lo = _vector(vid)
        c.eq(vid + " signs (DA §8.1)", [bl.sign_of(la)] + [bl.sign_of(lo[g]) for g in NINE],
             [S(s) for s in signs.split()])
    for name, vid, ref, exp in PUBLISHED:
        la, lo = _vector(vid)
        rec = bl.bhava_links_from(ref, la, lo)
        c.eq(name + " record keys", list(rec), RECORD_KEYS)
        _check_row(c, "%s %s x %d" % (name, ref, exp["x"]), rec, exp)
    _la, lo = _vector("E10b-P-R20")
    c.eq("DA1-P-R20 occupant longitudes (truncated)", [_truncated(lo[g]) for g in ("Ve", "Me", "Ju", "Sa")],
         [336.19, 340.72, 341.23, 358.36])
    c.done()


# ---------------------------------------------------------------------------------------------------------------------
# DA §8.2 instrument states
# ---------------------------------------------------------------------------------------------------------------------

STATE_ROWS = [
    ("DA1-D-01", "reference", "lagna", _row(
        10, "Ar", "Ma", "Le", 2, 10, ["Ju"], [], ["Su", "Mo", "Ma", "Me", "Ve"],
        {"Su": "conjunctLx", "Ma": "rules d8", "Me": "conjunctLx d6", "Ju": "occupies aspectsLx d12",
         "Ve": "conjunctLx", "Sa": "aspectsLx"}, ("D10", "Vi", "Ge", "Me", "Li", 2))),
    ("DA1-D-01", "reference", "lagna", _row(
        7, "Cp", "Sa", "Sc", 5, 7, [], ["Mo", "Sa"], ["Ju"],
        {"Su": "d8", "Mo": "aspects", "Ma": "aspectsLx", "Me": "d6", "Ju": "d12", "Sa": "rules aspects"},
        ("D9", "Sg", "Ge", "Me", "Ge", 7))),
    ("DA1-D-02", "secondChart", "moon", _row(
        10, "Cn", "Mo", "Li", 1, 2, ["Ra"], ["Ke"], ["Su", "Mo", "Me", "Ju", "Ve", "Sa"],
        {"Mo": "rules", "Me": "d12", "Ju": "aspectsLx d6", "Sa": "aspectsLx d8", "Ra": "occupies", "Ke": "aspects"},
        ("D10", "Ar", "Cp", "Sa", "Vi", 6))),
    ("DA1-D-02", "secondChart", "lagna", _row(
        10, "Pi", "Ju", "Ar", 11, 10, [], [], ["Su", "Me", "Ve"],
        {"Su": "d6", "Mo": "aspectsLx", "Ju": "rules", "Ve": "d8", "Sa": "conjunctLx d12"},
        ("D10", "Sc", "Le", "Su", "Ta", 7))),
    ("DA1-D-03", "polar", "lagna", _row(
        10, "Ar", "Ma", "Le", 2, 10, ["Ke"], ["Ra"], ["Ma"],
        {"Ma": "rules d8", "Me": "d6", "Ju": "d12", "Ra": "aspects", "Ke": "occupies"},
        ("D10", "Ta", "Aq", "Sa", "Sc", 7))),
]

# DA §8.2: single entries of DA1-D-01
STATE_ENTRIES = [("reference", 5, "Sc", "Ma", "rules aspects d6"), ("reference", 2, "Le", "Ju", "aspects aspectsLx d8")]


def _printed_degrees(vid):
    """DA §8.2: the (sign, truncated degree) pairs a state vector prints, {point: (sign, deg or None)}."""
    para = re.search(r"\*\*%s\*\*(.*?)(?:\n- |\n\*\*)" % vid, SPEC, re.S).group(1)
    out = {}
    for name, sign, deg in re.findall(r"\b(Lagna|Su|Mo|Ma|Me|Ju|Ve|Sa|Ra|Ke) (Ar|Ta|Ge|Cn|Le|Vi|Li|Sc|Sg|Cp|Aq|Pi)"
                                      r"(?: (\d+\.\d+)°)?", para):
        out.setdefault(name, (S(sign), float(deg) if deg else None))
    return out


def test_state_vectors():
    """DA §8.2: DA1-D-01 .. D-03 from the oracle's own chart of each fixture state (default settings); the signs and
    truncated degrees the spec prints; DA1-D-01's D9 and D10 reference signs; its 'moon' rows equal the 'lagna' rows
    but for reference and source; DA1-D-03 (polar) is computed for both references."""
    c = Checker("DA §8.2 instrument states")
    for vid, state in (("DA1-D-01", "reference"), ("DA1-D-02", "secondChart"), ("DA1-D-03", "polar")):
        lagna, lons = _state_chart(state)
        pts = {"Lagna": lagna, **lons}
        for name, (sign, deg) in _printed_degrees(vid).items():
            c.eq("%s %s sign" % (vid, name), bl.sign_of(pts[name]), sign)
            if deg is not None:
                c.eq("%s %s degree (truncated)" % (vid, name), _truncated(pts[name]), deg)
    for vid, state, ref, exp in STATE_ROWS:
        lagna, lons = _state_chart(state)
        rec = bl.bhava_links(True, ref, lagna, lons)
        _check_row(c, "%s %s x %d" % (vid, ref, exp["x"]), rec, exp)
    lagna, lons = _state_chart("reference")
    rec = bl.bhava_links_from("lagna", lagna, lons)
    for _state, x, sign, g, flags in STATE_ENTRIES:
        c.eq("DA1-D-01 x %d sign" % x, rec["houses"][x - 1]["sign"], S(sign))
        c.eq("DA1-D-01 x %d %s entry" % (x, g), rec["houses"][x - 1]["lords"][g], _lords({g: flags})[g])
    c.eq("DA1-D-01 D9 Lagna, Moon (Sg)", [vargas.varga_sign(lagna, "D9"), vargas.varga_sign(lons["Mo"], "D9")],
         [S("Sg")] * 2)
    c.eq("DA1-D-01 D10 Lagna, Moon (Vi)", [vargas.varga_sign(lagna, "D10"), vargas.varga_sign(lons["Mo"], "D10")],
         [S("Vi")] * 2)
    moon = bl.bhava_links_from("moon", lagna, lons)
    c.eq("DA1-D-01 'moon' rows = 'lagna' rows", moon["houses"], rec["houses"])
    c.eq("DA1-D-01 'moon' reference, source", (moon["reference"], moon["source"]), ("moon", bl.SOURCE["moon"]))
    lagna, lons = _state_chart("polar")
    c.eq("DA1-D-03 polar: both references computed",
         [len(bl.bhava_links(True, r, lagna, lons)["houses"]) for r in ("lagna", "moon")], [12, 12])
    c.done()


def test_unknown_time():
    """DA1-D-04 (DA §2.1 item 1): the fixture's unknownTime state is INVALID_INPUT for both references, with the
    spec's message."""
    c = Checker("DA1-D-04 unknown time")
    st = STATES["unknownTime"]
    c.eq("fixture timeKnown", st["input"]["timeKnown"], False)
    lagna, lons = _state_chart("unknownTime")
    msg = re.search(r"message\s+`([^`]+)`", SPEC).group(1)
    for ref in ("lagna", "moon"):
        try:
            bl.bhava_links(st["input"]["timeKnown"], ref, lagna, lons)
            c.eq(ref + " refused", "computed", "INVALID_INPUT")
        except bl.Refused as r:
            c.eq(ref + " refused", (r.code, str(r)), ("INVALID_INPUT", msg))
    c.done()


# ---------------------------------------------------------------------------------------------------------------------
# DA §2.2-§2.3 properties on seeded charts
# ---------------------------------------------------------------------------------------------------------------------


def _random_chart(rng):
    lons = {g: rng.uniform(0.0, 360.0) for g in NINE[:8]}
    lons["Ke"] = (lons["Ra"] + 180.0) % 360.0
    return rng.uniform(0.0, 360.0), lons


def test_drishti_filters():
    """DA §9 item 1: fullDrishti and partialDrishti equal a filter of the oracle's graha aspects on 50 seeded charts:
    full = dignity.graha_aspects (JM §4.1, the nodes seventhOnly), partial = the quarter grades of display §9.2
    (unknown_time.QUARTER_GRADES, by house from the graha) for the seven where the aspect is not full; and the nodes'
    full aspects under drishti.nodes jupiterLike (houses 5, 7, 9) and none."""
    c = Checker("DA §2.2 drishti")
    rng = random.Random(20261211)
    node_houses = {"seventhOnly": (7,), "jupiterLike": (5, 7, 9), "none": ()}
    for i in range(50):
        lagna, lons = _random_chart(rng)
        sg = {g: bl.sign_of(lons[g]) for g in NINE}
        for ref in ("lagna", "moon"):
            for nodes, houses in node_houses.items():
                rec = bl.bhava_links_from(ref, lagna, lons, nodes)
                for row in rec["houses"]:
                    xs = row["sign"]

                    def full(g):
                        if g in ("Ra", "Ke"):
                            return (xs - sg[g]) % 12 + 1 in houses
                        return dignity.graha_aspects(g, sg[g], xs)

                    c.eq("chart %d %s %s x %d full" % (i, ref, nodes, row["x"]), row["full_drishti"],
                         [g for g in NINE if full(g)])
                    c.eq("chart %d %s %s x %d partial" % (i, ref, nodes, row["x"]), row["partial_drishti"],
                         [g for g in SEVEN if not full(g) and (xs - sg[g]) % 12 + 1 in ut.QUARTER_GRADES])
    c.done()


def test_link_flags():
    """DA §2.3 on 50 seeded charts, both references: each flag re-derived from its definition (the lord table read
    from the spec); `lords` holds exactly the grahas with a link, keys in CANON order; conjunctLx and aspectsLx never
    for L itself; Rāhu and Ketu never rule; the 'lagna' row x has houseFromLagna x; occupants by longitude."""
    c = Checker("DA §2.3 link flags")
    lord = [dict(p.split() for p in LORD_LINE.split(", "))[s] for s in SIGNS]
    full = {"Ma": (3, 6, 7), "Ju": (4, 6, 8), "Sa": (2, 6, 9)}
    rng = random.Random(1211)
    for i in range(50):
        lagna, lons = _random_chart(rng)
        sg = {g: int(lons[g] // 30) for g in NINE}
        for ref in ("lagna", "moon"):
            rec = bl.bhava_links_from(ref, lagna, lons)
            R = int(lagna // 30) if ref == "lagna" else sg["Mo"]
            for row in rec["houses"]:
                x, xs = row["x"], (R + row["x"] - 1) % 12
                L = lord[xs]
                exp = {}
                for g in NINE:
                    offs = full.get(g, (6,))
                    f = [L == g, sg[g] == xs, g in ("Ra", "Ke") and sg[g] == sg[L], (xs - sg[g]) % 12 in offs,
                         g in SEVEN and g != L and sg[g] == sg[L], g != L and (sg[L] - sg[g]) % 12 in offs]
                    ks = [k for k in (6, 8, 12) if lord[(xs + k - 1) % 12] == g]
                    if any(f) or ks:
                        exp[g] = f + [ks[0] if ks else None]
                c.eq("chart %d %s x %d lords" % (i, ref, x), row["lords"], exp)
                c.eq("chart %d %s x %d lords in CANON order" % (i, ref, x), list(row["lords"]),
                     [g for g in NINE if g in row["lords"]])
                c.eq("chart %d %s x %d L itself" % (i, ref, x), row["lords"][L][4:6], [False, False])
                c.eq("chart %d %s x %d occupants by longitude" % (i, ref, x), row["occupants"],
                     sorted((g for g in NINE if sg[g] == xs), key=lambda g: lons[g]))
                if ref == "lagna":
                    c.eq("chart %d x %d houseFromLagna" % (i, x), row["house_from_lagna"], x)
                c.eq("chart %d %s x %d nodes rule nothing" % (i, ref, x),
                     [row["lords"].get(g, [False] * 7)[0] for g in ("Ra", "Ke")] +
                     [row["lords"].get(g, [None] * 7)[6] for g in ("Ra", "Ke")], [False, False, None, None])
    c.done()


def test_dusthana_single_valued():
    """DA §2.3: rulesDusthanaFromX is single-valued for every graha over all 12 x 12 (reference sign, x) pairs."""
    c = Checker("DA §2.3 rulesDusthanaFromX")
    for R in range(12):
        for x in range(1, 13):
            xs = (R + x - 1) % 12
            for g in NINE:
                c.eq("R %d x %d %s" % (R, x, g), len([k for k in (6, 8, 12) if bl.LORD[(xs + k - 1) % 12] == g]) <= 1,
                     True)
    c.done()


def test_sav_and_matter_varga():
    """DA §2.2 sav = the chart's SAV at Xs (strength A3, bphs, on the D1 signs of the seven and the Lagna; each SAV sums
    to 337); DA §2.5 matter_varga on x = 7 and 10 only, counted within D9 / D10 from the varga sign of the reference."""
    c = Checker("DA §2.2 sav, §2.5 matter varga")
    rng = random.Random(7)
    for i in range(30):
        lagna, lons = _random_chart(rng)
        signs = {g: int(lons[g] // 30) for g in SEVEN}
        signs["La"] = int(lagna // 30)
        sav = strength.bav_from_signs(signs)["sav"]
        for ref in ("lagna", "moon"):
            rec = bl.bhava_links_from(ref, lagna, lons)
            c.eq("chart %d %s sav" % (i, ref), [row["sav"] for row in rec["houses"]],
                 [sav[row["sign"]] for row in rec["houses"]])
            c.eq("chart %d %s sav total" % (i, ref), sum(row["sav"] for row in rec["houses"]), 337)
            ref_lon = lagna if ref == "lagna" else lons["Mo"]
            for row in rec["houses"]:
                mv = row["matter_varga"]
                if row["x"] not in (7, 10):
                    c.eq("chart %d %s x %d no matter varga" % (i, ref, row["x"]), mv, None)
                    continue
                vg = "D9" if row["x"] == 7 else "D10"
                r0 = vargas.varga_sign(ref_lon, vg)
                xs = (r0 + row["x"] - 1) % 12
                ls = vargas.varga_sign(lons[bl.LORD[xs]], vg)
                c.eq("chart %d %s x %d matter varga" % (i, ref, row["x"]), [mv[k] for k in MATTER_KEYS],
                     [vg, r0, xs, bl.LORD[xs], ls, (ls - r0) % 12 + 1, bl.MATTER[row["x"]][1]])
    c.done()


def test_cusp_and_motion():
    """DA §2.6: a graha exactly on a cusp (lon = 30 s) is in sign s; DA1 reads signs only (no speed input)."""
    c = Checker("DA §2.6 cusps")
    lagna, lons = _vector("E10b-P-R20")
    on = dict(lons)
    on["Ju"] = 330.0  # the cusp of Pisces
    rec = bl.bhava_links_from("lagna", lagna, on)
    c.eq("Ju at 330.0 occupies Pisces (x = 10)", "Ju" in rec["houses"][9]["occupants"], True)
    c.eq("Ju at 330.0 not in Aquarius (x = 9)", "Ju" in rec["houses"][8]["occupants"], False)
    c.done()


# ---------------------------------------------------------------------------------------------------------------------
# DA §7.1 the dump section
# ---------------------------------------------------------------------------------------------------------------------


def _case(**extra):
    jd = 2451545.0
    c = {"id": "J2000-Ujjain", "jd_ut": jd, "lat": 23.1765, "lon": 75.7885, "alt": 0.0, "tz_offset_hours": 5.5,
         "delta_t": swe.deltat(jd)}
    c.update(extra)
    return c


def _externals():
    return {k: dump._resolve(k) for k in dump.EXTERNAL}


def _from_bodies(entry, nodes="seventhOnly"):
    b = entry["bodies"]
    lons = {g: b[g]["lon"] for g in NINE}
    return {r: bl.bhava_links_from(r, b["As"]["lon"], lons, nodes) for r in ("lagna", "moon")}


def test_dump_section():
    """DA §7.1 (DA §9 item 3, the oracle twin row): "bhava-links-ext" is landed and computed in its place; its section
    keys are ['lagna', 'moon'] (the oracle twin of test/integration/dump.test.ts's row), the record and house keys in
    the spec's order; the records are those of the case's own bodies; every value is an int, bool, str or null."""
    c = Checker("DA §7.1 bhava-links-ext")
    externals = _externals()
    c.eq("registered and landed", externals["bhava-links-ext"][0], bl.bhava_links_ext)
    c.eq("declared variants", externals["bhava-links-ext"][1], tuple(bl.VARIANTS["bhava-links-ext"]))
    c.eq("dump key order", "bhava-links-ext" in dump_registry.KEY_ORDER, True)
    out = dump.dump_case(_case(), externals, dump.core_variants())
    sec = out["bhava-links-ext"]
    c.eq("present, in KEY_ORDER", ("bhava-links-ext" in out, list(out)),
         (True, [k for k in dump_registry.KEY_ORDER if k in out]))
    c.eq("section keys (oracle twin row)", list(sec), ["lagna", "moon"])
    for name in ("lagna", "moon"):
        rec = sec[name]
        c.eq(name + " record keys", list(rec), RECORD_KEYS)
        c.eq(name + " house keys", [list(h) for h in rec["houses"]], [HOUSE_KEYS] * 12)
        c.eq(name + " matter keys", [list(h["matter_varga"]) for h in rec["houses"] if h["matter_varga"]],
             [MATTER_KEYS] * 2)
        c.eq(name + " lords entries: 7 values, six booleans and 6, 8, 12 or null",
             [e for h in rec["houses"] for e in h["lords"].values()
              if not (len(e) == 7 and all(isinstance(f, bool) for f in e[:6])
                      and (e[6] is None or (not isinstance(e[6], bool) and e[6] in (6, 8, 12))))], [])
    c.eq("records = the case's own bodies", sec, _from_bodies(out))
    c.eq("JSON round trip", json.loads(json.dumps(sec)), sec)
    c.done()


def _positions(case):
    """The oracle's positions of a dump case under its calc patch, ΔT fixed as dump.py fixes it."""
    swe.set_delta_t_userdef(case["delta_t"])
    try:
        with dump_settings.case_scope(case):
            _aya, b = astro.positions(case)
    finally:
        swe.set_delta_t_userdef(swe.DELTAT_AUTOMATIC)
        astro.init()
    return b


def test_dump_settings():
    """DA §7.1 / §7.2 variant leaves: drishti.nodes none and jupiterLike, and the RAMAN ayanāṃśa (DA §7.2's sweep
    patches) are implemented and change the section as their own rules say; a patch of a leaf the oracle does not
    implement (bavVariant: no bphsLiteralText table) nulls the section."""
    c = Checker("DA §7.1 bhava-links-ext under calc patches")
    externals = _externals()
    plain = _positions(_case())
    for nodes in ("none", "jupiterLike"):
        out = dump.dump_case(_case(dump_settings={"calc": {"jaimini": {"drishti": {"nodes": nodes}}}}), externals,
                             dump.core_variants())
        c.eq("drishti.nodes %s" % nodes, out["bhava-links-ext"], _from_bodies({"bodies": plain}, nodes))
    case = _case(dump_settings={"calc": {"core": {"ayanamsa": {"mode": "RAMAN"}}}})
    raman = dump.dump_case(case, externals, dump.core_variants())
    b = _positions(case)
    c.eq("RAMAN: the Raman positions", raman["bhava-links-ext"], _from_bodies({"bodies": b}))
    c.eq("RAMAN positions are not Lahiri's (the patch is read)", abs(b["As"]["lon"] - plain["As"]["lon"]) > 0.01, True)
    bav_patch = {"calc": {"strength": {"ashtakavarga": {"bavVariant": "bphsLiteralText"}}}}
    bav = dump.dump_case(_case(dump_settings=bav_patch), externals, dump.core_variants())
    c.eq("bavVariant not implemented -> null", bav["bhava-links-ext"], None)
    c.done()
