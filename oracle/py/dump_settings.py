"""Per-case calculation-settings variants of the cross-check dump (docs/ARCHITECTURE.md "dump_settings.calc").

A case may carry `dump_settings.calc`: a CalcSettings patch (nested object, same keys as the app's settings; a list is
a leaf). The TypeScript runner merges it onto the defaults with the engine's validating merge. The oracle applies it
section by section:

- A section names the patch leaves it implements in its module's `VARIANTS` dict: {dump key: [dotted calc path, ...]}
  (e.g. {"graha-ext": ["strength.yuddha.rule"]}), and reads the values with `value(path, default)` while dump.py runs
  it inside `case_scope(case)`.
- Before a section runs, dump.py calls `check(case, supported)`: any patch leaf the section does not implement raises
  UnsupportedVariant, so the section is null (with a note on stderr) instead of silently computing the default rule
  (plan PF §0.3: "each Python section raises on any variant key it does not implement").

A case without `dump_settings.calc` is unaffected (every section runs as before).
"""

import contextlib


class UnsupportedVariant(Exception):
    """A case's calc patch names a settings leaf that the section does not implement."""


def calc_patch(case):
    """The case's calc patch ({} when absent). A non-object dump_settings is ignored (as before calc existed); a calc
    that is present but not an object (null included) raises ValueError, as in the TypeScript runner."""
    ds = case.get("dump_settings")
    if not isinstance(ds, dict) or "calc" not in ds:
        return {}
    calc = ds["calc"]
    if not isinstance(calc, dict):
        raise ValueError("dump_settings.calc must be an object")
    return calc


def leaf_paths(patch, prefix=""):
    """Dotted paths of the patch leaves, in patch order (a list or any non-object value is a leaf)."""
    out = []
    for k, v in patch.items():
        path = prefix + k
        if isinstance(v, dict):
            out.extend(leaf_paths(v, path + "."))
        else:
            out.append(path)
    return out


def check(case, supported=()):
    """Raise UnsupportedVariant unless every leaf of the case's calc patch is in `supported`."""
    missing = [p for p in leaf_paths(calc_patch(case)) if p not in supported]
    if missing:
        raise UnsupportedVariant("calc variant not implemented: " + ", ".join(missing))


_CURRENT = [None]


@contextlib.contextmanager
def case_scope(case):
    """Makes `case` the one `value()` reads (dump.py wraps each case in it)."""
    prev = _CURRENT[0]
    _CURRENT[0] = case
    try:
        yield
    finally:
        _CURRENT[0] = prev


def value(path, default):
    """The patched value of dotted calc `path` for the current case, or `default` when the patch does not set it."""
    case = _CURRENT[0]
    node = calc_patch(case) if case is not None else {}
    for part in path.split("."):
        if not isinstance(node, dict) or part not in node:
            return default
        node = node[part]
    return node
