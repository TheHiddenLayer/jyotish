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
GRAHA_OF = {name: g for g, name in bl.ENGLISH.items()}  # DA §5's {G}: Jupiter -> Ju
# DA §1: the single Parāśarī lords (JM §1), transcribed here from the spec line, not from bhava_links.LORD
LORD_LINE = re.search(r"`LORD` = ([^(]+) \(JM §1\)", SPEC).group(1)
SPEC_LORD = [dict(p.split() for p in LORD_LINE.split(", "))[s] for s in SIGNS]

astro.init()


# ---------------------------------------------------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------------------------------------------------


def S(name):
    return SIGNS.index(name)


def _lords(spec, xs):
    """{g: "flag flag d6"} (the DA §8 notation) on the bhāva of sign xs -> {g: [6 flags..., dusthana,
    dusthana_source]} (DA §7.1 lords); the eighth value is the number of the string of DA §5's first step that
    applies, read from the spec (_source_number), None without a dusthana."""
    out = {}
    for g, text in spec.items():
        entry = [False] * 6 + [None]
        for tok in text.split():
            if tok.startswith("d"):
                entry[6] = int(tok[1:])
            else:
                entry[FLAG_INDEX[tok]] = True
        out[g] = entry + [_source_number(g, entry[6], xs, entry[FLAG_INDEX["occupies"]])]
    return out


def _row(x, sign, lord, lord_sign, lord_house, hfl, occ, full, partial, lords, mv=None):
    """A DA §8 row, every field but sav (the oracle's own SAV is checked by test_sav)."""
    return {"x": x, "sign": S(sign), "lord": lord, "lord_sign": S(lord_sign), "lord_house": lord_house,
            "house_from_lagna": hfl, "occupants": occ, "full_drishti": full, "partial_drishti": partial,
            "matter_varga": None if mv is None else {"varga": mv[0], "ref_sign": S(mv[1]), "x_sign": S(mv[2]),
                                                     "lord": mv[3], "lord_sign": S(mv[4]), "house": mv[5]},
            "lords": _lords(lords, S(sign))}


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
    """DA §1 LORD and CANON, DA §2.5's matter table, DA §5's two record sources and coLordVariant, byte for byte; the
    oracle's seven dusthana sources (string 7 in its two forms by `rules`, PD 15.1 with it and BPHS 34.2–7 without
    it, as DA §5's sentence names them; ruling C54) and its step-to-string map against DA §5's cell and its eight
    steps, whose conditions are the ones transcribed in STEP_CONDITIONS, in that order; the qualifier of each string
    (ruling C5) against DA §5's sentence, and the steps DA §5 names for each qualifier against the step list."""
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
    c.eq("dusthana sources 1-7 (DA §5's cell)", bl.DUSTHANA_SOURCE, REASONS["dusthana"][1])
    c.eq("the source each string and `rules` give (DA §5, ruling C54)",
         {(n, rules): bl.source_text(n, rules) for n in range(1, 8) for rules in (True, False)},
         {(n, rules): _cited(n, rules) for n in range(1, 8) for rules in (True, False)})
    form = re.search(r"Step 3's string 7 takes its form from the entry's `rules` \(ruling C54\): with it \(j = 1\), "
                     r"[^;]*?the source is ([^;]+); without it \(j = 5 or 9\), .*?the source is (.+?)\. ", _PARA5)
    c.eq("string 7's two forms open with the books DA §5's sentence names: with `rules` PD 15.1, without it BPHS "
         "34.2–7, each against PD 15.5 (ruling C54)",
         (OWN_LORD_FORM.startswith(form.group(1) + ": "), KONA_LORD_FORM.startswith(form.group(2) + ": "),
          form.groups()), (True, True, ("PD 15.1 against PD 15.5", "BPHS 34.2–7 against PD 15.5")))
    c.eq("eight source texts: strings 1-6 and string 7's two forms (DA §5)", len(STRING_OF), 8)
    c.eq("dusthana steps numbered 1-8, conditions as transcribed here, in this order (DA §5)",
         [(n, cond) for n, cond, _s in DUSTHANA_STEPS], list(enumerate(STEP_CONDITIONS, 1)))
    c.eq("dusthana step -> source string (DA §5)", bl.STEP_SOURCE, {n: s for n, _c, s in DUSTHANA_STEPS})
    c.eq("dusthana step -> source string, transcribed (DA §5's step list)",
         STEP_STRING, {1: 1, 2: 2, 3: 7, 4: 3, 5: 6, 6: 4, 7: 5, 8: 6})
    c.eq("every string is cited by some step (DA §5)", set(STEP_STRING.values()), set(range(1, 8)))
    c.eq("dusthana qualifier of strings 1-7 (DA §5, ruling C5)", bl.QUALIFIER, QUALIFIERS)
    c.eq("dusthana qualifiers: strings 1, 2 'excepted', 3-5 null, 6, 7 'disputed' (DA §5)", QUALIFIERS,
         {1: "excepted", 2: "excepted", 3: None, 4: None, 5: None, 6: "disputed", 7: "disputed"})
    c.eq("the steps DA §5 names per qualifier: 'excepted' 1, 2; 'disputed' 3, 5, 8; null 4, 6, 7", QUALIFIER_STEPS,
         {"excepted": {1, 2}, "disputed": {3, 5, 8}, None: {4, 6, 7}})
    c.eq("each qualifier's steps as DA §5 names them = the steps whose string has it", QUALIFIER_STEPS,
         {q: {n for n, s in STEP_STRING.items() if QUALIFIERS[s] == q} for q in set(QUALIFIERS.values())})
    c.eq("the qualifier's steps cover the eight steps once each (DA §5)",
         sorted(n for steps in QUALIFIER_STEPS.values() for n in steps), list(range(1, 9)))
    c.eq("a 'disputed' reason: step 3 with occupies, steps 5 and 8 without (DA §5's sentence)", DISPUTED_STEPS,
         (3, (5, 8)))
    c.done()


def _reason_table():
    """DA §5 reason templates: {kind: (text template, source for the seven, source for the nodes)}; the aspects row
    names the seven's source first and the nodes' second, and aspectsLx reads "as `aspects`". The dusthana row is
    (text template, {n: source}) for the cell's seven numbered strings, n = 1..7 (the nodes rule no sign, so never
    have that reason); string 7 reads "7. `<form>` with `rules`, `<form>` without it" (ruling C54), so its value is
    {True: the form with `rules`, False: the form without it}."""
    out = {}
    for r in _vec.md_table_after(SPEC, "Reason texts (ASCII but for"):
        kind, text = _backticked(r[0])[0], _backticked(r[1])[0]
        if r[2] == "as `aspects`":
            out[kind] = (text,) + out["aspects"][1:]
            continue
        if kind == "dusthana":
            m = re.fullmatch("one of seven, by the order below the table: "
                             + "; ".join(r"%d\. `([^`]*)`" % n for n in range(1, 7))
                             + r"; 7\. `([^`]*)` with `rules`, `([^`]*)` without it", r[2])
            strings = dict(enumerate(m.groups()[:6], 1))
            strings[7] = {True: m.group(7), False: m.group(8)}
            out[kind] = (text, strings)
            continue
        src = _backticked(r[2])
        out[kind] = (text, src[0], src[1] if kind == "aspects" else src[0])
    return out


REASONS = _reason_table()


def _cited(n, rules):
    """DA §5's string n as a dusthana reason cites it: string 7 in its form by the entry's `rules` (ruling C54), every
    other string whatever `rules` is."""
    string = REASONS["dusthana"][1][n]
    return string[rules] if n == 7 else string


# DA §5, §7.1: {source text: the number of its string}, string 7's two forms both 7
STRING_OF = {_cited(n, rules): n for n in range(1, 8) for rules in (True, False)}
# DA §5: string 7's form with `rules` (the bhāva's own lord, PD 15.1) and without it (the lord of its 5th or 9th, BPHS
# 34.2–7)
OWN_LORD_FORM, KONA_LORD_FORM = _cited(7, True), _cited(7, False)


def _kona_lord(g, xs):
    """g is the lord of the 1st, 5th or 9th sign from xs (the lord table read from the spec, not from bhava_links)."""
    return any(SPEC_LORD[(xs + j - 1) % 12] == g for j in (1, 5, 9))


# DA §5: each step's condition as the spec words it, with its predicate on (g, k, xs, occupies), transcribed here; the
# steps' order and the string each cites are read from the spec (DUSTHANA_STEPS), and test_tables_and_strings_from_the
# _spec checks that the spec's conditions are these, in this order
_KONA = "`LORD[(Xs + j − 1) mod 12] = g` for some j ∈ {1, 5, 9}"
STEP_CONDITIONS = {
    "k = 8 and g is the Sun or the Moon": lambda g, k, xs, occupies: k == 8 and g in ("Su", "Mo"),
    "k = 8 and " + _KONA: lambda g, k, xs, occupies: k == 8 and _kona_lord(g, xs),
    "k ∈ {6, 12}, `occupies` and " + _KONA: lambda g, k, xs, occupies: k in (6, 12) and occupies and _kona_lord(g, xs),
    "`occupies`": lambda g, k, xs, occupies: occupies,
    "k = 6 and " + _KONA: lambda g, k, xs, occupies: k == 6 and _kona_lord(g, xs),
    "k = 6": lambda g, k, xs, occupies: k == 6,
    "k = 8": lambda g, k, xs, occupies: k == 8,
    "k = 12": lambda g, k, xs, occupies: k == 12,
}


def _dusthana_steps():
    """DA §5's step list [(step, condition, string number)], from the numbered lines 'N. condition: M, …' that follow
    'The source is the first step that applies, in this order'."""
    lines = SPEC[SPEC.index("The source is the first step that applies, in this order"):].splitlines()
    start = next(i for i, ln in enumerate(lines) if ln.startswith("1. "))
    steps = []
    for ln in lines[start:]:
        m = re.match(r"(\d)\. (.+?): (\d), ", ln)
        if m is None:
            break
        steps.append((int(m.group(1)), m.group(2), int(m.group(3))))
    return steps


DUSTHANA_STEPS = _dusthana_steps()
STEP_STRING = {n: string for n, _cond, string in DUSTHANA_STEPS}
# DA §5 (ruling C5): the paragraph on the dusthana reason's qualifier, its lines joined (its sentences wrap)
QUALIFIER_PARA = " ".join(SPEC[SPEC.index("The `dusthana` reason has a fourth field, `qualifier`"):]
                          .split("\n\n")[0].split())


def _spec_qualifier(value):
    """A backticked DA §5 qualifier: `null` is None, `'excepted'` and `'disputed'` their bare strings."""
    return None if value == "null" else value.strip("'")


def _qualifiers():
    """DA §5: {string number: qualifier} from '… set by its string: 1 `'excepted'`, …, 7 `'disputed'`.'"""
    pairs = re.search(r"set by its string: (.*?)\. No other kind has the field\.", QUALIFIER_PARA).group(1)
    return {int(n): _spec_qualifier(v) for n, v in re.findall(r"(\d) `([^`]*)`", pairs)}


def _qualifier_steps():
    """DA §5: {qualifier: the steps the paragraph names for it} ('excepted' steps 1 and 2, 'disputed' steps 3, 5 and
    8, null steps 4, 6 and 7)."""
    out = {}
    for value in ("'excepted'", "'disputed'", "null"):
        m = re.search(r"`%s` marks [^`]*?steps (\d+(?:(?:, | and )\d+)*)" % value, QUALIFIER_PARA)
        out[_spec_qualifier(value)] = {int(s) for s in re.findall(r"\d+", m.group(1))}
    return out


def _disputed_steps():
    """DA §5: (the step of a 'disputed' reason whose entry holds occupies, the steps of one whose entry does not), from
    'A `'disputed'` reason is step 3's exactly when the entry's `occupies` holds, and lordship alone (step 5 or 8)
    exactly when it does not.'"""
    m = re.search(r"A `'disputed'` reason is step (\d)'s exactly when the entry's `occupies` holds, and lordship alone "
                  r"\(step (\d) or (\d)\) exactly when it does not\.", QUALIFIER_PARA)
    return int(m.group(1)), (int(m.group(2)), int(m.group(3)))


QUALIFIERS = _qualifiers()
QUALIFIER_STEPS = _qualifier_steps()
DISPUTED_STEPS = _disputed_steps()


def _dusthana_step(g, k, xs, occupies):
    """DA §5: the first step whose condition holds for graha g ruling the k-th from the bhāva of sign xs."""
    return next(n for n, cond, _s in DUSTHANA_STEPS if STEP_CONDITIONS[cond](g, k, xs, occupies))


def _source_number(g, k, xs, occupies):
    """DA §5, §7.1: the number of the string the dusthana reason cites (that of the first step that applies), None
    when g rules none of the 6th, 8th and 12th from the bhāva (k None)."""
    return None if k is None else STEP_STRING[_dusthana_step(g, k, xs, occupies)]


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
        tmpl = REASONS[kind][0]
        k = {6: "6th", 8: "8th", 12: "12th"}.get(entry[6])
        text = tmpl.replace("{G}", G).replace("{L}", L).replace("{x}", str(x)).replace("{R}", R).replace("{k}", str(k))
        if kind == "dusthana":  # DA §5: the string of the first step that applies (string 7 in its form by `rules`),
            # and that string's qualifier
            step = _dusthana_step(g, entry[6], row["sign"], entry[FLAG_INDEX["occupies"]])
            string = STEP_STRING[step]
            out.append({"kind": kind, "text": text, "source": _cited(string, entry[FLAG_INDEX["rules"]]),
                        "qualifier": QUALIFIERS[string]})
            continue
        src_a, src_b = REASONS[kind][1:]
        src = src_b.replace("<value>", nodes) if g in ("Ra", "Ke") else src_a
        out.append({"kind": kind, "text": text, "source": src})
    return out


def _dusthana_args(rec, x, g):
    """(k, xs, occupies) of graha g's dusthana entry on bhāva x of a Record."""
    row = rec["houses"][x - 1]
    entry = row["lords"][g]
    return entry[6], row["sign"], entry[FLAG_INDEX["occupies"]]


def test_reasons_from_the_spec():
    """DA §9 item 1: the reason texts and sources of DA1-D-01 x = 10 equal DA §5's strings byte for byte (the printed
    example, and the templates for every entry); DA §5's examples of DA1-D-01's x = 10, 7, 2, 5 and 1 and DA1-D-03's
    x = 11 and 9, each graha's dusthana reason at its step with that step's string, all eight steps among them, string
    7 in its form without `rules` for DA1-D-01's x = 10 Jupiter and with it for DA1-D-03's x = 11 Venus (ruling C54),
    and DA1-D-03's x = 11 the 'moon' table's x = 3; every graha and bhāva of the four published charts, the three DA
    §8.2 states and 50 seeded charts, both references, and the nodes' source under each drishti.nodes value. The
    dusthana reason's qualifier (ruling C5): DA §5's printed qualifiers of its examples; on every chart, a fourth key of
    the dusthana reason only, after source, and every kind occurs. On the 50 seeded charts, both references: the
    dusthana source is the string of DA §5's first step that applies (the oracle's dusthana_step that step); PD 15.5 is
    cited exactly when the graha occupies the bhāva, no 8th lord's exception applies and it rules no koṇa from the
    bhāva; string 7 exactly when a 6th or 12th lord that also rules the 1st, 5th or 9th from the bhāva occupies it, in
    its form with `rules` (PD 15.1 against PD 15.5) exactly when the graha is the bhāva's own lord (the entry's `rules`;
    Venus in Ta, Mars in Sc, Saturn in Aq, each occurring) and in its form without (BPHS 34.2–7 against PD 15.5)
    exactly when it is not (ruling C54); all eight steps and all seven strings, string 7 in both forms, occur, an 8th
    lord's exception with `occupies` (citing the exception), the own lord's 8th-lord exception with `occupies` (Ar, Li,
    step 2), step 3 as the bhāva's own lord and as the lord of its 5th or 9th (each as a 6th and as a 12th lord), and
    step 4 with a 6th, an 8th and a 12th lord; the qualifier is its string's, 'excepted' exactly at steps 1 and 2,
    'disputed' exactly at steps 3, 5 and 8, a 'disputed' reason's entry holds occupies exactly at step 3 (lordship
    alone, steps 5 and 8, exactly without), and all three values occur; each lords entry's eighth value is the cited
    string's number (DA §7.1), 7 for both of string 7's forms."""
    c = Checker("DA §2.4 §5 reasons")
    lagna, lons = _state_chart("reference")
    rec = bl.bhava_links_from("lagna", lagna, lons)
    polar = _state_chart("polar")
    rec03 = {ref: bl.bhava_links_from(ref, *polar) for ref in ("lagna", "moon")}
    ex = re.search(r"Example \(DA1-D-01, x = 10, Aries, Jupiter\): (.*?)\n\n", SPEC, re.S).group(1)
    printed = [" ".join(t.split()) for t in _backticked(ex)]
    c.eq("DA §5 example: Jupiter's three texts and source, Mars's and Mercury's texts and sources, six more texts on "
         "DA1-D-01, Venus's text, `'moon'`, Saturn's text and source on DA1-D-03", (len(printed), printed[15]),
         (18, "'moon'"))
    ju = bl.reasons(rec, 10, "Ju")
    c.eq("DA1-D-01 x = 10 Jupiter (DA §5 example)", [r["text"] for r in ju], printed[:3])
    c.eq("DA1-D-01 x = 10 Jupiter's last reason is its dusthana reason (DA §2.4)", ju[-1]["kind"], "dusthana")
    for i, n in ((3, 7), (5, 2), (7, 4), (17, 3)):
        c.eq("DA §5 example: printed source %d opens the cell's string %d (printed up to '…'); string 7 in its form "
             "without `rules` (Jupiter, a lord of the 5th or 9th from Aries), the others the same under both" % (i, n),
             [rules for rules in (True, False) if _cited(n, rules).startswith(printed[i].rstrip(" …"))],
             [False] if n == 7 else [True, False])

    def dusthana(r, x, g):
        return [(i["text"], i["source"], i["qualifier"]) for i in bl.reasons(r, x, g) if i["kind"] == "dusthana"]

    # DA §5's examples: (chart, record, x, graha, the entry's rules as the example states it, printed text, step, the
    # string the step cites, its qualifier); string 7's form follows rules (ruling C54): Jupiter on x = 10 does not
    # rule Aries, Venus on DA1-D-03's x = 11 is Taurus's own lord
    examples = (("DA1-D-01", rec, 10, "Ju", False, printed[2], 3, 7, "disputed"),
                ("DA1-D-01", rec, 10, "Ma", True, printed[4], 2, 2, "excepted"),
                ("DA1-D-01", rec, 10, "Me", False, printed[6], 6, 4, None),
                ("DA1-D-01", rec, 7, "Su", False, printed[8], 1, 1, "excepted"),
                ("DA1-D-01", rec, 7, "Ju", False, printed[9], 8, 6, "disputed"),
                ("DA1-D-01", rec, 2, "Ju", False, printed[10], 2, 2, "excepted"),
                ("DA1-D-01", rec, 5, "Ma", True, printed[11], 5, 6, "disputed"),
                ("DA1-D-01", rec, 1, "Sa", False, printed[12], 7, 5, None),
                ("DA1-D-01", rec, 1, "Ju", False, printed[13], 5, 6, "disputed"),
                ("DA1-D-03", rec03["lagna"], 11, "Ve", True, printed[14], 3, 7, "disputed"),
                ("DA1-D-03", rec03["lagna"], 9, "Sa", False, printed[16], 4, 3, None))
    for vid, r, x, g, rules, text, step, string, qualifier in examples:
        label = "%s x = %d %s dusthana, step %d (DA §5 example)" % (vid, x, g, step)
        args = _dusthana_args(r, x, g)
        c.eq(label + ": the step that applies", (_dusthana_step(g, *args), bl.dusthana_step(g, *args)), (step, step))
        c.eq(label + ": the string it cites", STEP_STRING[step], string)
        c.eq(label + ": the string's qualifier", QUALIFIERS[string], qualifier)
        c.eq(label + ": the entry's rules", r["houses"][x - 1]["lords"][g][FLAG_INDEX["rules"]], rules)
        c.eq(label, dusthana(r, x, g), [(text, _cited(string, rules), qualifier)])
        c.eq(label + ": the entry's eighth value (DA §7.1)", r["houses"][x - 1]["lords"][g][7], string)
    c.eq("DA §5's examples cover all eight steps", {e[6] for e in examples}, set(range(1, 9)))
    c.eq("DA §5's example sources of string 7 (ruling C54): DA1-D-01 x = 10 Jupiter the form without `rules` (BPHS "
         "34.2–7 against PD 15.5), DA1-D-03 x = 11 Venus the form with it (PD 15.1 against PD 15.5)",
         [dusthana(e[1], e[2], e[3])[0][1] for e in examples if e[7] == 7],
         [KONA_LORD_FORM, OWN_LORD_FORM])
    c.eq("DA §5: under 'moon' DA1-D-03's x = 11 is x = 3, Venus's reason the same but for x, string 7 with `rules`",
         dusthana(rec03["moon"], 3, "Ve"),
         [(printed[14].replace("house 11", "house 3"), OWN_LORD_FORM, "disputed")])
    # DA §5: 'In the examples above: on x = 10 Jupiter disputed, …; on DA1-D-03's x = 9 Saturn null.'
    printed_qualifiers = []
    for part in re.search(r"In the examples above: (.*)\.$", QUALIFIER_PARA).group(1).split("; "):
        vid, x, items = re.fullmatch(r"on (?:(DA1-D-0\d)'s )?x = (\d+) (.*)", part).groups()
        for item in items.split(", "):
            name, value = re.fullmatch(r"(?:the )?(\S+) (null|excepted|disputed)", item).groups()
            printed_qualifiers.append((vid or "DA1-D-01", int(x), GRAHA_OF[name], None if value == "null" else value))
    c.eq("DA §5's printed qualifiers of its examples", printed_qualifiers,
         [(e[0], e[2], e[3], e[8]) for e in examples])
    c.eq("DA1-D-01 x = 10 every reason", {g: bl.reasons(rec, 10, g) for g in NINE},
         {g: _expected_reasons(rec, 10, g, "seventhOnly") for g in NINE})
    charts = [(vid, False) + _vector(vid) for vid in ("E10b-P-R20", "E10b-P-SAN", "E10b-P-R10", "E10b-P-R11")]
    charts += [(vid, False) + _state_chart(state)
               for vid, state in (("DA1-D-01", "reference"), ("DA1-D-02", "secondChart"), ("DA1-D-03", "polar"))]
    rng = random.Random(51211)
    charts += [("seeded %d" % i, True) + _random_chart(rng) for i in range(50)]
    sources = REASONS["dusthana"][1]
    seen = {"steps": set(), "strings": set(), "pd155": {}, "string 7": {}, "string 7's form": set(),
            "exception with occupies": set(), "own lord's 8th-lord exception with occupies": set(), "step 3": set(),
            "step 4": set(), "keys": set(), "qualifier by step": {}, "qualifier is its string's": set(),
            "disputed": set(), "eighth value": set()}
    for vid, seeded, la, lo in charts:
        for ref in ("lagna", "moon"):
            for nodes in ("seventhOnly", "jupiterLike", "none"):
                r = bl.bhava_links_from(ref, la, lo, nodes)
                for x in range(1, 13):
                    for g in NINE:
                        label = "%s %s %s x %d %s" % (vid, ref, nodes, x, g)
                        got = bl.reasons(r, x, g, nodes)
                        c.eq(label, got, _expected_reasons(r, x, g, nodes))
                        seen["keys"].update((item["kind"], tuple(item)) for item in got)
                        if not seeded:
                            continue
                        for item in got:
                            if item["kind"] != "dusthana":
                                continue
                            k, xs, occupies = _dusthana_args(r, x, g)
                            step = _dusthana_step(g, k, xs, occupies)
                            c.eq(label + " dusthana step", bl.dusthana_step(g, k, xs, occupies), step)
                            exception = _dusthana_step(g, k, xs, False) in (1, 2)
                            kona = _kona_lord(g, xs)
                            seen["steps"].add(step)
                            seen["strings"].add(item["source"])
                            seen["pd155"].setdefault((occupies, exception, kona), set()).add(
                                item["source"] == sources[3])
                            seen["string 7"].setdefault(k in (6, 12) and occupies and kona, set()).add(
                                STRING_OF[item["source"]] == 7)
                            if STRING_OF[item["source"]] == 7:  # its form: the source, the entry's rules
                                seen["string 7's form"].add((SIGNS[xs], g, item["source"] == OWN_LORD_FORM,
                                                             r["houses"][x - 1]["lords"][g][FLAG_INDEX["rules"]]))
                            if occupies and exception:
                                seen["exception with occupies"].add(item["source"] in (sources[1], sources[2]))
                            if occupies and k == 8 and SPEC_LORD[xs] == g:
                                seen["own lord's 8th-lord exception with occupies"].add((SIGNS[xs], step))
                            if step == 3:
                                seen["step 3"].add(("own lord" if SPEC_LORD[xs] == g else "5th or 9th", k))
                            if step == 4:
                                seen["step 4"].add(k)
                            seen["qualifier by step"].setdefault(step, set()).add(item["qualifier"])
                            seen["qualifier is its string's"].add(
                                item["qualifier"] == QUALIFIERS[STRING_OF[item["source"]]])
                            if item["qualifier"] == "disputed":
                                seen["disputed"].add((occupies, step))
                            seen["eighth value"].add(r["houses"][x - 1]["lords"][g][7] == STRING_OF[item["source"]])
    c.eq("all eight steps occur (DA §9 item 1)", seen["steps"], set(range(1, 9)))
    c.eq("all seven strings occur, string 7 in both forms (DA §9 item 1)", seen["strings"], set(STRING_OF))
    c.eq("PD 15.5 cited exactly when occupies holds, no exception applies and the graha rules no koṇa; every "
         "(occupies, exception, koṇa) that can occur occurs (DA §9 item 1)", seen["pd155"],
         {(o, e, k): {(o, e, k) == (True, False, False)} for o in (False, True)
          for e, k in ((False, False), (False, True), (True, False), (True, True))})
    c.eq("string 7 exactly when a 6th or 12th lord that rules a koṇa occupies the bhāva (DA §9 item 1)",
         seen["string 7"], {True: {True}, False: {False}})
    c.eq("string 7's form follows `rules`: the form with it (PD 15.1 against PD 15.5) exactly for the bhāva's own "
         "lord, the form without it (BPHS 34.2–7 against PD 15.5) exactly for a lord of its 5th or 9th (DA §5, §9 item "
         "1, ruling C54)", seen["string 7's form"],
         {(xs, g, SPEC_LORD[S(xs)] == g, SPEC_LORD[S(xs)] == g) for xs, g, _own, _rules in seen["string 7's form"]})
    c.eq("string 7 with `rules` on the 50 charts: Venus in Ta, Mars in Sc, Saturn in Aq, and no other (DA §5)",
         {(xs, g) for xs, g, own, _rules in seen["string 7's form"] if own}, {("Ta", "Ve"), ("Sc", "Ma"), ("Aq", "Sa")})
    c.eq("string 7 without `rules` on the 50 charts: step 3's seven lords of the 5th or 9th (DA §5)",
         {(xs, g) for xs, g, own, _rules in seen["string 7's form"] if not own},
         {(xs, g) for xs, (g, _k) in STEP3_BY_SIGN.items() if SPEC_LORD[S(xs)] != g})
    c.eq("an 8th lord's exception with occupies cites the exception (DA §9 item 1)", seen["exception with occupies"],
         {True})
    c.eq("the own lord's 8th-lord exception with occupies: Ar and Li, step 2 (DA §5, §9 item 1)",
         seen["own lord's 8th-lord exception with occupies"], {("Ar", 2), ("Li", 2)})
    c.eq("step 3 as the bhāva's own lord and as the lord of its 5th or 9th, each as a 6th and a 12th lord (DA §9 "
         "item 1)", seen["step 3"], {("own lord", 6), ("own lord", 12), ("5th or 9th", 6), ("5th or 9th", 12)})
    c.eq("step 4 with a 6th, an 8th and a 12th lord (DA §9 item 1)", seen["step 4"], {6, 8, 12})
    c.eq("every kind occurs; the dusthana reason alone has qualifier, its fourth key (DA §2.4, §5)", seen["keys"],
         {(kind, ("kind", "text", "source") + (("qualifier",) if kind == "dusthana" else ())) for kind in REASONS})
    c.eq("each dusthana reason's qualifier is its string's (DA §5)", seen["qualifier is its string's"], {True})
    c.eq("'excepted' exactly at steps 1 and 2, 'disputed' at 3, 5 and 8, null at 4, 6 and 7 (DA §5, ruling C5)",
         seen["qualifier by step"], {n: {q} for q, steps in QUALIFIER_STEPS.items() for n in steps})
    c.eq("a 'disputed' reason's entry holds occupies exactly at step 3, and lordship alone (5, 8) exactly without "
         "(DA §5)", seen["disputed"],
         {(True, DISPUTED_STEPS[0])} | {(False, n) for n in DISPUTED_STEPS[1]})
    c.eq("all three qualifiers occur (DA §9 item 1)", set().union(*seen["qualifier by step"].values()),
         {"excepted", "disputed", None})
    c.eq("each lords entry's eighth value is the number of the string its dusthana reason cites (DA §7.1)",
         seen["eighth value"], {True})
    words = re.compile(r"\b(harmed|strong|weak|good|bad|benefic|malefic)\b|\d+\.\d+|°")
    c.eq("no verdict word, degree or strength in any text (DA §5)",
         [r["text"] for x in range(1, 13) for g in NINE for r in bl.reasons(rec, x, g) if words.search(r["text"])], [])
    names = re.search(r"`POINT_NAMES\[·\]\.english`, `(\w+)` … `(\w+)`, of\s+which `(\w+)` carries `ā` U\+0101",
                      SPEC)
    c.eq("names: Sun … Ketu, Rāhu with ā (DA §5)", (bl.ENGLISH["Su"], bl.ENGLISH["Ke"], bl.ENGLISH["Ra"]),
         names.groups())
    c.eq("names ASCII but for Rāhu's ā (DA §5)",
         {g: n.replace("ā", "a").isascii() and (g == "Ra") == ("ā" in n) for g, n in bl.ENGLISH.items()},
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
    ("DA1-D-03", "polar", "lagna", _row(
        11, "Ta", "Ve", "Ta", 11, 11, ["Me", "Ve"], ["Ju", "Sa"], ["Mo", "Ma"],
        {"Ma": "d12", "Me": "occupies conjunctLx", "Ju": "aspects aspectsLx d8", "Ve": "rules occupies d6",
         "Sa": "aspects aspectsLx"})),
    ("DA1-D-03", "polar", "lagna", _row(
        9, "Pi", "Ju", "Sc", 5, 9, ["Sa", "Mo"], ["Ma", "Ju"], ["Su"],
        {"Su": "d6", "Mo": "occupies", "Ma": "aspects aspectsLx", "Me": "aspectsLx", "Ju": "rules aspects",
         "Ve": "aspectsLx d8", "Sa": "occupies d12"})),
    # DA §8.2: under 'moon' (R = Pi) x = 3 is 'lagna' x = 11 and x = 1 is 'lagna' x = 9, but for lordHouse
    ("DA1-D-03", "polar", "moon", _row(
        3, "Ta", "Ve", "Ta", 3, 11, ["Me", "Ve"], ["Ju", "Sa"], ["Mo", "Ma"],
        {"Ma": "d12", "Me": "occupies conjunctLx", "Ju": "aspects aspectsLx d8", "Ve": "rules occupies d6",
         "Sa": "aspects aspectsLx"})),
    ("DA1-D-03", "polar", "moon", _row(
        1, "Pi", "Ju", "Sc", 9, 9, ["Sa", "Mo"], ["Ma", "Ju"], ["Su"],
        {"Su": "d6", "Mo": "occupies", "Ma": "aspects aspectsLx", "Me": "aspectsLx", "Ju": "rules aspects",
         "Ve": "aspectsLx d8", "Sa": "occupies d12"})),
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
    truncated degrees the spec prints, and the JD and three-decimal degrees DA1-D-03's x = 11 prints; DA1-D-01's D9 and
    D10 reference signs; its 'moon' rows equal the 'lagna' rows but for reference and source; DA1-D-03 (polar) is
    computed for both references, its 'moon' x = 3 and x = 1 the 'lagna' x = 11 and x = 9 but for x, lordHouse and
    the reasons' {R}."""
    c = Checker("DA §8.2 instrument states")
    for vid, state in (("DA1-D-01", "reference"), ("DA1-D-02", "secondChart"), ("DA1-D-03", "polar")):
        lagna, lons = _state_chart(state)
        pts = {"Lagna": lagna, **lons}
        for name, (sign, deg) in _printed_degrees(vid).items():
            c.eq("%s %s sign" % (vid, name), bl.sign_of(pts[name]), sign)
            if deg is not None:
                c.eq("%s %s degree (truncated)" % (vid, name), _truncated(pts[name]), deg)
    jd, printed = re.search(r"\*\*DA1-D-03\*\*.*?JD (\d+\.\d+), truncated: ([^)]*)\)", SPEC, re.S).groups()
    c.eq("DA1-D-03 JD UT to the four decimals DA §8.2 prints", round(_jd_of(STATES["polar"]), 4), float(jd))
    _lagna, lons = _state_chart("polar")
    for name, deg in re.findall(r"(\w\w) (\d+\.\d{3})°", printed):
        c.eq("DA1-D-03 %s degree (truncated to 0.001)" % name, math.floor(lons[name] * 1000) / 1000, float(deg))
    for vid, state, ref, exp in STATE_ROWS:
        lagna, lons = _state_chart(state)
        rec = bl.bhava_links(True, ref, lagna, lons)
        _check_row(c, "%s %s x %d" % (vid, ref, exp["x"]), rec, exp)
    lagna, lons = _state_chart("reference")
    rec = bl.bhava_links_from("lagna", lagna, lons)
    for _state, x, sign, g, flags in STATE_ENTRIES:
        c.eq("DA1-D-01 x %d sign" % x, rec["houses"][x - 1]["sign"], S(sign))
        c.eq("DA1-D-01 x %d %s entry" % (x, g), rec["houses"][x - 1]["lords"][g], _lords({g: flags}, S(sign))[g])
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
    by_ref = {r: bl.bhava_links(True, r, lagna, lons)["houses"] for r in ("lagna", "moon")}
    for xm, xl in ((3, 11), (1, 9)):
        m, la = dict(by_ref["moon"][xm - 1]), dict(by_ref["lagna"][xl - 1])
        c.eq("DA1-D-03 'moon' x = %d is 'lagna' x = %d but for x and lordHouse (DA §8.2)" % (xm, xl),
             {k: v for k, v in m.items() if k not in ("x", "lord_house")},
             {k: v for k, v in la.items() if k not in ("x", "lord_house")})
    c.done()


# DA §8.1, §8.2: the dusthana reasons the vectors state, transcribed: (vector, chart, reference, x, graha, step,
# string, form, qualifier); a chart is an E10b vector id or a fixture state; form is string 7's as the vector states it
# (True "string 7 with `rules`", PD 15.1 against PD 15.5; False "string 7 without `rules`", BPHS 34.2–7 against PD
# 15.5; ruling C54), None for the other strings, which have one form
DUSTHANA_VECTORS = [
    ("DA1-P-SAN", "E10b-P-SAN", "lagna", 12, "Ve", 3, 7, False, "disputed"),
    ("DA1-P-SAN", "E10b-P-SAN", "lagna", 12, "Ma", 4, 3, None, None),
    ("DA1-P-R10", "E10b-P-R10", "lagna", 9, "Ma", 3, 7, True, "disputed"),
    ("DA1-P-R11", "E10b-P-R11", "moon", 7, "Ju", 3, 7, False, "disputed"),
    ("DA1-D-01", "reference", "lagna", 10, "Ju", 3, 7, False, "disputed"),
    ("DA1-D-01", "reference", "lagna", 10, "Ma", 2, 2, None, "excepted"),
    ("DA1-D-01", "reference", "lagna", 10, "Me", 6, 4, None, None),
    ("DA1-D-03", "polar", "lagna", 11, "Ve", 3, 7, True, "disputed"),
    ("DA1-D-03", "polar", "lagna", 11, "Ma", 8, 6, None, "disputed"),
    ("DA1-D-03", "polar", "lagna", 11, "Ju", 7, 5, None, None),
    ("DA1-D-03", "polar", "lagna", 9, "Sa", 4, 3, None, None),
    ("DA1-D-03", "polar", "lagna", 9, "Ve", 7, 5, None, None),
    ("DA1-D-03", "polar", "lagna", 9, "Su", 6, 4, None, None),
    ("DA1-D-03", "polar", "moon", 3, "Ve", 3, 7, True, "disputed"),
    ("DA1-D-03", "polar", "moon", 3, "Ma", 8, 6, None, "disputed"),
    ("DA1-D-03", "polar", "moon", 3, "Ju", 7, 5, None, None),
    ("DA1-D-03", "polar", "moon", 1, "Sa", 4, 3, None, None),
    ("DA1-D-03", "polar", "moon", 1, "Ve", 7, 5, None, None),
    ("DA1-D-03", "polar", "moon", 1, "Su", 6, 4, None, None),
]


def test_dusthana_vectors():
    """DA §8.1, §8.2, §9 item 1: the dusthana reasons the vectors state, on the published positions (E10b) and the
    oracle's own charts of the states: the step-3 reasons ('disputed') of DA1-P-R10's x = 9 Mars and DA1-D-03's x = 11
    Venus ('moon' x = 3), each the bhāva's own lord (string 7 with `rules`, PD 15.1 against PD 15.5), and of DA1-P-R11's
    x = 7 Jupiter ('moon'), DA1-P-SAN's x = 12 Venus and DA1-D-01's x = 10 Jupiter, each a lord of the bhāva's 5th or
    9th (string 7 without `rules`, BPHS 34.2–7 against PD 15.5; ruling C54), with the steps of the other lords of those
    rows (DA1-P-SAN x = 12 Mars and DA1-D-03 x = 9 Saturn, step 4, PD 15.5); each is the step DA §5's list gives (spec)
    and dusthana_step gives (oracle), its string, string 7's form (the entry's rules) and qualifier the reason's, and
    the entry's eighth value that string's number (DA §7.1), 7 for both forms."""
    c = Checker("DA §8 dusthana reasons")
    for vid, chart, ref, x, g, step, string, form, qualifier in DUSTHANA_VECTORS:
        label = "%s %s x = %d %s" % (vid, ref, x, g)
        rec = bl.bhava_links_from(ref, *(_vector(chart) if chart in E10B else _state_chart(chart)))
        args = _dusthana_args(rec, x, g)
        entry = rec["houses"][x - 1]["lords"][g]
        c.eq(label + ": step (spec, oracle)", (_dusthana_step(g, *args), bl.dusthana_step(g, *args)), (step, step))
        c.eq(label + ": the step's string", STEP_STRING[step], string)
        if string == 7:
            c.eq(label + ": string 7's form is the entry's rules (ruling C54)", entry[FLAG_INDEX["rules"]], form)
        c.eq(label + ": the reason's source and qualifier",
             [(r["source"], r["qualifier"]) for r in bl.reasons(rec, x, g) if r["kind"] == "dusthana"],
             [(_cited(string, form), qualifier)])
        c.eq(label + ": the entry's eighth value (DA §7.1)", entry[7], string)
    c.eq("the vectors hold string 7 in both forms (DA §8.1, §8.2)",
         {form for *_v, string, form, _q in DUSTHANA_VECTORS if string == 7}, {True, False})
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
    from the spec), and the eighth value of each entry (DA §7.1) the number of the string of DA §5's first step that
    applies, None exactly without a dusthana; `lords` holds exactly the grahas with a link, keys in CANON order;
    conjunctLx and aspectsLx never for L itself; Rāhu and Ketu never rule; the 'lagna' row x has houseFromLagna x;
    occupants by longitude."""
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
                        exp[g] = f + ([ks[0], _source_number(g, ks[0], xs, f[1])] if ks else [None, None])
                c.eq("chart %d %s x %d lords" % (i, ref, x), row["lords"], exp)
                c.eq("chart %d %s x %d lords in CANON order" % (i, ref, x), list(row["lords"]),
                     [g for g in NINE if g in row["lords"]])
                c.eq("chart %d %s x %d L itself" % (i, ref, x), row["lords"][L][4:6], [False, False])
                c.eq("chart %d %s x %d occupants by longitude" % (i, ref, x), row["occupants"],
                     sorted((g for g in NINE if sg[g] == xs), key=lambda g: lons[g]))
                if ref == "lagna":
                    c.eq("chart %d x %d houseFromLagna" % (i, x), row["house_from_lagna"], x)
                c.eq("chart %d %s x %d nodes rule nothing" % (i, ref, x),
                     [row["lords"].get(g, [False] * 8)[0] for g in ("Ra", "Ke")] +
                     [row["lords"].get(g, [None] * 8)[k] for g in ("Ra", "Ke") for k in (6, 7)],
                     [False, False, None, None, None, None])
                c.eq("chart %d %s x %d eighth value None exactly without a dusthana (DA §7.1)" % (i, ref, x),
                     [(e[6] is None) == (e[7] is None) for e in row["lords"].values()], [True] * len(row["lords"]))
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


# DA §5, transcribed: the house from Xs of the other sign of the 8th lord from Xs (the Sun or the Moon where the 8th
# lord is a luminary); the 6th lord that also rules a koṇa from Xs, with that koṇa (step 5); and the 6th or 12th lord
# from Xs that also rules the 1st, 5th or 9th from Xs, with k (step 3 when it occupies the bhāva)
EIGHTH_LORD_OTHER = {"Ar": 1, "Ge": 9, "Le": 5, "Li": 1, "Aq": 5, "Ta": 11, "Cn": 7, "Vi": 3, "Sc": 11, "Pi": 3,
                     "Sg": "Mo", "Cp": "Su"}
SIXTH_LORD_KONA = {"Ta": ("Ve", 1), "Cn": ("Ju", 9), "Vi": ("Sa", 5), "Sc": ("Ma", 1), "Cp": ("Me", 9)}
STEP3_BY_SIGN = {"Ar": ("Ju", 12), "Ta": ("Ve", 6), "Ge": ("Ve", 12), "Cn": ("Ju", 6), "Vi": ("Sa", 6),
                 "Li": ("Me", 12), "Sc": ("Ma", 6), "Sg": ("Ma", 12), "Cp": ("Me", 6), "Aq": ("Sa", 12)}
_PARA5 = " ".join(SPEC[SPEC.index("The two exceptions never meet"):].split("\n\n")[0].split())


def _step3_sentence():
    """DA §5's sentence 'Step 3 (DISPUTED, §10 Q3) holds for ten signs Xs, for one graha each, …: the bhāva's own
    lord, Venus (Ta, and Li the 6th) for Ta, …; the lord of its 5th or 9th, Jupiter (Pi the 12th, Sg the 9th) for Ar,
    … . For Le and Pi neither lord rules a koṇa from Xs.' -> (the count in words, {Xs: (graha, k, koṇa)}, the signs it
    excludes, the items whose printed ordinals are not the houses of their signs from Xs; the own lord's sign is Xs,
    the 1st)."""
    m = re.search(r"Step 3 \(DISPUTED, §10 Q3\) holds for (\w+) signs Xs, for one graha each, [^:]*: (.*?)\. "
                  r"For (\w\w) and (\w\w) neither lord rules a koṇa from Xs\.", _PARA5)
    items, misprinted = {}, []
    for name, s1, o1, s2, o2, xs in re.findall(r"(\w+) \((\w\w)(?: the (\d+)th)?, (?:and )?(\w\w) the (\d+)th\) for "
                                               r"(\w\w)", m.group(2)):
        pairs = [(s1, int(o1) if o1 else 1), (s2, int(o2))]
        if any(bl.house_from(S(s), S(xs)) != o for s, o in pairs):
            misprinted.append((xs, name, pairs))
        items[xs] = (GRAHA_OF[name], next(o for _s, o in pairs if o in (6, 12)),
                     next(o for _s, o in pairs if o in (1, 5, 9)))
    return m.group(1), items, {m.group(3), m.group(4)}, misprinted


def _step5_sentence():
    """DA §5's sentence 'Step 5 holds for five signs Xs, the 6th lord and the koṇa it also rules being Venus and the
    1st for Ta, …, Mercury and the 9th for Cp; in the bhāva …' -> (the count in words, {Xs: (graha, koṇa)})."""
    m = re.search(r"Step 5 holds for (\w+) signs Xs, the 6th lord and the koṇa it also rules being (.*?); in the "
                  r"bhāva", _PARA5)
    items = {xs: (GRAHA_OF[name], int(j))
             for name, j, xs in re.findall(r"(\w+) and the (\d+)(?:st|th) for (\w\w)", m.group(2))}
    return m.group(1), items


def test_dusthana_steps_by_sign():
    """DA §5, §9 item 1, on all 12 signs Xs (the lord table read from the spec): every 8th lord that is neither the Sun
    nor the Moon rules the 1st, 5th or 9th (step 2) or the 3rd, 7th or 11th (step 7) from the bhāva as its other sign,
    as DA §5 lists them; the 6th lord rules a koṇa from the bhāva exactly for Ta, Cn, Vi, Sc and Cp (step 5); a 6th or
    12th lord also rules the 1st, 5th or 9th from the bhāva for every sign but Le and Pi, one graha each (step 3 in the
    bhāva: Ar Ju 12, Ta Ve 6, Ge Ve 12, Cn Ju 6, Vi Sa 6, Li Me 12, Sc Ma 6, Sg Ma 12, Cp Me 6, Aq Sa 12), against DA
    §5's sentence, the bhāva's own lord exactly for Ta, Sc and Aq; the own lord is also the 8th lord only for Ar and Li
    (step 2 in the bhāva); the oracle's dusthana_step agrees with DA §5's list on the 6th, 8th and 12th lords of every
    sign, with and without `occupies`, and in the bhāva each is at step 3 where it rules a koṇa and is a 6th or 12th
    lord, else at step 4 but for the 8th lord's exceptions."""
    c = Checker("DA §5 dusthana steps by sign")
    eighth, sixth, step3, own8 = {}, {}, {}, {}
    for xs, name in enumerate(SIGNS):
        l6, l8, l12 = (SPEC_LORD[(xs + k - 1) % 12] for k in (6, 8, 12))
        other = [s for s in range(12) if SPEC_LORD[s] == l8 and s != (xs + 7) % 12]
        eighth[name] = (other[0] - xs) % 12 + 1 if other else l8
        konas = [j for j in (1, 5, 9) if SPEC_LORD[(xs + j - 1) % 12] == l6]
        if konas:
            sixth[name] = (l6, konas[0])
        for lord, k in ((l6, 6), (l12, 12)):
            j = [j for j in (1, 5, 9) if SPEC_LORD[(xs + j - 1) % 12] == lord]
            if j:
                c.eq("%s: one graha for step 3" % name, name in step3, False)
                step3[name] = (lord, k, j[0])
        if SPEC_LORD[xs] == l8:
            own8[name] = l8
        for lord, k in ((l6, 6), (l8, 8), (l12, 12)):
            for occupies in (False, True):
                c.eq("%s %s %dth lord, occupies %s: step" % (name, lord, k, occupies),
                     bl.dusthana_step(lord, k, xs, occupies), _dusthana_step(lord, k, xs, occupies))
            exception = _dusthana_step(lord, k, xs, False) in (1, 2)
            c.eq("%s %s %dth lord in the bhāva: 3 for a 6th or 12th lord of a koṇa, else 4 but for an exception"
                 % (name, lord, k), _dusthana_step(lord, k, xs, True),
                 _dusthana_step(lord, k, xs, False) if exception else 3 if k != 8 and _kona_lord(lord, xs) else 4)
        steps8 = _dusthana_step(l8, 8, xs, False)
        c.eq("%s 8th lord %s: step 1 for a luminary, 2 for a koṇa, else 7 with the 3rd, 7th or 11th" % (name, l8),
             steps8, 1 if l8 in ("Su", "Mo") else 2 if eighth[name] in (1, 5, 9) else 7)
        if steps8 == 7:
            c.eq("%s 8th lord %s rules the 3rd, 7th or 11th (step 7)" % (name, l8), eighth[name] in (3, 7, 11), True)
        c.eq("%s 6th lord %s: step 5 exactly where it rules a koṇa, else 6" % (name, l6),
             _dusthana_step(l6, 6, xs, False), 5 if konas else 6)
        c.eq("%s 12th lord %s outside the bhāva: step 8" % (name, l12), _dusthana_step(l12, 12, xs, False), 8)
    c.eq("the other sign of each 8th lord (DA §5)", eighth, EIGHTH_LORD_OTHER)
    c.eq("the 6th lords that rule a koṇa (DA §5, step 5)", sixth, SIXTH_LORD_KONA)
    c.eq("DA §5's step-5 sentence: five signs, the 6th lord and the koṇa it rules of each", _step5_sentence(),
         ("five", sixth))
    c.eq("the 6th or 12th lord that rules a koṇa, by sign (transcribed)", {n: v[:2] for n, v in step3.items()},
         STEP3_BY_SIGN)
    count, stated, excluded, misprinted = _step3_sentence()
    c.eq("DA §5's step-3 sentence: ten signs, the lord, k and koṇa of each, Le and Pi excluded, every ordinal right",
         (count, stated, excluded, misprinted), ("ten", step3, set(SIGNS) - set(step3), []))
    c.eq("step 3 in the bhāva for each, at no other step without occupies (5 for a 6th lord, 8 for a 12th)",
         {n: (bl.dusthana_step(g, k, S(n), True), bl.dusthana_step(g, k, S(n), False)) for n, (g, k) in
          STEP3_BY_SIGN.items()}, {n: (3, 5 if k == 6 else 8) for n, (_g, k) in STEP3_BY_SIGN.items()})
    c.eq("step 3 as the bhāva's own lord: Ta, Sc and Aq (DA §5)", {n for n, v in step3.items() if v[2] == 1},
         {"Ta", "Sc", "Aq"})
    own = re.search(r"The own lord also rules the 8th only for (\w\w) \((\w+)\) and (\w\w) \((\w+)\): step 2's "
                    r"exception\.", _PARA5).groups()
    c.eq("the own lord is also the 8th lord only for Ar and Li (DA §5)", own8,
         {own[0]: GRAHA_OF[own[1]], own[2]: GRAHA_OF[own[3]]})
    c.eq("the own lord's 8th-lord exception in the bhāva: step 2 (DA §5)",
         {n: bl.dusthana_step(g, 8, S(n), True) for n, g in own8.items()}, {"Ar": 2, "Li": 2})
    c.done()


def test_disputed_follows_occupies():
    """DA §5, §9 item 1 (ruling C31), through the oracle's records: on one seeded chart, each of the seven grahas moved
    to each sign, so that every bhāva sign meets every graha in the bhāva and outside it ('lagna', the twelve x): a
    'disputed' dusthana reason never has k = 8; it cites string 7 exactly when the entry's occupies holds and lordship
    alone (string 6) exactly when it does not; string 7 takes its form by the entry's rules (ruling C54), and the form
    with it (PD 15.1 against PD 15.5) is cited exactly for the bhāva's own lord (Venus in Ta, Mars in Sc, Saturn in
    Aq), the form without it (BPHS 34.2–7 against PD 15.5) for step 3's other seven, the lords of the bhāva's 5th or
    9th; the disputed lordships are step 3's ten in the bhāva (DA §5's step-3 sentence), and outside it step 5's five
    6th lords (DA §5's step-5 sentence) and every sign's 12th lord; so a 6th lord that also rules a koṇa is 'disputed'
    wherever it sits."""
    c = Checker("DA §5 disputed by occupies")
    sources = REASONS["dusthana"][1]
    lagna, lons = _random_chart(random.Random(51213))
    seen, own_form = set(), {}
    for g in SEVEN:
        for s in range(12):
            moved = dict(lons)
            moved[g] = 30.0 * s + 15.0
            rec = bl.bhava_links_from("lagna", lagna, moved)
            for row in rec["houses"]:
                entry = row["lords"].get(g)
                for item in bl.reasons(rec, row["x"], g):
                    if item["kind"] != "dusthana" or item["qualifier"] != "disputed":
                        continue
                    k, occupies, rules = entry[6], entry[FLAG_INDEX["occupies"]], entry[FLAG_INDEX["rules"]]
                    seen.add((SIGNS[row["sign"]], g, k, occupies))
                    c.eq("%s in %s, bhāva %s: the source follows occupies (%s) and, in the bhāva, rules (%s)"
                         % (g, SIGNS[s], SIGNS[row["sign"]], occupies, rules), item["source"],
                         _cited(7, rules) if occupies else sources[6])
                    if occupies:
                        own_form[SIGNS[row["sign"]], g] = item["source"] == OWN_LORD_FORM
    _count, step3, _excluded, _misprinted = _step3_sentence()
    _count, step5 = _step5_sentence()
    c.eq("a 'disputed' reason's k is never 8 (DA §5)", {k for _xs, _g, k, _o in seen}, {6, 12})
    c.eq("the disputed lordships: step 3's ten in the bhāva; step 5's five and every sign's 12th lord outside it",
         seen, {(xs, g, k, True) for xs, (g, k, _j) in step3.items()}
         | {(xs, g, 6, False) for xs, (g, _j) in step5.items()}
         | {(name, SPEC_LORD[(xs + 11) % 12], 12, False) for xs, name in enumerate(SIGNS)})
    c.eq("a 6th lord that also rules a koṇa is 'disputed' wherever it sits (DA §5)",
         {xs: {o for s, g6, k, o in seen if (s, g6, k) == (xs, g, 6)} for xs, (g, _j) in step5.items()},
         {xs: {True, False} for xs in step5})
    c.eq("string 7's form: PD 15.1 against PD 15.5 exactly for the bhāva's own lord (the koṇa the 1st in DA §5's "
         "step-3 sentence), BPHS 34.2–7 against PD 15.5 for the lord of its 5th or 9th (ruling C54)", own_form,
         {(xs, g): j == 1 for xs, (g, _k, j) in step3.items()})
    c.eq("string 7 with `rules`: Venus in Ta, Mars in Sc, Saturn in Aq (DA §5)",
         {key for key, own in own_form.items() if own}, {("Ta", "Ve"), ("Sc", "Ma"), ("Aq", "Sa")})
    c.done()


# strength A2.2, A3: the SAV total of each strength.ashtakavarga.bavVariant table (bphsLiteralText: Ju 54, SAV 335)
SAV_TOTAL = {"bphs": 337, "varahamihira": 337, "bphsLiteralText": 335}


def test_sav_and_matter_varga():
    """DA §2.2 sav = the chart's SAV at Xs (strength A3, on the D1 signs of the seven and the Lagna) under each
    bavVariant table (the default bphs, varahamihira, bphsLiteralText; each SAV sums to its table's total); DA §2.5
    matter_varga on x = 7 and 10 only, counted within D9 / D10 from the varga sign of the reference."""
    c = Checker("DA §2.2 sav, §2.5 matter varga")
    rng = random.Random(7)
    for i in range(30):
        lagna, lons = _random_chart(rng)
        signs = {g: int(lons[g] // 30) for g in SEVEN}
        signs["La"] = int(lagna // 30)
        for ref in ("lagna", "moon"):
            c.eq("chart %d %s default table bphs" % (i, ref), bl.bhava_links_from(ref, lagna, lons),
                 bl.bhava_links_from(ref, lagna, lons, bav_variant="bphs"))
            for variant, total in SAV_TOTAL.items():
                sav = strength.bav_from_signs(signs, variant)["sav"]
                rec = bl.bhava_links_from(ref, lagna, lons, bav_variant=variant)
                c.eq("chart %d %s %s sav" % (i, ref, variant), [row["sav"] for row in rec["houses"]],
                     [sav[row["sign"]] for row in rec["houses"]])
                c.eq("chart %d %s %s sav total" % (i, ref, variant), sum(row["sav"] for row in rec["houses"]), total)
            rec = bl.bhava_links_from(ref, lagna, lons)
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


def _from_bodies(entry, nodes="seventhOnly", bav_variant="bphs"):
    b = entry["bodies"]
    lons = {g: b[g]["lon"] for g in NINE}
    return {r: bl.bhava_links_from(r, b["As"]["lon"], lons, nodes, bav_variant) for r in ("lagna", "moon")}


def test_dump_section():
    """DA §7.1 (DA §9 item 3, the oracle twin row): "bhava-links-ext" is landed and computed in its place; its section
    keys are ['lagna', 'moon'] (the oracle twin of test/integration/dump.test.ts's row), the record and house keys in
    the spec's order; each lords entry eight values, the eighth the number of DA §5's string its dusthana reason cites
    (the string of the first step that applies, read from the spec; 7 for both of string 7's forms, the form the
    entry's first value, rules, picks, ruling C54), None exactly without a dusthana; the records are those of the
    case's own bodies; every value is an int, bool, str or null."""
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
        c.eq(name + " lords entries: 8 values, six booleans, 6, 8, 12 or null, and 1..7 or null",
             [e for h in rec["houses"] for e in h["lords"].values()
              if not (len(e) == 8 and all(isinstance(f, bool) for f in e[:6])
                      and (e[6] is None or (not isinstance(e[6], bool) and e[6] in (6, 8, 12)))
                      and (e[7] is None or (not isinstance(e[7], bool) and e[7] in range(1, 8))))], [])
        for h in rec["houses"]:
            for g, e in h["lords"].items():
                cited = [r["source"] for r in bl.reasons(rec, h["x"], g) if r["kind"] == "dusthana"]
                c.eq("%s x %d %s: the eighth value is the cited string's number (string 7's form by the first value), "
                     "None without a dusthana" % (name, h["x"], g),
                     (e[7], [_cited(e[7], e[0])] if e[7] is not None else []),
                     (_source_number(g, e[6], h["sign"], e[FLAG_INDEX["occupies"]]), cited))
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
    """DA §7.1 / §7.2 variant leaves (DA §7.2's sweep patches): drishti.nodes none and jupiterLike, the RAMAN ayanāṃśa
    and strength.ashtakavarga.bavVariant bphsLiteralText and varahamihira are implemented and change the section as
    their own rules say: under a bavVariant patch the section is computed, each row's sav that table's SAV at its sign
    (bphsLiteralText: the literal table's, totalling 335 where the default's totals 337, DA §2.2); a patch of a leaf the
    section does not read (dasha.balanceMethod) nulls it."""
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
    signs = {g: bl.sign_of(plain[g]["lon"]) for g in SEVEN}
    signs["La"] = bl.sign_of(plain["As"]["lon"])
    for variant in ("bphsLiteralText", "varahamihira"):
        patch = {"calc": {"strength": {"ashtakavarga": {"bavVariant": variant}}}}
        sec = dump.dump_case(_case(dump_settings=patch), externals, dump.core_variants())["bhava-links-ext"]
        c.eq("bavVariant %s: computed, the records under that table" % variant, sec,
             _from_bodies({"bodies": plain}, bav_variant=variant))
        sav = strength.bav_from_signs(signs, variant)["sav"]
        for name in ("lagna", "moon"):
            c.eq("bavVariant %s %s: sav = the table's SAV at each row's sign" % (variant, name),
                 [h["sav"] for h in sec[name]["houses"]], [sav[h["sign"]] for h in sec[name]["houses"]])
        c.eq("bavVariant %s: SAV total" % variant, sum(h["sav"] for h in sec["lagna"]["houses"]), SAV_TOTAL[variant])
    default = dump.dump_case(_case(), externals, dump.core_variants())["bhava-links-ext"]
    c.eq("default: SAV total 337 (the bphsLiteralText patch is read)",
         sum(h["sav"] for h in default["lagna"]["houses"]), SAV_TOTAL["bphs"])
    other = {"calc": {"dasha": {"dasha": {"balanceMethod": "time"}}}}
    c.eq("a leaf the section does not read -> null",
         dump.dump_case(_case(dump_settings=other), externals, dump.core_variants())["bhava-links-ext"], None)
    c.done()
