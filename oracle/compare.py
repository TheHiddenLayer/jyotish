"""Cross-check diff of two canonical dumps (docs/ARCHITECTURE.md "Cross-check canonical dump").

Usage: python -I oracle/compare.py A.json B.json [--examples K] [--json report.json] [--stats] [--require-match-pairs]

A and B are JSON arrays of dump objects (oracle/dump.py and scripts/dump-ts.mjs) made from the SAME cases file. Both
runners fix SE's ΔT to the case's "delta_t" and use the canonical sunrise search of astro-core §6.2 (Review log 7),
so library-version noise (ΔT tables, rise_trans search-start dependence) is removed before comparison. The
tolerances below are therefore the plain contract values (docs/ARCHITECTURE.md) — never loosen them to absorb a
diff; a diff above them is a rule-logic difference. Cases are matched by "id", so an id that occurs more than once in
A or in B is a mismatch (key "<id>"): matching by id would keep only the last entry of that id and never compare the
others. Every leaf is compared with the contract tolerance for its key:

  longitudes (bodies.*.lon, As.lon, special_lagnas.*, upagrahas.*)   1e-6 deg, circular (359.9999999 ~ 0)
  ayanamsa, bodies.*.lat, bodies.*.speed                             1e-6 (shared SE; contract "longitudes" class)
  any key ending in "_jd" (dasha / panchanga / sunrise instants)     1e-5 day (~0.9 s)
    (also every "dashas-ext" instant: start_jd, end_jd, at_jd; see ARCHITECTURE "Extension: dashas-ext")
    (also every "panchanga-ext" instant: sunrise/kalam/hora/choghadiya/new-moon/sankranti *_jd; ARCHITECTURE
     "Extension: panchanga-ext" -- all its other leaves are ints/bools/strings/null, compared exactly)
  shadbala components (virupas)                                       0.01 virupa
  shadbala total_rupas                                                0.01/60 rupa (= 0.01 virupa)
  strength-ext: bhava_bala.houses[*].madhya, special_lagnas.sree/.pranapada   1e-6 deg, circular
  strength-ext: bhava_bala other floats, ishta_kashta                 0.01 virupa
  strength-ext: drishti_virupas                                       1e-6 virupa
  integers, booleans, strings, null                                   exact
  any other float                                                     1e-9 absolute
  extension keys (py/dump_registry.py EXT_KEYS)                       the owning module's TOLERANCE(path) hook, if it
    has one (it returns (tol, circular) or a number); otherwise the rules above ("_jd" 1e-5 day, else 1e-9). The
    contract keys above never consult a hook, so no hook can loosen them.

Structural differences (missing keys, extra keys, list lengths, null vs value, an "error" entry) are mismatches too.
An extension key of py/dump_registry.py OMIT_UNTIL_LANDED is left out of both dumps until its package lands it there
(docs/spec/redesign/IC.md §13), so it compares nothing; landed on one side only, it is "missing in A" or "missing in B".
Output: a per-key summary (key pattern with list indices folded to [*], mismatch count, cases affected, max |diff|),
then up to K examples per key. --stats also prints, for every numeric key pattern, the number of leaves compared and
the max |diff| including the in-tolerance ones (evidence of how far inside the tolerance the two sides agree).

Match pairs (docs/spec/compatibility.md §8.3, the gate leg of the §8.2 pair comparison): each dump runner also writes
the MatchResults of its case file's pair leg to the dump's match sidecar (match_sidecar: "x.json" -> "x.match.json").
When both sidecars exist they are compared after the dumps, pair by pair, by the §8.2 rule (compare_match_pairs:
warning "message" not compared, every other leaf exact or at 1e-9) and reported as "match pairs: N pairs, M
mismatches". One sidecar without the other is a mismatch, and so is a pair id that occurs more than once in a sidecar.
A case that carries dump_settings (a calc patch, or the BT6 trial offset of IC §11) is not plain and adds no pair to
the leg, so dumps of such cases alone (the ±1 ms trial cases of IC §12) are compared without --require-match-pairs.
A sidecar entry has the §8.3 shape {id, match} or {id, error}; one that carries neither an "error" nor a computed result
(a "match" object with a numeric "total", MatchResult.total of compatibility §7: not {id}, {id, match: null},
{id, match: {}} or {id, match: {warnings: []}}) is a mismatch (key "<entry>") on its side, flag or not, so a leg whose
entries hold no result cannot pass by comparing nothing. A "match" object without a "warnings" key is compared as it
is: the key missing on one side is a mismatch ("missing in A/B"), not an empty list.
An empty leg (neither sidecar, or two sidecars without a pair; e.g. a variant batch whose every case carries a calc
patch) is reported and, by default, leaves the verdict to the dumps. With --require-match-pairs (the gate's
cross-check, whose generated cases are plain) an empty leg is a mismatch ("<leg>"), so the pair comparison cannot drop
out of the gate unnoticed; two dumps without a case are a mismatch too ("<cases>"), so a gate whose runners both
wrote an empty dump cannot pass by comparing nothing; and so is a dump case that holds no key but "id" (and "error"),
once per case and side (key "<case>", "case in A holds no section"; sectionless_cases): two such cases compare equal
leaf by leaf, so a dump of them would compare nothing. A section that is null is still a section (key present), but a
section that is null in the same case on both sides is a mismatch, once per section, case and side (key "<section>",
"section in A is null, as in B"; null_sections): a runner writes null for a section that raises, so two runners that
raised on the same case, in one case or in all, would compare null against null there and compare nothing. A section
null on one side only is a mismatch without the flag too ("null vs value").

Input errors (exit 2, nothing compared): a dump that is not a JSON array; a dump entry that is not a JSON object, or
whose "id" is not a string or an integer (a missing id included; matching by id needs one); a sidecar that is not a
JSON array; a sidecar entry that is not a JSON object, or whose "id" is not a string (§8.3 "Files": pair ids are
strings, "MP-001", "XP:R0001+R0002"), or whose "match" object has a "warnings" value that is not a list of JSON objects
(the §8.2 rule compares each warning without its "message", MatchResult.warnings: ChartWarning[]). The message names
the entry and gives the offending value in JSON (an id 1.0 reads "1.0", not "1").
Usage errors (exit 2, a reason and the usage line on stderr, nothing read; parse_args): not exactly two dump paths; an
option that is not one of the four above (a misspelling, or "--examples=3"); an option given twice; --examples without
a non-negative decimal integer (ASCII digits only, so not "x", "-1", "3.5" or "1_0"); --json without a value, with an
empty one, or with one that begins with "--" (e.g. "--json --require-match-pairs", which would otherwise drop the
gate's flag). A JSON report that cannot be written is exit 2 too, after the summary.
Exit status: 0 = no mismatches, 1 = mismatches (dumps or match pairs), 2 = usage / input error.
"""

import importlib
import json
import math
import os
import sys
from collections import OrderedDict

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "py"))  # python -I does not add the script directory
dump_registry = importlib.import_module("dump_registry")  # from oracle/py, on the path only after the insert above

LON_TOL = 1e-6
JD_TOL = 1e-5
VIRUPA_TOL = 0.01
FLOAT_TOL = 1e-9

_LON_SECTIONS = ("special_lagnas", "upagrahas")


def _norm(x):
    r = math.fmod(x, 360.0)
    return r + 360.0 if r < 0 else r


def circular_diff(a, b):
    """|a - b| on the circle, in [0, 180]."""
    d = abs(_norm(a) - _norm(b))
    return 360.0 - d if d > 180.0 else d


_HOOKS = {}


def _tolerance_hook(head):
    """The TOLERANCE(path) hook of the module owning extension key `head`, or None (cached per head)."""
    if head not in _HOOKS:
        hook = None
        if head in dump_registry.EXT_KEYS:
            for mod_name, _fn in dump_registry.EXTERNAL.get(head, []):
                try:
                    mod = importlib.import_module(mod_name)
                except Exception:  # missing or broken module: the default rules apply
                    continue
                cand = getattr(mod, "TOLERANCE", None)
                if callable(cand):
                    hook = cand
                    break
        _HOOKS[head] = hook
    return _HOOKS[head]


def _hook_tolerance(hook, path):
    t = hook(path)
    tol, circ = (t if isinstance(t, tuple) else (t, False))
    if not (isinstance(tol, (int, float)) and not isinstance(tol, bool) and math.isfinite(tol) and tol >= 0):
        raise ValueError("TOLERANCE hook returned %r for %r" % (t, path))
    return float(tol), bool(circ)


def tolerance(path):
    """(tolerance, circular) for a leaf path like ['bodies', 'Su', 'lon']."""
    last = path[-1] if path else ""
    head = path[0] if path else ""
    hook = _tolerance_hook(head)
    if hook is not None:
        return _hook_tolerance(hook, path)
    if isinstance(last, str) and last.endswith("_jd"):
        return JD_TOL, False
    if head in _LON_SECTIONS:
        return LON_TOL, True
    if head == "bodies":
        return LON_TOL, last == "lon"
    if head == "ayanamsa":
        return LON_TOL, False
    if head == "shadbala":
        return (VIRUPA_TOL / 60.0 if last == "total_rupas" else VIRUPA_TOL), False
    if head == "strength-ext":
        return _strength_ext_tolerance(path)
    return FLOAT_TOL, False


# ARCHITECTURE "Extension: strength-ext" tolerance table (by sub-section and leaf name)
STRENGTH_EXT_DRISHTI_TOL = 1e-6   # virupas; pure formula of identical longitudes


def _strength_ext_tolerance(path):
    sub = path[1] if len(path) > 1 else ""
    last = path[-1]
    if sub == "bhava_bala":
        return (LON_TOL, True) if last == "madhya" else (VIRUPA_TOL, False)
    if sub == "ishta_kashta":
        return VIRUPA_TOL, False
    if sub == "drishti_virupas":
        return STRENGTH_EXT_DRISHTI_TOL, False
    if sub == "special_lagnas":
        return LON_TOL, True   # sree, pranapada (varnada is an integer -> exact)
    return FLOAT_TOL, False    # vimshopaka (and any other float)


def pattern(path):
    return ".".join("[*]" if isinstance(p, int) else str(p) for p in path).replace(".[*]", "[*]")


class Report:
    def __init__(self):
        self.by_key = OrderedDict()  # pattern -> {count, cases:set, max_diff, examples:[]}
        self.stats = OrderedDict()  # numeric pattern -> [leaves compared, max |diff| (incl. in tolerance)]

    def seen(self, path, diff, exact=False):
        st = self.stats.setdefault(pattern(path), [0, 0.0, exact])
        st[0] += 1
        if diff > st[1]:
            st[1] = diff

    def add(self, case_id, path, a, b, diff, why):
        k = pattern(path) if path else "(case)"
        e = self.by_key.setdefault(k, {"count": 0, "cases": set(), "max_diff": None, "examples": []})
        e["count"] += 1
        e["cases"].add(case_id)
        if diff is not None and (e["max_diff"] is None or diff > e["max_diff"]):
            e["max_diff"] = diff
        e["examples"].append({"id": case_id, "path": ".".join(str(p) for p in path), "a": a, "b": b,
                              "diff": diff, "why": why})

    @property
    def total(self):
        return sum(e["count"] for e in self.by_key.values())


def _is_num(x):
    return isinstance(x, (int, float)) and not isinstance(x, bool)


def compare_values(case_id, path, a, b, rep):
    if isinstance(a, dict) and isinstance(b, dict):
        for k in a:
            if k not in b:
                rep.add(case_id, path + [k], a[k], "<missing>", None, "missing in B")
            else:
                compare_values(case_id, path + [k], a[k], b[k], rep)
        for k in b:
            if k not in a:
                rep.add(case_id, path + [k], "<missing>", b[k], None, "missing in A")
        return
    if isinstance(a, list) and isinstance(b, list):
        if len(a) != len(b):
            rep.add(case_id, path + ["<len>"], len(a), len(b), abs(len(a) - len(b)), "list length")
        for i in range(min(len(a), len(b))):
            compare_values(case_id, path + [i], a[i], b[i], rep)
        return
    if a is None or b is None:
        if not (a is None and b is None):
            rep.add(case_id, path, a, b, None, "null vs value")
        return
    if isinstance(a, bool) or isinstance(b, bool) or isinstance(a, str) or isinstance(b, str):
        if a != b:
            rep.add(case_id, path, a, b, None, "exact")
        return
    if _is_num(a) and _is_num(b):
        if isinstance(a, int) and isinstance(b, int):
            rep.seen(path, abs(a - b), exact=True)
            if a != b:
                rep.add(case_id, path, a, b, abs(a - b), "integer")
            return
        if not (math.isfinite(a) and math.isfinite(b)):
            if not (a == b or (math.isnan(a) and math.isnan(b))):
                rep.add(case_id, path, a, b, None, "non-finite")
            return
        tol, circ = tolerance(path)
        d = circular_diff(a, b) if circ else abs(a - b)
        rep.seen(path, d)
        if d > tol:
            rep.add(case_id, path, a, b, d, "tol %g" % tol)
        return
    if type(a) is not type(b):
        rep.add(case_id, path, a, b, None, "type %s vs %s" % (type(a).__name__, type(b).__name__))


def _repeated_ids(entries):
    """[(id, count)] of the ids that occur more than once in a list of entries (dump cases or pair entries), in
    first-seen order."""
    counts = OrderedDict()
    for e in entries:
        cid = e.get("id")
        counts[cid] = counts.get(cid, 0) + 1
    return [(cid, n) for cid, n in counts.items() if n > 1]


def compare_dumps(A, B, what="case"):
    """Compare two lists of {id, ...} entries matched by id (the dump cases; compare_match_pairs passes the pair
    entries with what="pair"). An id that occurs more than once in A or in B is a mismatch under the key "<id>", once
    per repeated id and side: matching by id keeps only the last entry of that id, so the others would never be
    compared. Returns a Report."""
    rep = Report()
    for side, entries in (("A", A), ("B", B)):
        for cid, n in _repeated_ids(entries):
            rep.add(cid, ["<id>"], n if side == "A" else None, n if side == "B" else None, None,
                    "%s id occurs %d times in %s" % (what, n, side))
    ia = OrderedDict((d.get("id"), d) for d in A)
    ib = OrderedDict((d.get("id"), d) for d in B)
    for cid, da in ia.items():
        db = ib.get(cid)
        if db is None:
            rep.add(cid, ["<case>"], "present", "<missing>", None, "case missing in B")
            continue
        for side, d in (("A", da), ("B", db)):
            if "error" in d:
                rep.add(cid, ["error"], d["error"] if side == "A" else None, d["error"] if side == "B" else None,
                        None, "error in %s" % side)
        compare_values(cid, [], {k: v for k, v in da.items() if k not in ("id", "error")},
                       {k: v for k, v in db.items() if k not in ("id", "error")}, rep)
    for cid in ib:
        if cid not in ia:
            rep.add(cid, ["<case>"], "<missing>", "present", None, "case missing in A")
    return rep


CASE_META_KEYS = ("id", "error")  # the keys of a dump case that are not sections


def sectionless_cases(A, B, rep):
    """--require-match-pairs (the gate): add to `rep` one mismatch per dump case, on each side, that holds no key other
    than "id" and "error" (key "<case>", example values: the case's keys on its side, None on the other). Two such
    cases compare equal leaf by leaf, so without this rule a dump of them would compare nothing and pass. A section
    whose value is null is still a section: the key is present, and the dumps' own null rules apply to it. Returns the
    number of mismatches added."""
    n = 0
    for side, entries in (("A", A), ("B", B)):
        for e in entries:
            if all(k in CASE_META_KEYS for k in e):
                keys = list(e)
                rep.add(e.get("id"), ["<case>"], keys if side == "A" else None, keys if side == "B" else None, None,
                        "case in %s holds no section" % side)
                n += 1
    return n


def null_sections(A, B, rep):
    """--require-match-pairs (the gate): add to `rep` one mismatch per section, case and side for every case in which a
    top-level section (a key other than "id" and "error") is null on both sides (key "<section>"; example id: the case
    id, values: the section's key on its side, None on the other; cases in A's order, then sections in A's key order,
    side A first). A runner writes null for a section that raises (scripts/dump-ts.mjs, oracle/dump.py), and no section
    of the gate's cases is null by its contract (plain cases at latitudes -60 to 66 deg, oracle/gen_cases.py; the one
    top-level section a contract can null, "shadbala", is null only on a Vedic day without a usable sunrise, strength
    B3.0, which the default sunrise never gives there), so two runners that raised on the same case would compare null
    against null there and compare nothing, whether they raised in one case or in all. A section null on one side
    only is already a mismatch ("null vs value", or "missing in A/B"), and so is a case on one side only. Cases are
    matched by id as compare_dumps matches them (the last entry of a repeated id; the repeat is the "<id>" rule's),
    and a case that holds no section at all is the "<case>" rule's. Returns the number of mismatches added."""
    n = 0
    ib = OrderedDict((d.get("id"), d) for d in B)
    for cid, da in OrderedDict((d.get("id"), d) for d in A).items():
        db = ib.get(cid)
        if db is None:
            continue
        for k, v in da.items():
            if k in CASE_META_KEYS or v is not None or k not in db or db[k] is not None:
                continue
            for side, other in (("A", "B"), ("B", "A")):
                rep.add(cid, ["<section>"], k if side == "A" else None, k if side == "B" else None, None,
                        "section in %s is null, as in %s" % (side, other))
                n += 1
    return n


def match_sidecar(path):
    """compatibility §8.3: the match sidecar of a dump output path (a final ".json" becomes ".match.json", else
    ".match.json" is appended). oracle/dump.py and scripts/dump-ts.mjs write it; main() reads it."""
    return path[:-len(".json")] + ".match.json" if path.endswith(".json") else path + ".match.json"


def _strip_messages(entries):
    """The entries with each warning's "message" removed (the §8.2 rule does not compare it). A "match" object without
    a "warnings" key is left without one, so a key missing on one side stays a mismatch. warnings_input_error must
    accept the entries first."""
    out = []
    for e in entries:
        e = dict(e)
        m = e.get("match")
        if isinstance(m, dict) and "warnings" in m:
            m = dict(m)
            m["warnings"] = [{k: v for k, v in w.items() if k != "message"} for w in m["warnings"]]
            e["match"] = m
        out.append(e)
    return out


def uncomputed_entry(entry):
    """True for a pair entry that carries neither an "error" nor a computed result: a "match" object with a numeric
    "total" (MatchResult.total, compatibility §7; a JSON boolean is not a number here). A match object that holds only
    warnings, or anything else without a total, is not a result."""
    m = entry.get("match")
    return "error" not in entry and not (isinstance(m, dict) and _is_num(m.get("total")))


def compare_match_pairs(a, b):
    """compatibility §8.2 (and §8.3) comparison of two [{id, match} | {id, error}] files: pairs matched by id, every
    field exact (strings, integers, booleans, list order) and floats (moonLon, boundaryLon, arcmin, profiles.*.lon)
    at 1e-9; a warning's "message" is not compared. An id that occurs more than once in either file is a mismatch
    (key "<id>", by compare_dumps): matching by id would otherwise keep only one of its entries and never compare the
    others. An entry with neither an "error" nor a computed result (uncomputed_entry: a "match" object with a numeric
    "total") is a mismatch (key "<entry>", once per entry and side): two such entries compare equal, so a leg of them
    would compare nothing. Raises ValueError, naming the side and the entry, when an entry's match.warnings is not a
    list of objects (warnings_input_error; main() refuses such a sidecar with exit 2 before it gets here). Returns a
    Report."""
    for side, entries in (("A", a), ("B", b)):
        bad = warnings_input_error(entries)
        if bad is not None:
            raise ValueError("match pairs %s: %s" % (side, bad))
    rep = compare_dumps(_strip_messages(a), _strip_messages(b), what="pair")
    for side, entries in (("A", a), ("B", b)):
        for e in entries:
            if uncomputed_entry(e):
                got = e.get("match", "<missing>")
                rep.add(e.get("id"), ["<entry>"], got if side == "A" else None, got if side == "B" else None, None,
                        "pair entry in %s has neither a result nor an error" % side)
    return rep


DUMP_ID_TYPES = ((str, int), "a string or integer")  # dump case ids ("R0001", ...)
PAIR_ID_TYPES = ((str,), "a string")  # sidecar pair ids (compatibility §8.3 "Files": "MP-001", "XP:R0001+R0002")


def entry_input_error(entries, id_types):
    """None when every entry is a JSON object whose "id" is of `id_types` (DUMP_ID_TYPES or PAIR_ID_TYPES; a JSON
    boolean is not an integer here), else a sentence naming the first entry that is not. compare.py matches entries by
    id, so an entry without a usable id cannot be compared; main() makes it an input error (exit 2)."""
    types, words = id_types
    for i, e in enumerate(entries):
        if not isinstance(e, dict):
            return "entry %d is not a JSON object (%s, %s)" % (i, _json_text(e), _json_kind(e))
        cid = e.get("id")
        if isinstance(cid, bool) or not isinstance(cid, types):
            got = "no id" if "id" not in e else "id %s (%s)" % (_json_text(cid), _json_kind(cid))
            return "entry %d has %s; its id must be %s" % (i, got, words)
    return None


def warnings_input_error(entries):
    """None when, in every pair entry that is a JSON object whose "match" is an object with a "warnings" key, that
    value is a list of JSON objects (MatchResult.warnings: ChartWarning[], compatibility §7); else a sentence naming the
    first entry whose is not. The §8.2 rule compares each warning without its "message", which needs an object."""
    for i, e in enumerate(entries):
        m = e.get("match") if isinstance(e, dict) else None
        if not (isinstance(m, dict) and "warnings" in m):
            continue
        w = m["warnings"]
        if not isinstance(w, list):
            return "entry %d (id %s): match.warnings must be a list of objects, not %s (%s)" % (
                i, _json_text(e.get("id")), _json_text(w), _json_kind(w))
        for j, x in enumerate(w):
            if not isinstance(x, dict):
                return "entry %d (id %s): match.warnings must be a list of objects; its item %d is %s (%s)" % (
                    i, _json_text(e.get("id")), j, _json_text(x), _json_kind(x))
    return None


def _json_text(x):
    """x as JSON text (so a float id 1.0 reads 1.0, unlike _fmt's %.10g), cut to 80 characters."""
    s = json.dumps(x)
    return s if len(s) <= 80 else s[:77] + "..."


def _json_kind(x):
    """The JSON type of x in words, for the input-error messages."""
    if x is None:
        return "null"
    if isinstance(x, bool):
        return "a boolean"
    if isinstance(x, int):
        return "an integer"
    if isinstance(x, float):
        return "a number with a fraction or an exponent"
    if isinstance(x, str):
        return "a string"
    if isinstance(x, list):
        return "an array"
    return "an object"


def _load_match_sidecars(a_path, b_path):
    """(MA, MB, note): both sidecars' entries, or None for both with a note saying why they are not compared; a
    sidecar present on one side only gives entries [] for the other, so every pair counts as missing there."""
    sa, sb = match_sidecar(a_path), match_sidecar(b_path)
    ea, eb = os.path.exists(sa), os.path.exists(sb)
    if not ea and not eb:
        return None, None, "match pairs: no match sidecar on either side (empty leg), not compared"
    out = []
    for p, e in ((sa, ea), (sb, eb)):
        if not e:
            out.append([])
            continue
        with open(p) as f:
            d = json.load(f)
        if not isinstance(d, list):
            raise ValueError("%s is not a JSON array of pair entries" % p)
        bad = entry_input_error(d, PAIR_ID_TYPES) or warnings_input_error(d)
        if bad is not None:
            raise ValueError("%s: %s" % (p, bad))
        out.append(d)
    note = None if ea and eb else "match pairs: sidecar %s is missing" % (sb if ea else sa)
    return out[0], out[1], note


def _fmt(x):
    if isinstance(x, float):
        return "%.10g" % x
    s = json.dumps(x)
    return s if len(s) <= 80 else s[:77] + "..."


def print_stats(rep, out=sys.stdout):
    out.write("%-44s %8s %14s %10s\n" % ("numeric key (all leaves)", "leaves", "max|diff|", "tolerance"))
    for k, (n, md, exact) in sorted(rep.stats.items()):
        tol = "exact" if exact else "%g" % tolerance(k.replace("[*]", ".0").split("."))[0]
        out.write("%-44s %8d %14.4g %10s\n" % (k, n, md, tol))
    out.write("\n")


def print_report(rep, n_cases, a_name, b_name, examples, out=sys.stdout):
    out.write("cross-check: A=%s  B=%s  cases=%d\n" % (a_name, b_name, n_cases))
    if rep.total == 0:
        out.write("OK: no mismatches\n")
        return
    out.write("MISMATCHES: %d leaf differences in %d key patterns\n\n" % (rep.total, len(rep.by_key)))
    out.write("%-44s %8s %7s %14s\n" % ("key", "count", "cases", "max|diff|"))
    for k, e in sorted(rep.by_key.items(), key=lambda kv: (-len(kv[1]["cases"]), kv[0])):
        md = "-" if e["max_diff"] is None else "%.4g" % e["max_diff"]
        out.write("%-44s %8d %7d %14s\n" % (k, e["count"], len(e["cases"]), md))
    out.write("\nexamples (A vs B):\n")
    for k, e in rep.by_key.items():
        out.write("  %s\n" % k)
        for ex in e["examples"][:examples]:
            d = "" if ex["diff"] is None else "  |diff|=%.4g" % ex["diff"]
            out.write("    %s  %s: %s vs %s  (%s)%s\n" % (ex["id"], ex["path"], _fmt(ex["a"]), _fmt(ex["b"]),
                                                       ex["why"], d))


USAGE = ("usage: compare.py A.json B.json [--examples K] [--json report.json] [--stats]"
         " [--require-match-pairs]\n")
_FLAGS = ("--stats", "--require-match-pairs")
_VALUED = ("--examples", "--json")


class UsageError(ValueError):
    """A malformed command line (parse_args); main() writes its reason and the usage line and returns 2."""


def _is_count(s):
    """True for a non-negative decimal integer written in ASCII digits only (int() alone would also take " 3", "+3",
    "1_0" and other Unicode digits)."""
    return len(s) > 0 and all("0" <= ch <= "9" for ch in s)


def parse_args(args):
    """(paths, opts) of a command line without the program name, read left to right: opts = {"examples": int,
    "json": path | None, "stats": bool, "require_pairs": bool}. Raises UsageError for anything the usage line does not
    allow (the docstring's "Usage errors")."""
    opts = {"examples": 3, "json": None, "stats": False, "require_pairs": False}
    seen, paths, i = set(), [], 0
    while i < len(args):
        a = args[i]
        i += 1
        if not a.startswith("--"):
            paths.append(a)
            continue
        if a not in _FLAGS + _VALUED:
            raise UsageError("unknown option %s" % a)
        if a in seen:
            raise UsageError("option %s given twice" % a)
        seen.add(a)
        if a == "--stats":
            opts["stats"] = True
        elif a == "--require-match-pairs":
            opts["require_pairs"] = True
        elif i >= len(args) or args[i] == "" or args[i].startswith("--"):
            raise UsageError("%s needs a value" % a)
        else:
            v = args[i]
            i += 1
            if a == "--examples":
                if not _is_count(v):
                    raise UsageError("--examples needs a non-negative integer, not %s" % json.dumps(v))
                opts["examples"] = int(v)
            else:
                opts["json"] = v
    if len(paths) != 2:
        raise UsageError("expected two dump paths, got %d" % len(paths))
    return paths, opts


def main(argv):
    try:
        args, opts = parse_args(list(argv[1:]))
    except UsageError as e:
        sys.stderr.write("compare.py: %s\n%s" % (e, USAGE))
        return 2
    examples, json_out, stats, require_pairs = opts["examples"], opts["json"], opts["stats"], opts["require_pairs"]
    try:
        with open(args[0]) as f:
            A = json.load(f)
        with open(args[1]) as f:
            B = json.load(f)
    except (OSError, ValueError) as e:
        sys.stderr.write("cannot read dumps: %s\n" % e)
        return 2
    if not isinstance(A, list) or not isinstance(B, list):
        sys.stderr.write("each dump must be a JSON array of case objects\n")
        return 2
    for path, dump in ((args[0], A), (args[1], B)):
        bad = entry_input_error(dump, DUMP_ID_TYPES)
        if bad is not None:
            sys.stderr.write("cannot compare dumps: %s: %s\n" % (path, bad))
            return 2
    try:
        MA, MB, mnote = _load_match_sidecars(args[0], args[1])
    except (OSError, ValueError) as e:
        sys.stderr.write("cannot read match sidecars: %s\n" % e)
        return 2
    rep = compare_dumps(A, B)
    if require_pairs:
        if not A and not B:
            rep.add("<dumps>", ["<cases>"], 0, 0, None, "empty dumps: no case on either side (--require-match-pairs)")
        sectionless_cases(A, B, rep)
        null_sections(A, B, rep)
    if stats:
        print_stats(rep)
    print_report(rep, len({d.get("id") for d in A} | {d.get("id") for d in B}), args[0], args[1], examples)
    mrep = None
    if MA is not None:
        mrep = compare_match_pairs(MA, MB)
        if mnote is not None:
            mrep.add("<leg>", ["<sidecar>"], len(MA), len(MB), None, mnote)
        n_pairs = len({d.get("id") for d in MA} | {d.get("id") for d in MB})
        if require_pairs and n_pairs == 0 and mnote is None:
            mrep.add("<leg>", ["<leg>"], 0, 0, None,
                     "empty leg: both sidecars hold no pair (--require-match-pairs)")
    elif require_pairs:
        sys.stdout.write(mnote + "\n")
        mrep = Report()
        mrep.add("<leg>", ["<leg>"], "<missing>", "<missing>", None,
                 "empty leg: no match sidecar on either side (--require-match-pairs)")
        n_pairs = 0
    else:
        sys.stdout.write(mnote + "\n")
    if mrep is not None:
        if stats:
            print_stats(mrep)
        sys.stdout.write("match pairs (compatibility §8.3): A=%s  B=%s\n"
                         % (match_sidecar(args[0]), match_sidecar(args[1])))
        sys.stdout.write("match pairs: %d pairs, %d mismatches\n" % (n_pairs, mrep.total))
        if mrep.total:
            print_report(mrep, n_pairs, match_sidecar(args[0]), match_sidecar(args[1]), examples)
    if json_out:
        report = {k: {"count": e["count"], "cases": sorted(str(c) for c in e["cases"]),
                      "max_diff": e["max_diff"], "examples": e["examples"]}
                  for k, e in rep.by_key.items()}
        for k, e in (mrep.by_key.items() if mrep is not None else []):
            report["match-pairs:" + k] = {"count": e["count"], "cases": sorted(str(c) for c in e["cases"]),
                                          "max_diff": e["max_diff"], "examples": e["examples"]}
        try:
            with open(json_out, "w") as f:
                json.dump(report, f, indent=1, default=str)
        except OSError as e:
            sys.stderr.write("cannot write the JSON report: %s\n" % e)
            return 2
    return 0 if rep.total == 0 and (mrep is None or mrep.total == 0) else 1


if __name__ == "__main__":
    sys.exit(main(sys.argv))
