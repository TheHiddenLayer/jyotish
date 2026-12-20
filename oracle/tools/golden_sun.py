"""Raw-SE source of the three sun leaves of test/fixtures/settings-epoch0-golden.json (docs/spec/panchanga.md §2.5.3
P4, Port-C ruling C121): `panchanga.sun.sunrise`, `sunset` and `nextSunrise`, re-pinned once under SE's slow search
(astro-core §6.2, Port-C ruling C51). Every other leaf of the golden is the pre-epoch release's.

    python -I oracle/tools/golden_sun.py           prints {input: {sunrise, sunset, nextSunrise}} as JSON
    python -I oracle/tools/golden_sun.py check     exits 1 unless all 10 cases of the golden hold these values exactly

It reads no repository code, only the ephemeris files (resources/ephe, or JYOTISH_EPHE_PATH as for the oracle's
astro.py). Each search is `rise_trans` of the Sun with SE_BIT_HINDU_RISING | SE_BIT_FORCE_SLOW_METHOD (the
`hinduGeometric` definition of the epoch-0 settings), SEFLG_SWIEPH, geopos [λ, φ, 0] (`useElevation` is off in every
epoch-0 settings file), 1013.25 hPa and 15 °C. The sunrise is searched from A(n) = (n − 0.75) − λ/360 (astro-core
§6.4), n being the window of the birth's Vedic day, the sunset from that sunrise, and the next sunrise from A(n + 1).
Sunrise does not depend on the ayanāṃśa, so the five settings of each input share one set of values.

pyswisseph 2.10.03 and sweph 2.10.04 (the app's build: node sweph, the same calls) give these values bit for bit
(measured 2026-12-16). SE's fast search, which the pre-epoch release used, put them 2.45 to 5.43 ms away.
"""

import json
import os
import sys

import swisseph as swe

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
GOLDEN = os.path.join(ROOT, "test", "fixtures", "settings-epoch0-golden.json")
EPHE_PATH = os.environ.get("JYOTISH_EPHE_PATH", os.path.join(ROOT, "resources", "ephe"))
# The golden's births (test/core/settings-epoch.test.ts INPUTS): latitude, longitude (east positive) and n, the window
# of the Vedic day that contains the birth. Pune 1984-07-09 21:15 IST is after that day's sunrise (06:08:00 IST), and
# so is New Delhi 2023-08-01 12:00 IST (05:46:25 IST): n is the Julian day number of the civil date.
INPUTS = {
    "pune1984": (18.5204, 73.8567, 2445891),
    "delhi2023": (28.6139, 77.209, 2460158),
}
BITS = swe.BIT_HINDU_RISING | swe.BIT_FORCE_SLOW_METHOD


def _event(t, lat, lon, rise):
    res, tret = swe.rise_trans(t, swe.SUN, (swe.CALC_RISE if rise else swe.CALC_SET) | BITS, (lon, lat, 0.0),
                               1013.25, 15.0, swe.FLG_SWIEPH)
    if res != 0:
        raise RuntimeError("rise_trans returned %r at %r" % (res, t))
    return tret[0]


def sun_leaves():
    """{input: {sunrise, sunset, nextSunrise}} from raw SE calls."""
    swe.set_ephe_path(EPHE_PATH)
    out = {}
    for name, (lat, lon, n) in INPUTS.items():
        sunrise = _event((n - 0.75) - lon / 360.0, lat, lon, True)
        out[name] = {
            "sunrise": sunrise,
            "sunset": _event(sunrise, lat, lon, False),
            "nextSunrise": _event((n + 1 - 0.75) - lon / 360.0, lat, lon, True),
        }
    return out


def check():
    """The golden cases whose sun leaves differ from sun_leaves(), as 'case field: golden != script' lines."""
    want = sun_leaves()
    with open(GOLDEN, encoding="utf-8") as f:
        cases = json.load(f)["cases"]
    bad = []
    for key, case in sorted(cases.items()):
        sun = case["panchanga"]["sun"]
        for field, value in want[key.split("/")[1]].items():
            if sun[field] != value:
                bad.append("%s %s: %r != %r" % (key, field, sun[field], value))
    return bad


def main(argv):
    if argv[1:] == []:
        print(json.dumps(sun_leaves(), indent=1))
        return 0
    if argv[1:] == ["check"]:
        bad = check()
        print("\n".join(bad) if bad else "golden sun leaves: all 10 cases match")
        return 1 if bad else 0
    sys.stderr.write("usage: python -I oracle/tools/golden_sun.py [check]\n")
    return 2


if __name__ == "__main__":
    sys.exit(main(sys.argv))
