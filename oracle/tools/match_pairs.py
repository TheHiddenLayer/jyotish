"""Command line of the CM §8.2 pair runner (docs/spec/compatibility.md §8.2): the oracle side of the pair cross-check.

    python -I oracle/tools/match_pairs.py pairs PAIRS.json OUT.json
        MatchResult of every pair of PAIRS.json: [{"id", "match"} | {"id", "error"}] (oracle/py/matching.py run_pairs);
        exit 1 when a pair raised.
    python -I oracle/tools/match_pairs.py compare A.json B.json
        CM §8.2 comparison of two such files (message not compared; floats 1e-9); exit 1 on a mismatch.
    python -I oracle/tools/match_pairs.py gen-pairs OUT.json [--seed S] [--pool N]
        writes the pair file (CM §8.2): a gen_cases.py pool, MP-001 … MP-200 chosen by property, MP-201 … the
        unknown-time plan (matching.UNKNOWN_PAIR_PLAN).

The rules live in oracle/py/matching.py; this script only reads the arguments and the files. `python -I` puts neither
the script's directory nor oracle/py on sys.path, so main() adds oracle/py (the rule modules) and oracle/ (compare.py,
gen_cases.py) and imports them through importlib.
"""

import importlib
import json
import os
import sys

ORACLE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def main(argv):
    for d in (ORACLE, os.path.join(ORACLE, "py")):
        if d not in sys.path:
            sys.path.insert(0, d)
    matching = importlib.import_module("matching")
    if len(argv) >= 4 and argv[1] == "pairs":
        with open(argv[2]) as f:
            doc = json.load(f)
        res = matching.run_pairs(doc)
        with open(argv[3], "w") as f:
            json.dump(res, f, indent=1, ensure_ascii=False)
        errors = [r for r in res if "error" in r]
        for r in errors:
            sys.stderr.write("[matching] %s: %s\n" % (r["id"], r["error"]))
        return 1 if errors else 0
    if len(argv) >= 4 and argv[1] == "compare":
        with open(argv[2]) as f:
            a = json.load(f)
        with open(argv[3]) as f:
            b = json.load(f)
        rep = matching.compare_pair_results(a, b)
        sys.stdout.write("match pairs: %d mismatches\n" % rep.total)
        for key, e in rep.by_key.items():
            sys.stdout.write("  %s: %d (e.g. %s)\n" % (key, e["count"], e["examples"][:2]))
        return 1 if rep.total else 0
    if len(argv) >= 3 and argv[1] == "gen-pairs":
        args = argv[2:]
        seed, pool_n = matching.PAIR_SEED, matching.POOL_SIZE
        if "--seed" in args:
            k = args.index("--seed")
            seed = int(args[k + 1])
            del args[k:k + 2]
        if "--pool" in args:
            k = args.index("--pool")
            pool_n = int(args[k + 1])
            del args[k:k + 2]
        gen_cases = importlib.import_module("gen_cases")  # oracle/gen_cases.py
        pool = gen_cases.generate(pool_n, seed=seed)
        doc = matching.pairs_document(pool, seed, gen_cases.sweph_delta_t)
        with open(args[0], "w") as f:
            json.dump(doc, f, indent=1, ensure_ascii=False)
            f.write("\n")
        return 0
    sys.stderr.write(__doc__)
    return 2


if __name__ == "__main__":
    sys.exit(main(sys.argv))
