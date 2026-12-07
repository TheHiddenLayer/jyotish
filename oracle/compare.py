"""Cross-check diff of two canonical dumps (docs/ARCHITECTURE.md "Cross-check canonical dump").

Usage: python -I oracle/compare.py A.json B.json [--examples K] [--json report.json] [--stats]

A and B are JSON arrays of dump objects (oracle/dump.py and scripts/dump-ts.mjs) made from the SAME cases file. Both
runners fix SE's ΔT to the case's "delta_t" and use the canonical sunrise search of astro-core §6.2 (Review log 7),
so library-version noise (ΔT tables, rise_trans search-start dependence) is removed before comparison. The
tolerances below are therefore the plain contract values (docs/ARCHITECTURE.md) — never loosen them to absorb a
diff; a diff above them is a rule-logic difference. Cases are matched by "id"; every leaf is compared with the
contract tolerance for its key:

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

Structural differences (missing keys, extra keys, list lengths, null vs value, an "error" entry) are mismatches too.
Output: a per-key summary (key pattern with list indices folded to [*], mismatch count, cases affected, max |diff|),
then up to K examples per key. --stats also prints, for every numeric key pattern, the number of leaves compared and
the max |diff| including the in-tolerance ones (evidence of how far inside the tolerance the two sides agree).
Exit status: 0 = no mismatches, 1 = mismatches, 2 = usage / input error.
"""

import json
import math
import re
import sys
from collections import OrderedDict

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


def tolerance(path):
    """(tolerance, circular) for a leaf path like ['bodies', 'Su', 'lon']."""
    last = path[-1] if path else ""
    head = path[0] if path else ""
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


def compare_dumps(A, B):
    rep = Report()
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


def main(argv):
    args = list(argv[1:])
    examples, json_out, stats = 3, None, False
    if "--stats" in args:
        args.remove("--stats")
        stats = True
    if "--examples" in args:
        k = args.index("--examples")
        examples = int(args[k + 1])
        del args[k:k + 2]
    if "--json" in args:
        k = args.index("--json")
        json_out = args[k + 1]
        del args[k:k + 2]
    if len(args) != 2:
        sys.stderr.write("usage: compare.py A.json B.json [--examples K] [--json report.json] [--stats]\n")
        return 2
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
    rep = compare_dumps(A, B)
    if stats:
        print_stats(rep)
    print_report(rep, len({d.get("id") for d in A} | {d.get("id") for d in B}), args[0], args[1], examples)
    if json_out:
        with open(json_out, "w") as f:
            json.dump({k: {"count": e["count"], "cases": sorted(str(c) for c in e["cases"]),
                           "max_diff": e["max_diff"], "examples": e["examples"]}
                       for k, e in rep.by_key.items()}, f, indent=1, default=str)
    return 0 if rep.total == 0 else 1


if __name__ == "__main__":
    sys.exit(main(sys.argv))
