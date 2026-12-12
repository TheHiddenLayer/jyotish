"""Oracle tests for oracle/compare.py's matching rules (docs/ARCHITECTURE.md "Cross-check canonical dump";
docs/spec/compatibility.md §8.3): entries are matched by id, so an id that occurs more than once in a dump or in a
match sidecar is a mismatch (key "<id>"); a sidecar on one side only is a mismatch, even an empty one; a sidecar entry
that carries neither an "error" nor a computed result (a "match" object with a numeric "total", MatchResult.total of
compatibility §7; the §8.3 "Files" shape) is a mismatch (key "<entry>"); and under --require-match-pairs (the gate's
cross-check stage) an empty match-pair leg is a mismatch too, and so are two dumps without a case (key "<cases>"), a
dump case that holds no key but "id" and "error" (key "<case>", once per case and side), and a section that is null in
the same case on both sides (key "<section>", once per section, case and side). A malformed command line
(an unknown or repeated option, --examples without a non-negative integer, --json without a value, not two dump paths)
is a usage error (exit 2, the reason and the usage line, no traceback). A dump entry that is not a JSON object or whose
id is not a string or an integer, and a sidecar entry without a string id or whose match.warnings is not a list of
objects, are input errors (exit 2), whose message quotes the offending value as JSON. The pairs are compared by the
compatibility §8.2 rule: every field exact (a warning's "code" included, the length and order of the warnings list, and
the "warnings" key itself), floats at 1e-9, a warning's "message" not compared.

The expected values are written out by hand from those rules (counts of repeated ids, mismatch keys and counts, exit
statuses 0/1/2 of the documented contract, the input-error sentences of compare.py's docstring, the usage line it
documents); none is read from compare.py's own output.

Run: python -I -m pytest oracle/tests/test_compare.py
"""

# Run as a script (python -I oracle/tests/test_<unit>.py [more test files, pytest options]): the same run under pytest,
# whose conftest.py puts the oracle's modules on sys.path before the imports below. The further arguments are passed
# on, so the glob form python -I oracle/tests/test_*.py runs every file it names, not the first alone.
if __name__ == "__main__":
    import sys

    import pytest

    raise SystemExit(pytest.main(["-q", "-p", "no:cacheprovider", __file__, *sys.argv[1:]]))

import json
import os
import subprocess
import sys
import tempfile

import _vec
import compare
from _vec import Checker

COMPARE = os.path.join(_vec.ORACLE, "compare.py")
REQ = "--require-match-pairs"


def _examples(rep, key):
    return [(e["id"], e["a"], e["b"], e["why"]) for e in rep.by_key.get(key, {"examples": []})["examples"]]


def test_compare_dumps_repeated_ids():
    """A dump case id that occurs more than once on a side is one mismatch per repeated id and side (key "<id>").
    Matching by id alone keeps the last entry of an id: the vectors make that entry equal to the other side, so the
    repeat is the only thing that can fail them."""
    c = Checker("compare_dumps repeated ids")
    one = [{"id": "x", "v": 2}]
    a2 = [{"id": "x", "v": 1}, {"id": "x", "v": 2}]
    rep = compare.compare_dumps(a2, one)
    c.eq("repeated in A: one mismatch", rep.total, 1)
    c.eq("repeated in A: under <id>", list(rep.by_key), ["<id>"])
    c.eq("repeated in A: example", _examples(rep, "<id>"), [("x", 2, None, "case id occurs 2 times in A")])
    rep = compare.compare_dumps(one, a2)
    c.eq("repeated in B", _examples(rep, "<id>"), [("x", None, 2, "case id occurs 2 times in B")])
    rep = compare.compare_dumps(a2, a2)
    c.eq("repeated on both sides: one per side", rep.total, 2)
    a3 = [{"id": "x", "v": 2}, {"id": "y", "v": 0}, {"id": "x", "v": 2}, {"id": "x", "v": 2}]
    rep = compare.compare_dumps(a3, [{"id": "x", "v": 2}, {"id": "y", "v": 0}])
    c.eq("three times: one mismatch with the count", _examples(rep, "<id>"),
         [("x", 3, None, "case id occurs 3 times in A")])
    ab = [{"id": "a", "v": 1}, {"id": "b", "v": 1}, {"id": "a", "v": 1}, {"id": "b", "v": 1}]
    rep = compare.compare_dumps(ab, [{"id": "a", "v": 1}, {"id": "b", "v": 1}])
    c.eq("two repeated ids, first-seen order", [e[0] for e in _examples(rep, "<id>")], ["a", "b"])
    c.eq("control: unique ids, equal", compare.compare_dumps(one, [dict(one[0])]).total, 0)
    rep = compare.compare_dumps([{"id": "x", "v": 1}, {"id": "x", "v": 2}], [{"id": "x", "v": 1}])
    c.eq("repeat plus a value difference (last entry 2 vs 1): both reported", sorted(rep.by_key), ["<id>", "v"])
    rep = compare.compare_dumps(one, [])
    c.eq("missing case still reported", sorted(rep.by_key), ["<case>"])
    c.done()


def test_compare_match_pairs_repeated_ids():
    """The pair leg uses the same rule: one mismatch per repeated pair id and side, not two (compatibility §8.3)."""
    c = Checker("compare_match_pairs repeated ids")
    a = [{"id": "P", "match": {"total": 1}}, {"id": "P", "match": {"total": 2}}]
    b = [{"id": "P", "match": {"total": 2}}]
    rep = compare.compare_match_pairs(a, b)
    c.eq("repeated in A", (rep.total, sorted(rep.by_key)), (1, ["<id>"]))
    c.eq("named as a pair id", _examples(rep, "<id>"), [("P", 2, None, "pair id occurs 2 times in A")])
    c.eq("repeated in B", compare.compare_match_pairs(b, a).total, 1)
    c.eq("control: single entries", compare.compare_match_pairs(b, [dict(b[0])]).total, 0)
    c.done()


def test_compare_match_pairs_uncomputed_entries():
    """A pair entry with neither an "error" nor a computed result is one mismatch per entry and side (key "<entry>"):
    two such entries compare equal leaf by leaf, so without this rule a leg of them would compare nothing and pass. A
    computed result is a "match" object with a numeric "total" (MatchResult.total, compatibility §7), so a match object
    that holds only warnings, or a total that is not a number, is not one. An "error" entry keeps its own rule (key
    "error")."""
    c = Checker("compare_match_pairs uncomputed entries")
    why_a = "pair entry in A has neither a result nor an error"
    why_b = "pair entry in B has neither a result nor an error"
    for label, entry, shown in (("no match key", {"id": "X"}, "<missing>"),
                                ("match null", {"id": "X", "match": None}, None),
                                ("match {}", {"id": "X", "match": {}}, {}),
                                ("match a list", {"id": "X", "match": [1]}, [1]),
                                ("match a number", {"id": "X", "match": 20}, 20),
                                ("warnings [] only", {"id": "X", "match": {"warnings": []}}, {"warnings": []}),
                                ("total null", {"id": "X", "match": {"total": None}}, {"total": None}),
                                ("total true", {"id": "X", "match": {"total": True}}, {"total": True}),
                                ("total a string", {"id": "X", "match": {"total": "20"}}, {"total": "20"}),
                                ("max and kootas, no total", {"id": "X", "match": {"max": 36, "kootas": {}}},
                                 {"max": 36, "kootas": {}})):
        rep = compare.compare_match_pairs([json.loads(json.dumps(entry))], [json.loads(json.dumps(entry))])
        c.eq("%s on both sides: one per side" % label, (rep.total, sorted(rep.by_key)), (2, ["<entry>"]))
        c.eq("%s: examples" % label, _examples(rep, "<entry>"), [("X", shown, None, why_a), ("X", None, shown, why_b)])
    warned = {"id": "X", "match": {"warnings": [dict(W_UNKNOWN)]}}
    rep = compare.compare_match_pairs([warned], [json.loads(json.dumps(warned))])
    c.eq("a warning and no total, on both sides: one per side", (rep.total, sorted(rep.by_key)), (2, ["<entry>"]))
    rep = compare.compare_match_pairs([{"id": "X", "match": {"total": 1}}], [{"id": "X"}])
    c.eq("a result in A only: the missing leaf and the entry", sorted(rep.by_key), ["<entry>", "match"])
    c.eq("a result in A only: the entry is B's", _examples(rep, "<entry>"), [("X", None, "<missing>", why_b)])
    rep = compare.compare_match_pairs([{"id": "X", "error": "e"}], [{"id": "X", "error": "e"}])
    c.eq("error entries: the error rule only", (rep.total, sorted(rep.by_key)), (2, ["error"]))
    for label, match in (("total 0", {"total": 0}), ("total 24.5 with warnings", {"total": 24.5, "warnings": []})):
        one = [{"id": "X", "match": match}]
        c.eq("control: %s is a result" % label, compare.compare_match_pairs(one, json.loads(json.dumps(one))).total, 0)
    c.done()


# Two warnings of the shape the §8.2 pairs carry (compatibility §5.1, §5.2): codes, severities, sources and data as in
# MatchResult.warnings; the values are made up for the vectors.
W_BOUNDARY = {"code": "MATCH_NEAR_BOUNDARY", "severity": "warning", "message": "The bride's Moon is near a boundary.",
              "source": "compatibility §5.1",
              "data": {"partner": "bride", "moonLon": 53.3335, "boundaryLon": 53.3333, "kind": "nakshatra",
                       "arcmin": 0.0096}}
W_UNKNOWN = {"code": "MATCH_TIME_UNKNOWN", "severity": "warning", "message": "The bride's birth time is unknown.",
             "source": "compatibility §5.2", "data": {"partner": "bride", "moonSigns": 2, "moonNakshatras": 2}}


def _pair(*warnings):
    return [{"id": "MP-003", "match": {"total": 24.5, "max": 36, "warnings": [json.loads(json.dumps(w))
                                                                            for w in warnings]}}]


def _warning_keys(rep):
    return {k: e["count"] for k, e in rep.by_key.items()}


def test_compare_match_pairs_warnings():
    """compatibility §8.2: every field of a pair's MatchResult is compared exactly, floats at 1e-9, except a warning's
    "message", which is not compared. So a warning whose "code" differs, or a warning present on one side only, is a
    mismatch; a different message alone is not. List indices fold to [*] in the key."""
    c = Checker("compare_match_pairs warnings (§8.2)")
    both = _pair(W_BOUNDARY, W_UNKNOWN)
    c.eq("equal warnings", compare.compare_match_pairs(both, _pair(W_BOUNDARY, W_UNKNOWN)).total, 0)
    b = _pair(W_BOUNDARY, W_UNKNOWN)
    b[0]["match"]["warnings"][0]["message"] = "Another wording of the same warning."
    c.eq("a different message only: not compared", compare.compare_match_pairs(both, b).total, 0)
    b = _pair(W_BOUNDARY, W_UNKNOWN)
    b[0]["match"]["warnings"][1]["code"] = "MATCH_NEAR_BOUNDARY"
    rep = compare.compare_match_pairs(both, b)
    c.eq("a changed code (message equal): one mismatch, under the code", _warning_keys(rep),
         {"match.warnings[*].code": 1})
    c.eq("a changed code: the example", _examples(rep, "match.warnings[*].code"),
         [("MP-003", "MATCH_TIME_UNKNOWN", "MATCH_NEAR_BOUNDARY", "exact")])
    b[0]["match"]["warnings"][1]["message"] = W_BOUNDARY["message"]
    c.eq("a changed code with its own message: still one mismatch", compare.compare_match_pairs(both, b).total, 1)
    rep = compare.compare_match_pairs(both, _pair(W_BOUNDARY))
    c.eq("the last warning removed in B: the list length", _warning_keys(rep), {"match.warnings.<len>": 1})
    c.eq("the last warning removed in B: 2 vs 1", _examples(rep, "match.warnings.<len>"),
         [("MP-003", 2, 1, "list length")])
    rep = compare.compare_match_pairs(_pair(W_UNKNOWN), _pair())
    c.eq("the only warning removed in B", (rep.total, sorted(rep.by_key)), (1, ["match.warnings.<len>"]))
    rep = compare.compare_match_pairs(_pair(), _pair(W_UNKNOWN))
    c.eq("a warning added in B", (rep.total, sorted(rep.by_key)), (1, ["match.warnings.<len>"]))
    # the first removed: the length, and the remaining warning now faces the other at index 0
    rep = compare.compare_match_pairs(both, _pair(W_UNKNOWN))
    c.eq("the first warning removed in B: the list length", _warning_keys(rep).get("match.warnings.<len>"), 1)
    c.eq("the first warning removed in B: index 0 compares the other warning's code",
         _examples(rep, "match.warnings[*].code"), [("MP-003", "MATCH_NEAR_BOUNDARY", "MATCH_TIME_UNKNOWN", "exact")])
    # list order is compared: swapped, each index has the other code and source
    rep = compare.compare_match_pairs(both, _pair(W_UNKNOWN, W_BOUNDARY))
    keys = _warning_keys(rep)
    c.eq("swapped order: two code mismatches", keys.get("match.warnings[*].code"), 2)
    c.eq("swapped order: two source mismatches", keys.get("match.warnings[*].source"), 2)
    for label, field, value, expect in (("severity", "severity", "info", {"match.warnings[*].severity": 1}),
                                        ("source", "source", "compatibility §5.3", {"match.warnings[*].source": 1})):
        b = _pair(W_BOUNDARY, W_UNKNOWN)
        b[0]["match"]["warnings"][0][field] = value
        c.eq("a changed %s" % label, _warning_keys(compare.compare_match_pairs(both, b)), expect)
    b = _pair(W_BOUNDARY, W_UNKNOWN)
    b[0]["match"]["warnings"][1]["data"]["moonSigns"] = 3
    c.eq("an integer in data: exact", _warning_keys(compare.compare_match_pairs(both, b)),
         {"match.warnings[*].data.moonSigns": 1})
    b = _pair(W_BOUNDARY, W_UNKNOWN)
    b[0]["match"]["warnings"][0]["data"]["kind"] = "sign"
    c.eq("a string in data: exact", _warning_keys(compare.compare_match_pairs(both, b)),
         {"match.warnings[*].data.kind": 1})
    b = _pair(W_BOUNDARY, W_UNKNOWN)
    del b[0]["match"]["warnings"][0]["data"]["arcmin"]
    c.eq("a data field missing in B", _warning_keys(compare.compare_match_pairs(both, b)),
         {"match.warnings[*].data.arcmin": 1})
    for label, delta, expect in (("arcmin 5e-10 apart: inside 1e-9", 5e-10, {}),
                                 ("arcmin 2e-9 apart: outside 1e-9", 2e-9, {"match.warnings[*].data.arcmin": 1})):
        b = _pair(W_BOUNDARY, W_UNKNOWN)
        b[0]["match"]["warnings"][0]["data"]["arcmin"] += delta
        c.eq(label, _warning_keys(compare.compare_match_pairs(both, b)), expect)
    c.eq("the inputs are not changed (messages kept)", both[0]["match"]["warnings"][0]["message"],
         W_BOUNDARY["message"])
    # a "warnings" key on one side only is a missing field, not an empty list
    bare = [{"id": "MP-003", "match": {"total": 24.5}}]
    rep = compare.compare_match_pairs(bare, _pair())
    c.eq("no warnings key in A, [] in B: missing in A", _examples(rep, "match.warnings"),
         [("MP-003", "<missing>", [], "missing in A")])
    rep = compare.compare_match_pairs(_pair(), bare)
    c.eq("[] in A, no warnings key in B: missing in B", _examples(rep, "match.warnings"),
         [("MP-003", [], "<missing>", "missing in B")])
    rep = compare.compare_match_pairs(bare, json.loads(json.dumps(bare)))
    c.eq("control: no warnings key on either side", rep.total, 0)
    c.done()


# match.warnings values that are not a list of objects (each is refused; MatchResult.warnings: ChartWarning[])
BAD_WARNINGS = (("a list of a string", ["x"], 'its item 0 is "x" (a string)'),
                ("an object", {"a": 1}, 'not {"a": 1} (an object)'),
                ("a number", 5, "not 5 (an integer)"),
                ("a list of null", [None], "its item 0 is null (null)"),
                ("null", None, "not null (null)"),
                ("a warning then a number", [W_UNKNOWN, 3], "its item 1 is 3 (an integer)"))


def test_compare_match_pairs_bad_warnings():
    """The §8.2 rule compares each warning without its "message", so it needs match.warnings to be a list of objects.
    compare_match_pairs refuses anything else with a ValueError naming the side and the entry (compare.py's main()
    refuses such a sidecar with exit 2 first), on either side, instead of crashing or comparing it."""
    c = Checker("compare_match_pairs malformed warnings")
    good = [{"id": "MP-001", "match": {"total": 20, "warnings": []}}]
    for label, warnings, detail in BAD_WARNINGS:
        bad = [{"id": "MP-001", "match": {"total": 20, "warnings": json.loads(json.dumps(warnings))}}]
        for side, a, b in (("A", bad, good), ("B", good, bad)):
            try:
                compare.compare_match_pairs(a, b)
                got = "compared"
            except ValueError as e:
                got = str(e)
            c.eq("%s in %s: refused" % (label, side), got,
                 'match pairs %s: entry 0 (id "MP-001"): match.warnings must be a list of objects%s%s'
                 % (side, "; " if detail.startswith("its") else ", ", detail))
    c.eq("control: a list of objects", compare.compare_match_pairs(good, json.loads(json.dumps(good))).total, 0)
    c.done()


def _run(tmp, a_dump, b_dump, a_side, b_side, *flags):
    """(exit status, stdout) of `python -I oracle/compare.py py.json ts.json [flags]` with the given dumps and match
    sidecars (None = no sidecar)."""
    pa, pb = os.path.join(tmp, "py.json"), os.path.join(tmp, "ts.json")
    for path, dump, side in ((pa, a_dump, a_side), (pb, b_dump, b_side)):
        with open(path, "w") as f:
            json.dump(dump, f)
        sc = compare.match_sidecar(path)
        if os.path.exists(sc):
            os.remove(sc)
        if side is not None:
            with open(sc, "w") as f:
                json.dump(side, f)
    r = subprocess.run([sys.executable, "-I", COMPARE, pa, pb] + list(flags), stdout=subprocess.PIPE,
                       stderr=subprocess.STDOUT, text=True, cwd=tmp)
    return r.returncode, r.stdout


USAGE_LINE = ("usage: compare.py A.json B.json [--examples K] [--json report.json] [--stats]"
              " [--require-match-pairs]\n")


def _run_argv(tmp, argv):
    """(exit status, stdout and stderr) of `python -I oracle/compare.py <argv>` run in `tmp` (argv as given: the dump
    paths are not added)."""
    r = subprocess.run([sys.executable, "-I", COMPARE] + list(argv), stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
                       text=True, cwd=tmp)
    return r.returncode, r.stdout


def test_compare_main_exit_status():
    """Exit status of compare.py (0 = no mismatches, 1 = mismatches, 2 = usage): a repeated case id in a dump, and an
    empty match-pair leg with and without --require-match-pairs."""
    c = Checker("compare.py exit status")
    dump = [{"id": "R0001", "ayanamsa": 24.0}, {"id": "R0002", "ayanamsa": 24.1}]
    pairs = [{"id": "XP:R0001+R0002", "match": {"total": 20}}, {"id": "XP:R0002+R0001", "match": {"total": 20}}]
    with tempfile.TemporaryDirectory() as tmp:
        st, _out = _run(tmp, dump, json.loads(json.dumps(dump)), pairs, pairs)
        c.eq("equal dumps and sidecars", st, 0)
        st, _out = _run(tmp, dump, json.loads(json.dumps(dump)), pairs, pairs, REQ)
        c.eq("equal dumps and sidecars, flag", st, 0)
        st, out = _run(tmp, dump + [dict(dump[1])], dump, pairs, pairs, REQ)
        c.eq("a repeated case id in A fails (the repeat equals B's entry)", st, 1)
        c.eq("reported under <id>", "<id>" in out, True)
        st, _out = _run(tmp, dump, dump + [dict(dump[0])], pairs, pairs)
        c.eq("a repeated case id in B fails", st, 1)
        st, out = _run(tmp, dump, dump, None, None)
        c.eq("no sidecar on either side, no flag: the dumps decide", st, 0)
        c.eq("no flag: the empty leg is reported", "no match sidecar on either side" in out, True)
        st, out = _run(tmp, dump, dump, None, None, REQ)
        c.eq("no sidecar on either side, flag: fails", st, 1)
        c.eq("flag: the line says so", "match pairs: 0 pairs, 1 mismatches" in out, True)
        st, _out = _run(tmp, dump, dump, [], [], REQ)
        c.eq("two sidecars without a pair, flag: fails", st, 1)
        st, _out = _run(tmp, dump, dump, [], [])
        c.eq("two sidecars without a pair, no flag: the dumps decide", st, 0)
        st, _out = _run(tmp, dump, dump, pairs, None, REQ)
        c.eq("one sidecar only, flag: fails", st, 1)
        # a sidecar on one side only fails even when it holds no pair (the empty-leg rule needs both sidecars)
        st, out = _run(tmp, dump, dump, [], None, REQ)
        c.eq("an empty sidecar on one side only, flag: fails", st, 1)
        c.eq("an empty sidecar on one side only, flag: named as the one-sided sidecar", "<sidecar>" in out, True)
        st, _out = _run(tmp, dump, dump, None, [], REQ)
        c.eq("an empty sidecar on the other side only, flag: fails", st, 1)
        st, out = _run(tmp, dump, dump, [], None)
        c.eq("an empty sidecar on one side only, no flag: fails", st, 1)
        c.eq("an empty sidecar on one side only, no flag: named as the one-sided sidecar", "<sidecar>" in out, True)
        st, _out = _run(tmp, dump, dump, None, [])
        c.eq("an empty sidecar on the other side only, no flag: fails", st, 1)
        # entries that carry no result: equal on both sides, yet each is a mismatch (one per entry and side)
        for label, entry in (("{id}", {"id": "XP:R0001+R0002"}),
                             ("{id, match: null}", {"id": "XP:R0001+R0002", "match": None}),
                             ("{id, match: {}}", {"id": "XP:R0001+R0002", "match": {}}),
                             ("{id, match: {warnings: []}}", {"id": "MP-001", "match": {"warnings": []}})):
            st, out = _run(tmp, dump, dump, [entry], [json.loads(json.dumps(entry))], REQ)
            c.eq("%s on both sides, flag: fails" % label, st, 1)
            c.eq("%s on both sides, flag: the line" % label, "match pairs: 1 pairs, 2 mismatches" in out, True)
            c.eq("%s on both sides, flag: under <entry>" % label, "<entry>" in out, True)
            st, _out = _run(tmp, dump, dump, [entry], [json.loads(json.dumps(entry))])
            c.eq("%s on both sides, no flag: fails" % label, st, 1)
        st, _out = _run(tmp, dump, dump, pairs + [{"id": "XP:extra"}], pairs + [{"id": "XP:extra"}], REQ)
        c.eq("one result-less entry among computed pairs, flag: fails", st, 1)
        for label, side in (("a string entry", ["XP:R0001+R0002"]), ("a number entry", [1]),
                            ("a computed pair and a string", pairs + ["junk"])):
            st, _out = _run(tmp, dump, dump, side, side, REQ)
            c.eq("%s: an input error" % label, st, 2)
        st, _out = _run(tmp, dump, dump, pairs + [pairs[0]], pairs, REQ)
        c.eq("a repeated pair id, flag: fails", st, 1)
        rep_path = os.path.join(tmp, "report.json")
        st, _out = _run(tmp, dump, dump, None, None, REQ, "--json", rep_path)
        c.eq("--json with the flag: fails", st, 1)
        report = None
        if os.path.exists(rep_path):
            with open(rep_path) as f:
                report = json.load(f)
        c.eq("json report names the empty leg", sorted(report or {}), ["match-pairs:<leg>"])
        st, _out = _run(tmp, dump, dump, None, None, "--require-match-pair")
        c.eq("a misspelt flag is a usage error", st, 2)
        # usage errors (compare.py docstring: "2 = usage / input error"): the reason, the usage line, no traceback,
        # nothing compared. The dumps and sidecars are equal, so every one of these would otherwise exit 0.
        for label, flags, reason in (
                ("--examples x", ("--examples", "x"), '--examples needs a non-negative integer, not "x"'),
                ("--examples without a value (last argument)", ("--examples",), "--examples needs a value"),
                ("--examples followed by a flag", ("--examples", REQ), "--examples needs a value"),
                ("--examples -1", ("--examples", "-1"), '--examples needs a non-negative integer, not "-1"'),
                ("--examples 3.5", ("--examples", "3.5"), '--examples needs a non-negative integer, not "3.5"'),
                ("--examples 1_0", ("--examples", "1_0"), '--examples needs a non-negative integer, not "1_0"'),
                ("--examples ' 3'", ("--examples", " 3"), '--examples needs a non-negative integer, not " 3"'),
                ("--examples=3", ("--examples=3",), "unknown option --examples=3"),
                ("--examples given twice", ("--examples", "1", "--examples", "2"), "option --examples given twice"),
                ("--json without a value (last argument)", ("--json",), "--json needs a value"),
                ("--json with an empty value", ("--json", ""), "--json needs a value"),
                ("--json followed by the gate's flag", ("--json", REQ), "--json needs a value"),
                ("--json given twice", ("--json", "a.json", "--json", "b.json"), "option --json given twice"),
                ("--stats given twice", ("--stats", "--stats"), "option --stats given twice"),
                ("the flag given twice", (REQ, REQ), "option --require-match-pairs given twice"),
                ("an unknown option", ("--verbose",), "unknown option --verbose")):
            st, out = _run(tmp, dump, dump, pairs, pairs, *flags)
            c.eq("%s: exit 2" % label, st, 2)
            c.eq("%s: the reason, then the usage line" % label, out, "compare.py: %s\n%s" % (reason, USAGE_LINE))
        c.eq("--json followed by the flag: no report file named after the flag",
             os.path.exists(os.path.join(tmp, REQ)), False)
        for label, argv, reason in (("no argument", [], "expected two dump paths, got 0"),
                                    ("one dump path", [os.path.join(tmp, "py.json")], "expected two dump paths, got 1"),
                                    ("three dump paths", [os.path.join(tmp, "py.json")] * 3,
                                     "expected two dump paths, got 3"),
                                    ("two flags, no path", [REQ, "--stats"], "expected two dump paths, got 0")):
            st, out = _run_argv(tmp, argv)
            c.eq("%s: exit 2" % label, st, 2)
            c.eq("%s: the reason, then the usage line" % label, out, "compare.py: %s\n%s" % (reason, USAGE_LINE))
        # well-formed option values are accepted (controls), in any position
        for label, flags in (("--examples 0", ("--examples", "0")), ("--examples 12", ("--examples", "12")),
                             ("--examples 007", ("--examples", "007")),
                             ("every option, options first", ("--stats", "--examples", "2", REQ, "--json",
                                                              os.path.join(tmp, "r.json")))):
            st, _out = _run(tmp, dump, dump, pairs, pairs, *flags)
            c.eq("control: %s: exit 0" % label, st, 0)
        st, out = _run_argv(tmp, ["--examples", "1", REQ, os.path.join(tmp, "py.json"), os.path.join(tmp, "ts.json")])
        c.eq("control: options before the paths, flag kept: exit 0", st, 0)
        c.eq("control: options before the paths: the flag is honoured (pair leg compared)",
             "match pairs: 2 pairs, 0 mismatches" in out, True)
        st, out = _run(tmp, dump, dump, None, None, "--examples", "0", REQ)
        c.eq("control: --examples 0 with a mismatch: exit 1", st, 1)
        c.eq("control: --examples 0: the summary, no example", ("<leg>" in out, "examples (A vs B)" in out,
                                                                 "empty leg: no match sidecar" in out),
             (True, True, False))
        st, out = _run(tmp, dump, dump, pairs, pairs, "--json", os.path.join(tmp, "no-such-dir", "r.json"))
        c.eq("a JSON report that cannot be written: exit 2", st, 2)
        c.eq("a JSON report that cannot be written: said so, no traceback",
             ("cannot write the JSON report" in out, "Traceback" in out), (True, False))
        # §8.2 warnings through the gate's command
        warned = [{"id": "XP:R0001+R0002", "match": {"total": 20, "warnings": [dict(W_UNKNOWN)]}}]
        recoded = json.loads(json.dumps(warned))
        recoded[0]["match"]["warnings"][0]["code"] = "MATCH_NEAR_BOUNDARY"
        st, out = _run(tmp, dump, dump, warned, recoded, REQ)
        c.eq("a changed warning code, flag: fails", st, 1)
        c.eq("a changed warning code: the line", "match pairs: 1 pairs, 1 mismatches" in out, True)
        reworded = json.loads(json.dumps(warned))
        reworded[0]["match"]["warnings"][0]["message"] = "Reworded."
        st, out = _run(tmp, dump, dump, warned, reworded, REQ)
        c.eq("a changed warning message only, flag: passes", st, 0)
        c.eq("a changed warning message only: the line", "match pairs: 1 pairs, 0 mismatches" in out, True)
        removed = json.loads(json.dumps(warned))
        removed[0]["match"]["warnings"] = []
        st, out = _run(tmp, dump, dump, warned, removed, REQ)
        c.eq("a removed warning, flag: fails", st, 1)
        c.eq("a removed warning: under the list length", "match.warnings.<len>" in out, True)
    c.done()


def test_compare_main_input_errors():
    """A dump entry that is not a JSON object, or whose id is not a string or an integer, is an input error (exit 2,
    nothing compared), flag or not, on either side; so is a sidecar entry whose id is not a string (§8.3 "Files"). A
    string or integer case id is accepted."""
    c = Checker("compare.py input errors")
    dump = [{"id": "R0001", "ayanamsa": 24.0}, {"id": "R0002", "ayanamsa": 24.1}]
    pairs = [{"id": "XP:R0001+R0002", "match": {"total": 20}}, {"id": "XP:R0002+R0001", "match": {"total": 20}}]
    with tempfile.TemporaryDirectory() as tmp:
        for label, entry in (("a string entry", "junk"), ("a number entry", 7), ("a list entry", [1]),
                             ("a null entry", None)):
            for flags in ((), (REQ,)):
                st, _out = _run(tmp, dump + [entry], dump, pairs, pairs, *flags)
                c.eq("dump A, %s%s: exit 2" % (label, ", flag" if flags else ""), st, 2)
            st, _out = _run(tmp, dump, dump + [entry], pairs, pairs, REQ)
            c.eq("dump B, %s: exit 2" % label, st, 2)
        for label, entry in (("no id", {"ayanamsa": 24.2}), ("id null", {"id": None, "ayanamsa": 24.2}),
                             ("id a float", {"id": 3.5, "ayanamsa": 24.2}), ("id true", {"id": True}),
                             ("id a list", {"id": ["R0003"]}), ("id an object", {"id": {"n": 3}})):
            st, _out = _run(tmp, dump + [dict(entry)], dump + [dict(entry)], pairs, pairs, REQ)
            c.eq("a dump case with %s on both sides: exit 2" % label, st, 2)
            st, _out = _run(tmp, dump, dump + [dict(entry)], pairs, pairs)
            c.eq("a dump case with %s in B, no flag: exit 2" % label, st, 2)
        st, _out = _run(tmp, dump + [{}], dump, pairs, pairs)
        c.eq("an empty object in a dump: exit 2", st, 2)
        ints = [{"id": 1, "ayanamsa": 24.0}, {"id": 2, "ayanamsa": 24.1}]
        st, _out = _run(tmp, ints, json.loads(json.dumps(ints)), pairs, pairs, REQ)
        c.eq("integer case ids, equal dumps: passes", st, 0)
        st, _out = _run(tmp, ints, [ints[0], {"id": 2, "ayanamsa": 24.2}], pairs, pairs, REQ)
        c.eq("integer case ids, a value differs: fails (compared, not refused)", st, 1)
        for label, entry in (("no id", {"match": {"total": 20}}), ("id null", {"id": None, "match": {"total": 20}}),
                             ("id an integer", {"id": 3, "match": {"total": 20}}),
                             ("id a list", {"id": ["XP:a"], "match": {"total": 20}})):
            st, _out = _run(tmp, dump, dump, pairs + [dict(entry)], pairs + [dict(entry)], REQ)
            c.eq("a sidecar entry with %s on both sides: exit 2" % label, st, 2)
            st, _out = _run(tmp, dump, dump, pairs, pairs + [dict(entry)])
            c.eq("a sidecar entry with %s in B, no flag: exit 2" % label, st, 2)
        st, _out = _run(tmp, dump, dump, [{"id": "XP:a", "match": {"total": 1}}], [{"id": "XP:a", "match": {"total": 1}}],
                        REQ)
        c.eq("control: string pair ids pass", st, 0)
        # match.warnings must be a list of objects (the §8.2 rule drops each warning's "message")
        for label, warnings, detail in BAD_WARNINGS:
            entry = {"id": "MP-001", "match": {"total": 20, "warnings": warnings}}
            st, out = _run(tmp, dump, dump, [entry], [json.loads(json.dumps(entry))], REQ)
            c.eq("match.warnings %s on both sides, flag: exit 2" % label, st, 2)
            c.eq("match.warnings %s: the message" % label,
                 'py.match.json: entry 0 (id "MP-001"): match.warnings must be a list of objects%s%s\n'
                 % ("; " if detail.startswith("its") else ", ", detail) in out, True)
            c.eq("match.warnings %s: no traceback" % label, "Traceback" in out, False)
            st, _out = _run(tmp, dump, dump, pairs, pairs + [json.loads(json.dumps(entry))])
            c.eq("match.warnings %s in B, no flag: exit 2" % label, st, 2)
        st, _out = _run(tmp, dump, dump, [{"id": "MP-001", "match": {"total": 20, "warnings": [dict(W_UNKNOWN)]}}],
                        [{"id": "MP-001", "match": {"total": 20, "warnings": [dict(W_UNKNOWN)]}}], REQ)
        c.eq("control: a list of warning objects passes", st, 0)
        # the offending value is quoted as JSON, with its JSON type
        st, out = _run(tmp, [{"id": 1}], [{"id": 1.0}], None, None)
        c.eq("a dump id 1.0 against 1: exit 2", st, 2)
        c.eq("a dump id 1.0: quoted as 1.0, named a number with a fraction",
             "ts.json: entry 0 has id 1.0 (a number with a fraction or an exponent); its id must be a string or"
             " integer\n" in out, True)
        st, out = _run(tmp, dump + [2.5], dump, pairs, pairs)
        c.eq("a dump entry 2.5: the message",
             "py.json: entry 2 is not a JSON object (2.5, a number with a fraction or an exponent)\n" in out, True)
        st, out = _run(tmp, dump, dump, pairs, pairs + [{"id": 3, "match": {"total": 20}}])
        c.eq("a sidecar id 3: the message",
             "ts.match.json: entry 2 has id 3 (an integer); its id must be a string\n" in out, True)
        st, out = _run(tmp, dump + [{"id": True}], dump, pairs, pairs)
        c.eq("a dump id true: the message", "py.json: entry 2 has id true (a boolean)" in out, True)
    c.done()


def test_compare_main_empty_dumps():
    """Under --require-match-pairs (the gate) two dumps without a case are a mismatch (key "<cases>"), even with a
    full pair leg: the gate cannot pass by comparing nothing. Without the flag the empty dumps decide nothing and the
    pairs decide; one empty dump against a non-empty one is a missing case either way."""
    c = Checker("compare.py empty dumps")
    dump = [{"id": "R0001", "ayanamsa": 24.0}]
    pairs = [{"id": "MP-001", "match": {"total": 20}}]
    with tempfile.TemporaryDirectory() as tmp:
        st, out = _run(tmp, [], [], pairs, pairs, REQ)
        c.eq("both empty, pairs equal, flag: fails", st, 1)
        c.eq("both empty, flag: named <cases>", "<cases>" in out, True)
        c.eq("both empty, flag: the pair leg still compared", "match pairs: 1 pairs, 0 mismatches" in out, True)
        st, out = _run(tmp, [], [], None, None, REQ)
        c.eq("both empty, no sidecar, flag: fails on both counts", st, 1)
        c.eq("both empty, no sidecar, flag: <cases> and <leg>", ("<cases>" in out, "<leg>" in out), (True, True))
        st, out = _run(tmp, [], [], pairs, pairs)
        c.eq("both empty, pairs equal, no flag: the pairs decide", st, 0)
        c.eq("both empty, no flag: no <cases>", "<cases>" in out, False)
        st, _out = _run(tmp, [], dump, pairs, pairs)
        c.eq("A empty, B not, no flag: the case is missing in A", st, 1)
        st, _out = _run(tmp, dump, [], pairs, pairs, REQ)
        c.eq("B empty, A not, flag: the case is missing in B", st, 1)
        st, _out = _run(tmp, dump, json.loads(json.dumps(dump)), pairs, pairs, REQ)
        c.eq("control: one equal case each, flag: passes", st, 0)
    c.done()


def test_compare_sectionless_cases():
    """Under --require-match-pairs (the gate) a dump case that holds no key but "id" and "error" is a mismatch, once per
    case and side (key "<case>", "case in A holds no section"): two such cases compare equal leaf by leaf, so two dumps
    of them would compare nothing and pass. A case with one section is compared as before; a section that is null is
    still a section. Without the flag the rule does not apply (the dumps decide)."""
    c = Checker("compare.py sectionless cases (--require-match-pairs)")
    why_a, why_b = "case in A holds no section", "case in B holds no section"
    rep = compare.Report()
    n = compare.sectionless_cases([{"id": "R0001"}], [{"id": "R0001"}], rep)
    c.eq("id only on both sides: one per side", (n, rep.total, sorted(rep.by_key)), (2, 2, ["<case>"]))
    c.eq("id only on both sides: the examples", _examples(rep, "<case>"),
         [("R0001", ["id"], None, why_a), ("R0001", None, ["id"], why_b)])
    rep = compare.Report()
    compare.sectionless_cases([{"id": "R0001", "error": "e"}], [{"id": "R0001"}], rep)
    c.eq("id and error in A, id only in B", _examples(rep, "<case>"),
         [("R0001", ["id", "error"], None, why_a), ("R0001", None, ["id"], why_b)])
    rep = compare.Report()
    compare.sectionless_cases([{"id": 1}, {"id": 2, "ayanamsa": 24.0}, {"id": 3}],
                              [{"id": 1, "ayanamsa": 24.0}, {"id": 2, "ayanamsa": 24.0}, {"id": 3}], rep)
    c.eq("mixed: cases 1 (A) and 3 (both), in side then file order", [(e[0], e[3]) for e in _examples(rep, "<case>")],
         [(1, why_a), (3, why_a), (3, why_b)])
    for label, entry in (("one section", {"id": "R0001", "ayanamsa": 24.0}),
                         ("a null section", {"id": "R0001", "ayanamsa": None}),
                         ("an error and a section", {"id": "R0001", "error": "e", "bodies": {}})):
        rep = compare.Report()
        c.eq("control: %s is not sectionless" % label, compare.sectionless_cases([entry], [dict(entry)], rep), 0)
    pairs = [{"id": "XP:R0001+R0002", "match": {"total": 20}}]
    with tempfile.TemporaryDirectory() as tmp:
        st, out = _run(tmp, [{"id": "R0001"}], [{"id": "R0001"}], pairs, pairs, REQ)
        c.eq("id only on both sides, flag: fails", st, 1)
        c.eq("id only on both sides, flag: two leaf differences under <case>",
             ("MISMATCHES: 2 leaf differences in 1 key patterns" in out, "R0001  <case>: [\"id\"] vs null  (%s)" % why_a
              in out, "R0001  <case>: null vs [\"id\"]  (%s)" % why_b in out), (True, True, True))
        c.eq("id only on both sides, flag: the pair leg still compared", "match pairs: 1 pairs, 0 mismatches" in out,
             True)
        st, _out = _run(tmp, [{"id": "R0001"}], [{"id": "R0001"}], pairs, pairs)
        c.eq("id only on both sides, no flag: the dumps decide (nothing differs)", st, 0)
        one = [{"id": "R0001", "ayanamsa": 24.0}]
        st, out = _run(tmp, one, json.loads(json.dumps(one)), pairs, pairs, REQ)
        c.eq("one section on both sides, flag: passes", st, 0)
        c.eq("one section on both sides, flag: OK", "OK: no mismatches" in out, True)
        st, out = _run(tmp, one + [{"id": "R0002"}], one + [{"id": "R0002", "ayanamsa": 24.1}], pairs, pairs, REQ)
        c.eq("a second case id only in A, flag: fails", st, 1)
        c.eq("a second case id only in A: the missing section and the sectionless case",
             ("ayanamsa" in out, why_a in out, why_b in out), (True, True, False))
        st, out = _run(tmp, [{"id": "R0001", "error": "e"}], [{"id": "R0001", "error": "e"}], pairs, pairs, REQ)
        c.eq("id and error on both sides, flag: fails under error and <case>", (st, "error in A" in out, why_a in out,
                                                                                why_b in out), (1, True, True, True))
        rep_path = os.path.join(tmp, "report.json")
        st, _out = _run(tmp, [{"id": "R0001"}], [{"id": "R0001"}], pairs, pairs, REQ, "--json", rep_path)
        report = None
        if os.path.exists(rep_path):
            with open(rep_path) as f:
                report = json.load(f)
        c.eq("--json: the report holds <case> with its count and case", {k: (v["count"], v["cases"])
                                                                         for k, v in (report or {}).items()},
             {"<case>": (2, ["R0001"])})
    c.done()


def test_compare_null_sections():
    """Under --require-match-pairs (the gate) a top-level section that is null in the same case on both sides is a
    mismatch, once per section, case and side (key "<section>"; example id: the case id, value: the section's key on its
    side and null on the other, "section in A is null, as in B"; cases in A's order, then sections in A's key order,
    side A first). A runner writes null for a section that raises, so two runners that raised on the same case compare
    null against null there and nothing, whether in one case of many or in all. A section null on one side only is
    already a mismatch ("null vs value", flag or not), so the rule adds nothing there; cases are matched by id, not by
    position; "id" and "error" are not sections; a falsy value (0, false, "", [], {}) is not null. Without the flag the
    rule does not apply."""
    c = Checker("compare.py null sections (--require-match-pairs)")
    why_a, why_b = "section in A is null, as in B", "section in B is null, as in A"

    def same(d):
        """A deep copy: the other side holds equal cases."""
        return json.loads(json.dumps(d))

    r1 =[{"id": "R1", "ayanamsa": None, "bodies": None}]
    rep = compare.Report()
    n = compare.null_sections(r1, same(r1), rep)
    c.eq("two null sections in a one-case dump, both sides: one per section, case and side",
         (n, rep.total, sorted(rep.by_key)), (4, 4, ["<section>"]))
    c.eq("two null sections: the examples, sections in key order, side A first", _examples(rep, "<section>"),
         [("R1", "ayanamsa", None, why_a), ("R1", None, "ayanamsa", why_b), ("R1", "bodies", None, why_a),
          ("R1", None, "bodies", why_b)])
    # a section null in 1 of 3 cases on both sides (the case the previous rule, "null in every case that holds it",
    # compared as null against null and passed)
    for label, null_at in (("the first", 1), ("the middle", 2), ("the last", 3)):
        three = [{"id": i, "ayanamsa": 24.0 + i, "s": None if i == null_at else {"v": i}} for i in (1, 2, 3)]
        rep = compare.Report()
        n = compare.null_sections(three, same(three), rep)
        c.eq("null in %s of 3 cases on both sides: two, for that case" % label, (n, _examples(rep, "<section>")),
             (2, [(null_at, "s", None, why_a), (null_at, None, "s", why_b)]))
        c.eq("null in %s of 3 cases on both sides: compare_dumps alone finds nothing" % label,
             compare.compare_dumps(three, same(three)).total, 0)
    two_of_three = [{"id": 1, "s": None}, {"id": 2, "s": 2}, {"id": 3, "s": None}]
    rep = compare.Report()
    n = compare.null_sections(two_of_three, same(two_of_three), rep)
    c.eq("null in 2 of 3 cases on both sides: four, cases in order",
         (n, [(e[0], e[3]) for e in _examples(rep, "<section>")]),
         (4, [(1, why_a), (1, why_b), (3, why_a), (3, why_b)]))
    all_three = [{"id": i, "s": None} for i in (1, 2, 3)]
    rep = compare.Report()
    c.eq("null in all 3 cases on both sides: six (one per case and side)",
         (compare.null_sections(all_three, same(all_three), rep), len(rep.by_key["<section>"]["cases"])), (6, 3))
    rep = compare.Report()
    n = compare.null_sections([{"id": "R1", "error": "e", "s": None}], [{"id": "R1", "s": None}], rep)
    c.eq("null on both sides, an error in A: still counted (the error is the error rule's)", n, 2)
    rep = compare.Report()
    n = compare.null_sections([{"id": 1, "s": None}, {"id": 2, "s": 2}], [{"id": 2, "s": 2}, {"id": 1, "s": None}],
                              rep)
    c.eq("matched by id, not position: B lists the cases in the other order",
         (n, [e[0] for e in _examples(rep, "<section>")]), (2, [1, 1]))
    for label, a, want in (
            ("a repeated id in A, its last entry null", [{"id": 1, "s": 1}, {"id": 1, "s": None}], 2),
            ("a repeated id in A, its last entry a value", [{"id": 1, "s": None}, {"id": 1, "s": 1}], 0)):
        rep = compare.Report()
        c.eq("%s, null in B: the entry compare_dumps compares decides" % label,
             compare.null_sections(a, [{"id": 1, "s": None}], rep), want)
    rep = compare.Report()
    n = compare.null_sections([{"id": "R1", "a": None, "b": None, "c": 1}], [{"id": "R1", "c": 1, "b": None, "a": 7}],
                              rep)
    c.eq("several sections, null on both sides in one only (b)", (n, _examples(rep, "<section>")),
         (2, [("R1", "b", None, why_a), ("R1", None, "b", why_b)]))
    for label, a, b in (
            ("null in A, a value in B (null vs value)", [{"id": 1, "s": None}], [{"id": 1, "s": 1}]),
            ("a value in A, null in B (null vs value)", [{"id": 1, "s": 1}], [{"id": 1, "s": None}]),
            ("null in A, the key missing in B", [{"id": 1, "s": None, "t": 1}], [{"id": 1, "t": 1}]),
            ("null in A, the case missing in B", [{"id": 1, "t": 1}, {"id": 2, "s": None}], [{"id": 1, "t": 1}]),
            ("null in B, the case missing in A", [{"id": 1, "t": 1}], [{"id": 1, "t": 1}, {"id": 2, "s": None}]),
            ("null in different cases (1 in A, 2 in B)", [{"id": 1, "s": None}, {"id": 2, "s": 2}],
             [{"id": 1, "s": 1}, {"id": 2, "s": None}])):
        rep = compare.Report()
        c.eq("control: %s: no <section>" % label, compare.null_sections(a, b, rep), 0)
        c.eq("control: %s: compare_dumps reports it" % label, compare.compare_dumps(a, b).total > 0, True)
    for label, a in (("no null", [{"id": 1, "s": 24.0}, {"id": 2, "s": {"v": None}}]),
                     ("a null inside a section (not top-level)", [{"id": 1, "s": {"v": None, "w": [None]}}]),
                     ("error null (not a section)", [{"id": 1, "error": None, "s": 1}]),
                     ("falsy values 0, false, \"\", [], {} in every case",
                      [{"id": 1, "a": 0, "b": False, "c": "", "d": [], "e": {}},
                       {"id": 2, "a": 0, "b": False, "c": "", "d": [], "e": {}}]),
                     ("cases with no section (the <case> rule's)", [{"id": 1}, {"id": 2, "error": "e"}]),
                     ("no case (the <cases> rule's)", [])):
        rep = compare.Report()
        c.eq("control: %s: no <section>" % label, compare.null_sections(a, same(a), rep), 0)
    pairs = [{"id": "XP:R0001+R0002", "match": {"total": 20}}]
    with tempfile.TemporaryDirectory() as tmp:
        one_of_three = [{"id": "R0001", "ayanamsa": 24.0, "x-ext": {"v": 1}},
                        {"id": "R0002", "ayanamsa": 24.1, "x-ext": None},
                        {"id": "R0003", "ayanamsa": 24.2, "x-ext": {"v": 3}}]
        st, out = _run(tmp, one_of_three, same(one_of_three), pairs, pairs, REQ)
        c.eq("an extension null in 1 of 3 cases on both sides, flag: fails", st, 1)
        c.eq("null in 1 of 3 cases, flag: two leaf differences under <section>, the example lines",
             ("MISMATCHES: 2 leaf differences in 1 key patterns" in out,
              'R0002  <section>: "x-ext" vs null  (%s)' % why_a in out,
              'R0002  <section>: null vs "x-ext"  (%s)' % why_b in out, "R0001" in out, "R0003" in out),
             (True, True, True, False, False))
        c.eq("null in 1 of 3 cases, flag: the pair leg still compared", "match pairs: 1 pairs, 0 mismatches" in out,
             True)
        st, out = _run(tmp, one_of_three, same(one_of_three), pairs, pairs)
        c.eq("null in 1 of 3 cases, no flag: the dumps decide (nothing differs)", (st, "OK: no mismatches" in out),
             (0, True))
        st, out = _run(tmp, r1, same(r1), pairs, pairs, REQ)
        c.eq("two null sections, one case, flag: fails with four leaf differences",
             (st, "MISMATCHES: 4 leaf differences in 1 key patterns" in out,
              'R1  <section>: "bodies" vs null  (%s)' % why_a in out), (1, True, True))
        every = [{"id": "R0001", "ayanamsa": 24.0, "x-ext": None}, {"id": "R0002", "ayanamsa": 24.1, "x-ext": None}]
        st, out = _run(tmp, every, same(every), pairs, pairs, REQ)
        c.eq("an extension null in every case on both sides, flag: fails, four leaf differences in two cases",
             (st, "MISMATCHES: 4 leaf differences in 1 key patterns" in out), (1, True))
        one_sided = same(one_of_three)
        one_sided[1]["x-ext"] = {"v": 2}
        st, out = _run(tmp, one_of_three, one_sided, pairs, pairs, REQ)
        c.eq("null in A only (a value in B), flag: fails as null vs value, no <section>",
             (st, "null vs value" in out, "<section>" in out), (1, True, False))
        st, out = _run(tmp, one_of_three, one_sided, pairs, pairs)
        c.eq("null in A only, no flag: fails as null vs value", (st, "null vs value" in out), (1, True))
        full = same(one_sided)
        st, out = _run(tmp, full, same(full), pairs, pairs, REQ)
        c.eq("control: no null section, flag: passes", (st, "OK: no mismatches" in out), (0, True))
        rep_path = os.path.join(tmp, "report.json")
        st, _out = _run(tmp, one_of_three, same(one_of_three), pairs, pairs, REQ, "--json", rep_path)
        report = None
        if os.path.exists(rep_path):
            with open(rep_path) as f:
                report = json.load(f)
        c.eq("--json: the report holds <section> with its count and case",
             {k: (v["count"], v["cases"]) for k, v in (report or {}).items()},
             {"<section>": (2, ["R0002"])})
    c.done()
