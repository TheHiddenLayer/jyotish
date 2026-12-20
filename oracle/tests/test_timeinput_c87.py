"""India's historical clocks by period and by place (astro-core §4.5 "Which clocks are offered", Port-C rulings C87
and C123): the spec's C87 and C123 vectors, read from the spec text, rebuilt by oracle/py/timeinput.py's
india_clocks_offered with the places taken from the app's gazetteer (resources/geo/places.json, GeoNames cities15000) by
their GeoNames ids. C123-01 to C123-04 test Madras time's period ends; C123-05 to C123-08 test that it has no place
condition.

Run with pytest:
    python -I -m pytest oracle/tests/test_timeinput_c87.py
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
import re
from fractions import Fraction

import _vec
import timeinput as ti

SPEC = _vec.read_spec("astro-core.md")
CLOCKS = _vec.md_table_after(SPEC, "**Which clocks are offered (Port-C rulings C87 and C123).**")


def _indented_table(heading):
    """Rows of the first table after a heading whose rows are indented (a table inside a list item)."""
    rows = []
    for ln in SPEC[SPEC.index(heading):].splitlines()[1:]:
        if ln.lstrip().startswith("|"):
            cells = [x.strip() for x in ln.strip().strip("|").split("|")]
            if not set("".join(cells)) <= set("-: "):
                rows.append(cells)
        elif rows:
            break
    return rows[1:]


VECTORS = _indented_table("- **Vectors** (derived from the table: the dates are IANA")
with open(os.path.join(_vec.ROOT, "resources", "geo", "places.json"), encoding="utf-8") as _f:
    GAZETTEER = {p["i"]: p for p in json.load(_f)}
INDIA_ZONES = ("Asia/Kolkata", "Asia/Karachi", "Asia/Dhaka", "Asia/Colombo")


def _minutes(text):
    """'+5:53:20' or '+4:51:31.826' -> minutes east of UTC, exact."""
    m = re.fullmatch(r"\+(\d+):(\d\d)(?::(\d\d(?:\.\d+)?))?", text)
    h, mi, se = m.groups()
    return Fraction(int(h) * 60 + int(mi)) + Fraction(se or 0) / 60


def _reading(cell):
    """'Asia/Karachi, 1943-06-01 12:00', '1941-10-01 00:00 (does not exist)' or '1905-12-31 23:59:59' ->
    (zone, (Y, M, D, h, m, s)), s 0 when the cell gives no seconds."""
    m = re.fullmatch(r"(?:([\w/]+), )?(\d{4})-(\d\d)-(\d\d) (\d\d):(\d\d)(?::(\d\d))?(?: \(.*\))?", cell)
    zone, *fields = m.groups()
    return zone or "Asia/Kolkata", tuple(int(f) for f in fields[:5]) + (int(fields[5] or 0),)


def test_clock_offsets_are_the_tables():
    """The oracle's offsets are the table's (C87 and C123 do not change them)."""
    c = _vec.Checker("C87 clock offsets")
    rows = {r[0].strip("`"): r[1] for r in CLOCKS}
    c.eq("labels", sorted(rows), sorted(list(ti.CLOCK_MINUTES) + ["LMT"]))
    for label, minutes in ti.CLOCK_MINUTES.items():
        c.eq(label, minutes, _minutes(rows[label]))
    c.done()


def test_c87_vectors():
    c = _vec.Checker("C87 and C123 vectors")
    named = {}  # a place written by name alone repeats an earlier row's GeoNames id
    for vid, reading, place, offered in VECTORS:
        zone, fields = _reading(reading)
        point = re.fullmatch(r"([\d.]+)° N ([\d.]+)° E \((?:due north of \w+'s point, )?([\d.]+) km\)", place)
        row = re.fullmatch(r"(.+?) \((\d+); ([\d.]+) km, (Calcutta|Bombay)\)", place)
        if point:
            lat, lon = float(point.group(1)), float(point.group(2))
            km, decimals = point.group(3), 3
            city = "Calcutta" if lat > 21 else "Bombay"
        elif row:
            name, gid, km, city = row.groups()
            named[name] = int(gid)
            decimals = len(km.split(".")[1]) if "." in km else 0
            lat, lon = GAZETTEER[int(gid)]["lat"], GAZETTEER[int(gid)]["lon"]
        else:
            lat, lon, km = GAZETTEER[named[place]]["lat"], GAZETTEER[named[place]]["lon"], None
        if km is not None:  # the cell's distance to the nearer point, worked by the spec's formula
            ref = ti.CALCUTTA_POINT if city == "Calcutta" else ti.BOMBAY_POINT
            c.eq(vid + " distance", "%.*f" % (decimals, ti.great_circle_km(lat, lon, *ref)), km)
        got = ti.india_clocks_offered(fields, lat, lon, india_zone=zone in INDIA_ZONES)
        if offered.startswith("none"):
            c.eq(vid, got, [])
            continue
        lmt = re.search(r"LMT \((\+[\d:.]+)\)", offered)
        labels = [w.strip() for w in re.sub(r" \(.*?\)", "", offered).split(",")]
        c.eq(vid, [k for k, _ in got], labels)
        if lmt:  # the spec writes LMT to the millisecond
            c.eq(vid + " LMT", round(float(got[-1][1]) * 60, 3), round(float(_minutes(lmt.group(1))) * 60, 3))
    c.eq("vector count", len(VECTORS), 34)
    c.done()


def test_the_gate():
    """No clock without the setting, outside the four zones, or from 1956-01-01 on (AC §4.5 "Setting")."""
    c = _vec.Checker("C87 gate")
    kolkata = ti.CALCUTTA_POINT
    c.eq("setting off", ti.india_clocks_offered((1943, 6, 1, 12, 0, 0), *kolkata, enabled=False), [])
    c.eq("another zone", ti.india_clocks_offered((1943, 6, 1, 12, 0, 0), *kolkata, india_zone=False), [])
    c.eq("1956", ti.india_clocks_offered((1956, 1, 1, 0, 0, 0), *kolkata), [])
    c.eq("1955-12-31 23:59:59", [k for k, _ in ti.india_clocks_offered((1955, 12, 31, 23, 59, 59), *kolkata)],
         ["IST", "LMT"])
    c.eq("war time's last second", [k for k, _ in ti.india_clocks_offered((1945, 10, 14, 23, 59, 59), *kolkata)],
         ["Calcutta", "IST", "WarTime", "LMT"])
    c.done()
