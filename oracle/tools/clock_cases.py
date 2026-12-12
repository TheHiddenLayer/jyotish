"""Writes the clock-frame cases of the pañcāṅga clock branches (docs/spec/panchanga.md, "Cross-check of the clock
branches"): oracle/py/panchanga_periods.py `clock_frame_cases`, each with `delta_t` from the app's SE build
(oracle/gen_cases.py sweph_delta_t, the ARCHITECTURE case contract).

    python -I oracle/tools/clock_cases.py OUT.json [--subset]

`--subset` keeps `CLOCK_FRAME_SUBSET` (the committed test/panchanga-periods/clock-frame-cases.json). Then run the usual
scripts/dump-ts.mjs / oracle/dump.py / oracle/compare.py on OUT.json. `python -I` puts neither the script's directory
nor oracle/py on sys.path, so main() adds oracle/py (the rule modules) and oracle/ (gen_cases.py) and imports them
through importlib.
"""

import importlib
import json
import os
import sys

ORACLE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
USAGE = "usage: python -I oracle/tools/clock_cases.py OUT.json [--subset]"


def main(argv):
    if len(argv) not in (2, 3) or argv[2:] not in ([], ["--subset"]):
        sys.stderr.write(USAGE + "\n")
        return 2
    for d in (ORACLE, os.path.join(ORACLE, "py")):
        if d not in sys.path:
            sys.path.insert(0, d)
    pp = importlib.import_module("panchanga_periods")
    gen_cases = importlib.import_module("gen_cases")
    cases = pp.clock_frame_cases(pp.CLOCK_FRAME_SUBSET if argv[2:] == ["--subset"] else None)
    for c, dt in zip(cases, gen_cases.sweph_delta_t([c["jd_ut"] for c in cases])):
        c["delta_t"] = dt
    with open(argv[1], "w") as f:
        json.dump(cases, f, indent=1)
        f.write("\n")
    print("%d cases -> %s" % (len(cases), argv[1]))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
