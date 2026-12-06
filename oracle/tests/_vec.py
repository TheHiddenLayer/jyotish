"""Tiny vector-checking helpers shared by the oracle tests (no pytest dependency).

Each test function creates a Checker, records one entry per spec test vector, and finally calls
`done()`, which raises AssertionError if any vector failed (so the functions also work under
pytest). Running a test file directly prints per-vector failures and a pass/fail summary.
"""

import os
import re
import sys
import traceback

HERE = os.path.dirname(os.path.abspath(__file__))
ORACLE = os.path.dirname(HERE)
ROOT = os.path.dirname(ORACLE)
SPEC = os.path.join(ROOT, "docs", "spec")
sys.path.insert(0, os.path.join(ORACLE, "py"))

SIGNS = "Ar Ta Ge Cn Le Vi Li Sc Sg Cp Aq Pi".split()

TOTALS = {"pass": 0, "fail": 0}


class Checker:
    def __init__(self, name):
        self.name = name
        self.failures = []
        self.count = 0

    def eq(self, label, got, exp):
        self.count += 1
        if got != exp:
            self.failures.append("%s: got %r expected %r" % (label, got, exp))

    def close(self, label, got, exp, tol, angle=False):
        self.count += 1
        if got is None:
            self.failures.append("%s: got None expected %r" % (label, exp))
            return
        diff = got - exp
        if angle:
            diff = (diff + 180.0) % 360.0 - 180.0
        if abs(diff) > tol:
            self.failures.append("%s: got %.9f expected %.9f (diff %.3g, tol %.3g)"
                                 % (label, got, exp, diff, tol))

    def done(self):
        TOTALS["fail"] += len(self.failures)
        TOTALS["pass"] += self.count - len(self.failures)
        for f in self.failures:
            print("  FAIL [%s] %s" % (self.name, f))
        print("%-40s %4d vectors, %d failed" % (self.name, self.count, len(self.failures)))
        assert not self.failures, "%d vector(s) failed in %s" % (len(self.failures), self.name)


def read_spec(name):
    with open(os.path.join(SPEC, name), encoding="utf-8") as f:
        return f.read()


def md_table_after(text, heading, header=False):
    """Rows (lists of stripped cells) of the first markdown table after a heading line.

    With header=True returns (header_cells, rows)."""
    i = text.index(heading)
    lines = text[i:].splitlines()[1:]
    rows, started = [], False
    for ln in lines:
        if ln.startswith("|"):
            started = True
            cells = [c.strip() for c in ln.strip().strip("|").split("|")]
            if set("".join(cells)) <= set("-: "):
                continue
            rows.append(cells)
        elif started:
            break
    return (rows[0], rows[1:]) if header else rows[1:]


_DMS = re.compile(r"(Ar|Ta|Ge|Cn|Le|Vi|Li|Sc|Sg|Cp|Aq|Pi)\s*(\d+)°\s*(?:(\d+(?:\.\d+)?)[′'])?\s*"
                  r"(?:(\d+(?:\.\d+)?)[″\"])?")


def sign_dms(s):
    """'Cn 27°59′20″' -> absolute degrees."""
    m = _DMS.search(s)
    if not m:
        raise ValueError("cannot parse " + s)
    sg, d, mi, se = m.groups()
    return 30 * SIGNS.index(sg) + int(d) + float(mi or 0) / 60.0 + float(se or 0) / 3600.0


def compact(s):
    """'9Sg36' (deg, sign, minutes) -> absolute degrees."""
    m = re.fullmatch(r"(\d+)(Ar|Ta|Ge|Cn|Le|Vi|Li|Sc|Sg|Cp|Aq|Pi)(\d+)", s.strip())
    d, sg, mi = m.groups()
    return 30 * SIGNS.index(sg) + int(d) + int(mi) / 60.0


def run_module(globs):
    """Run all test_* functions of a module; print summary; exit non-zero on failure."""
    failed_funcs = 0
    for name, fn in list(globs.items()):
        if name.startswith("test_") and callable(fn):
            try:
                fn()
            except AssertionError:
                failed_funcs += 1
            except Exception:
                failed_funcs += 1
                TOTALS["fail"] += 1
                print("  ERROR in %s" % name)
                traceback.print_exc()
    print("TOTAL: %d vectors passed, %d failed" % (TOTALS["pass"], TOTALS["fail"]))
    sys.exit(1 if failed_funcs else 0)
