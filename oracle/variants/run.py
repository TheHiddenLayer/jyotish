"""Variant sweep of the cross-check (docs/ARCHITECTURE.md "Variant sweeps"; plan PF §0.3).

Usage: python -I oracle/variants/run.py [variant.json ...] [--cases N] [--seed S] [--out DIR]

A variant file (oracle/variants/<unit>.json, owned by the unit's package) is
    { "sections": ["graha-ext", ...], "patches": [ {CalcSettings patch}, ... ] }
"sections" names the dump keys the unit's oracle implements for these patches (omit it to compare every key); each
must be a key of py/dump_registry.py KEY_ORDER other than "id", named once. With no file arguments every
oracle/variants/*.json is swept.

For each file: N cases (default 100) from gen_cases.py (seed S, default 4242) are repeated once per patch, with the id
suffixed "#p<i>" and the patch in dump_settings.calc, in one batch; the TypeScript dump (scripts/dump-ts.mjs) and the
oracle dump (dump.py) are made from that batch and compared on the named sections with compare.py's tolerances.

Never a silent pass:
- a section whose oracle module does not implement a patch leaf is null on the oracle side (py/dump_settings.py), so
  an unimplemented variant shows up as mismatches;
- every compared section must have been computed on the TypeScript side: a named section (without "sections": every
  contract key, "ayanamsa" .. "dashas-ext") that is null or missing in a TypeScript case without an "error" (a stub, or
  a section that threw and became null), or a batch in which every TypeScript case is an error, fails the file. Two
  nulls never compare equal here.
Exit status: 0 = no mismatches and no uncomputed sections in any file, 1 = mismatches or uncomputed sections, 2 = usage
or run error.
"""

import glob
import importlib
import json
import os
import subprocess
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
ORACLE = os.path.dirname(HERE)
ROOT = os.path.dirname(ORACLE)
sys.path.insert(0, ORACLE)
sys.path.insert(0, os.path.join(ORACLE, "py"))
# found only after the inserts above (python -I adds no script directory), so imported through importlib
compare = importlib.import_module("compare")
dump_registry = importlib.import_module("dump_registry")

# The keys a variant file may name, and the ones checked when it names none (the contract keys; the extension keys are
# null until their units land, so a file that sweeps one names it).
SECTION_KEYS = [k for k in dump_registry.KEY_ORDER if k != "id"]
CONTRACT_KEYS = [k for k in SECTION_KEYS if k not in dump_registry.EXT_KEYS]


def load_variant(path):
    """{"sections": [...] | None, "patches": [...]} from a variant file (validated)."""
    with open(path) as f:
        v = json.load(f)
    if not isinstance(v, dict) or not isinstance(v.get("patches"), list) or not v["patches"]:
        raise ValueError("%s: needs a non-empty \"patches\" list" % path)
    for i, p in enumerate(v["patches"]):
        if not isinstance(p, dict) or not p:
            raise ValueError("%s: patch #%d must be a non-empty object" % (path, i))
    sections = v.get("sections")
    if sections is not None:
        if not isinstance(sections, list) or not sections or not all(isinstance(s, str) for s in sections):
            raise ValueError("%s: \"sections\" must be a non-empty list of dump keys" % path)
        unknown = [s for s in sections if s not in SECTION_KEYS]
        if unknown:
            raise ValueError("%s: unknown dump key(s) %s in \"sections\" (known: %s)"
                             % (path, ", ".join(unknown), ", ".join(SECTION_KEYS)))
        if len(set(sections)) != len(sections):
            raise ValueError("%s: a dump key is named twice in \"sections\"" % path)
    return {"sections": sections, "patches": v["patches"]}


def build_batch(cases, patches):
    """Every case once per patch: id "<id>#p<i>", dump_settings.calc = patch (other dump_settings kept)."""
    out = []
    for i, patch in enumerate(patches):
        for c in cases:
            d = dict(c)
            ds = dict(c.get("dump_settings") or {})
            ds["calc"] = patch
            d["dump_settings"] = ds
            d["id"] = "%s#p%d" % (c["id"], i)
            out.append(d)
    return out


def restrict(dumps, sections):
    """Keep only "id", "error" and the named sections of every dumped case (all keys when sections is None)."""
    if sections is None:
        return dumps
    keep = set(sections) | {"id", "error"}
    return [{k: v for k, v in d.items() if k in keep} for d in dumps]


def uncomputed(ts_dumps, sections):
    """Problems that would make the comparison a silent pass (see the module docstring), one message each, in case
    order: a checked section that is null or missing in a TypeScript case without an "error", or no such case at all."""
    keys = CONTRACT_KEYS if sections is None else sections
    computed = [d for d in ts_dumps if "error" not in d]
    if not computed:
        return ["every TypeScript case is an error: nothing was compared"]
    out = []
    for key in keys:
        missing = [str(d.get("id")) for d in computed if d.get(key) is None]
        if missing:
            out.append("%s is null in %d of %d TypeScript cases (e.g. %s)"
                       % (key, len(missing), len(computed), ", ".join(missing[:3])))
    return out


def per_patch(rep, n_patches):
    """Mismatch count per patch index, from the "#p<i>" id suffix."""
    counts = [0] * n_patches
    for e in rep.by_key.values():
        for ex in e["examples"]:
            cid = str(ex["id"])
            if "#p" in cid:
                counts[int(cid.rsplit("#p", 1)[1])] += 1
    return counts


def _run(cmd):
    r = subprocess.run(cmd, cwd=ROOT, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
    if r.returncode != 0:
        sys.stderr.write(r.stdout[-4000:])
        raise RuntimeError("%s exited with %d" % (" ".join(cmd), r.returncode))


def sweep(path, n_cases, seed, out_dir):
    v = load_variant(path)
    name = os.path.splitext(os.path.basename(path))[0]
    cases_file = os.path.join(out_dir, name + ".base.json")
    batch_file = os.path.join(out_dir, name + ".cases.json")
    ts_file = os.path.join(out_dir, name + ".ts.json")
    py_file = os.path.join(out_dir, name + ".py.json")
    _run([sys.executable, "-I", os.path.join(ORACLE, "gen_cases.py"), str(n_cases), cases_file, "--seed", str(seed)])
    with open(cases_file) as f:
        cases = json.load(f)
    with open(batch_file, "w") as f:
        json.dump(build_batch(cases, v["patches"]), f, indent=1)
    _run([os.environ.get("JYOTISH_NODE", "node"), os.path.join(ROOT, "scripts", "dump-ts.mjs"), batch_file, ts_file])
    _run([sys.executable, "-I", os.path.join(ORACLE, "dump.py"), batch_file, py_file])
    with open(ts_file) as f:
        ts = restrict(json.load(f), v["sections"])
    with open(py_file) as f:
        py = restrict(json.load(f), v["sections"])
    rep = compare.compare_dumps(py, ts)
    counts = per_patch(rep, len(v["patches"]))
    problems = uncomputed(ts, v["sections"])
    sys.stdout.write("%s: %d cases x %d patches, sections %s\n"
                     % (name, len(cases), len(v["patches"]), v["sections"] or "all"))
    for i, (patch, n) in enumerate(zip(v["patches"], counts)):
        sys.stdout.write("  #p%d %s: %s\n" % (i, json.dumps(patch), "OK" if n == 0 else "%d mismatches" % n))
    for p in problems:
        sys.stdout.write("  NOT COMPUTED: %s\n" % p)
    if rep.total:
        compare.print_report(rep, len(py), py_file, ts_file, 3)
    return rep.total, len(problems)


def main(argv):
    args = list(argv[1:])
    opts = {"--cases": "100", "--seed": "4242", "--out": None}
    for k in list(opts):
        if k in args:
            i = args.index(k)
            if i + 1 >= len(args):
                sys.stderr.write("%s needs a value\n" % k)
                return 2
            opts[k] = args[i + 1]
            del args[i:i + 2]
    files = args or sorted(glob.glob(os.path.join(HERE, "*.json")))
    if not files:
        sys.stdout.write("no variant files in %s: nothing to sweep\n" % HERE)
        return 0
    out_dir = opts["--out"] or tempfile.mkdtemp(prefix="jyotish-variants-")
    os.makedirs(out_dir, exist_ok=True)
    total = 0
    problems = 0
    try:
        for path in files:
            n, p = sweep(path, int(opts["--cases"]), int(opts["--seed"]), out_dir)
            total += n
            problems += p
    except (OSError, ValueError, RuntimeError) as e:
        sys.stderr.write("variant sweep failed: %s\n" % e)
        return 2
    if total == 0 and problems == 0:
        verdict = "OK"
    else:
        verdict = "FAILED (%d mismatches, %d uncomputed sections)" % (total, problems)
    sys.stdout.write("variant sweep: %s (outputs in %s)\n" % (verdict, out_dir))
    return 0 if verdict == "OK" else 1


if __name__ == "__main__":
    sys.exit(main(sys.argv))
