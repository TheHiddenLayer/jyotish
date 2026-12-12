"""pytest configuration of the oracle tests: the oracle's module directories on sys.path.

The tests import, at the top of each file, the oracle rule modules (oracle/py), the cross-check scripts as modules
(oracle/dump.py, oracle/compare.py, oracle/gen_cases.py) and, through their directories as namespace packages,
oracle/variants/run.py and oracle/tools/e4b_territory.py. pytest loads this file before the test modules, with
oracle/tests itself on sys.path (the default prepend import mode: _vec and the test modules).

Run: python -I -m pytest oracle/tests            (or one file: python -I -m pytest oracle/tests/test_<unit>.py)

A test file run as a script (python -I oracle/tests/test_<unit>.py) hands itself to pytest.main before its imports, so
that form runs the same tests with this file's path setup (python -I puts no script directory on sys.path). It hands on
its further arguments too (sys.argv[1:]: more test files, pytest options), so the glob form
python -I oracle/tests/test_*.py runs every test file it names, not the first alone.
"""

import os
import sys

ORACLE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
for _d in (ORACLE, os.path.join(ORACLE, "py")):
    if _d not in sys.path:
        sys.path.insert(0, _d)
