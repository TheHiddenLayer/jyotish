"""Independent ephemeris check of the APP against JPL DE440 (skyfield), plus the Lahiri ayanamsa against published
IAE / CRC / Rashtriya Panchang values and against Spica (Citra).

Usage:
  python -I oracle/jpl_check.py [--n 250] [--seed 440] [--workdir DIR] [--json report.json]
                                [--write-fixture test/fixtures/jpl-de440.json] [--fixture-n 24]

Sources (docs/spec/astro-core.md, "AC"):
- AC §2.1: Jyotish uses the geocentric APPARENT ecliptic longitude of date (light-time, aberration, deflection,
  nutation), minus the ayanamsa.
- AC §2.2: SE computes sidereal = (tropical w.r.t. MEAN equinox of date) - MEAN ayanamsa, which is identical to
  (tropical w.r.t. TRUE equinox of date) - TRUE ayanamsa (nutation in longitude cancels).
- AC §8 "Oracle procedure for positions": evaluate DE440 at the SAME TT the app used; oracle
  lambda_sid = norm(lambda_trop(skyfield apparent, ecliptic_frame = true ecliptic and equinox of date) - ayanTrue(app));
  bodies sun, moon, mercury, venus, mars/jupiter/saturn BARYCENTRES (SE planets are system barycentres).
  Tolerance 0.05" (planets and Moon). GOALS.md acceptance: < 1" planets, < 2" Moon.
- AC §3.3 / §8: true node vs the osculating node of the DE440 geometric geocentric Moon state in the ecliptic of
  date (h = r x v, Omega = atan2(h_x, -h_y)); tolerance 0.5". Mean node vs MEEUS ch. 22 polynomial
  (mean equinox of date) - mean ayanamsa; tolerance 1.0".
- AC §2.6: published IAE / CRC / Rashtriya Panchang rows and the acceptance tolerances (LAHIRI rows >= 1985 within
  0.2"; LAHIRI_ICRC CRC/RP-1961 rows within 0.4"; the 1950 IAE-1989 row informational, 0.7"); the "SE production"
  column is a regression value printed to 0.0001".
- AC §2.3 / §2.5: LAHIRI puts Spica about 1' short of 180 deg (SE-GEN 2.8.5: 179d58'58" in 2000); the §2.5 table gives
  the sidereal Spica longitude at four dates; TRUE_CITRA keeps Spica at 180 deg plus its own light deflection, which
  the ayanamsa leaves out (AC §2.2.1, Port-C ruling C1).

What is independent of the app: positions come from JPL DE440 (oracle/de440s.bsp) through skyfield's own
light-time / aberration / deflection / IAU 2006 precession / IAU 2000A nutation; JDs of the reference dates are
computed here (Meeus ch. 7); the reference values are transcribed from the spec. What comes from the app (via
`node scripts/jpl-ts.mjs`, the app's own code path, default settings, SE's own Delta-T): sidereal longitudes,
ayanamsa, jd_tt = jd_ut + Delta-T_app(jd_ut), and the Spica sidereal longitude.

Spica catalogue data: Hipparcos new reduction (van Leeuwen 2007), ICRS, epoch J2000: RA 13h25m11.57937s,
Dec -11d09'40.7501", pm RA* -42.35 mas/yr, pm Dec -30.67 mas/yr, parallax 13.06 mas, RV +1 km/s (the same record SE
builds in, sweph.c). Only the star's catalogue entry is shared; the apparent place is computed by skyfield from DE440.

Exit status 0 when every check passes, 1 otherwise.
"""

import argparse
import json
import math
import os
import random
import shutil
import subprocess
import sys
import tempfile

import numpy as np
import skyfield
from skyfield.api import Star, load, load_file
from skyfield.framelib import ICRS_to_J2000, ecliptic_frame
from skyfield.functions import mxm, rot_x
from skyfield.nutationlib import iau2000a_radians, mean_obliquity

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(HERE, ".."))
KERNEL = os.path.join(HERE, "de440s.bsp")
TS_RUNNER = os.path.join(ROOT, "scripts", "jpl-ts.mjs")

ASEC = 1.0 / 3600.0

# --- tolerances (arcsec) ---------------------------------------------------------------------------------------------
TOL_SPEC = 0.05  # AC §8 engine vs DE440, planets and Moon
TOL_GOALS = {"Su": 1.0, "Mo": 2.0, "Ma": 1.0, "Me": 1.0, "Ju": 1.0, "Ve": 1.0, "Sa": 1.0}  # GOALS.md
TOL_TRUE_NODE = 0.5  # AC §3.3, §8
TOL_MEAN_NODE = 1.0  # AC §3.3, §8 (Meeus polynomial)
TOL_SPICA = 0.05  # this script: app Spica / TRUE_CITRA ayanamsa vs DE440 apparent Spica (same bound as AC §8)
TOL_NUTATION = 0.005  # this script: app (true - mean) ayanamsa vs skyfield IAU 2000A nutation in longitude
TOL_REGRESSION = 6e-5  # AC §2.6 / §2.5 values printed to 0.0001"

# AC §2.6 / §8 body list; SE planets are system barycentres.
BODIES = {
    "Su": "sun",
    "Mo": "moon",
    "Me": "mercury",
    "Ve": "venus",
    "Ma": "mars barycenter",
    "Ju": "jupiter barycenter",
    "Sa": "saturn barycenter",
}

SPICA = Star(
    ra_hours=(13, 25, 11.57937),
    dec_degrees=(-11, 9, 40.7501),
    ra_mas_per_year=-42.35,
    dec_mas_per_year=-30.67,
    parallax_mas=13.06,
    radial_km_per_s=1.0,
)

JD_1900 = 2415020.5  # 1900-01-01 0h UT
JD_2101 = 2488434.5  # 2101-01-01 0h UT


def norm(x):
    r = math.fmod(x, 360.0)
    if r < 0:
        r += 360.0
    if r >= 360.0:
        r -= 360.0
    return r


def signed_diff(a, b):
    """AC §1.4: norm(a - b + 180) - 180, in [-180, 180)."""
    return norm(a - b + 180.0) - 180.0


def jd_greg(y, m, d, h=0.0):
    """Gregorian calendar date -> JD (Meeus, Astronomical Algorithms, ch. 7)."""
    if m <= 2:
        y -= 1
        m += 12
    a = y // 100
    b = 2 - a + a // 4
    return math.floor(365.25 * (y + 4716)) + math.floor(30.6001 * (m + 1)) + d + b - 1524.5 + h / 24.0


def dms(s):
    """`23d15'00.658"`-style text (deg ° ' ") -> degrees."""
    s = s.replace("°", " ").replace("'", " ").replace('"', " ")
    d, m, sec = s.split()
    return int(d) + int(m) / 60.0 + float(sec) / 3600.0


# --- AC §2.6 rows: (id, mode, (y, m, d, h), scale, kind, published or None, tolerance or None, SE production value) --
# tolerance None = regression only (no published value, or the published value is not a production-mode number).
IAE_ROWS = [
    ("CRC-1956-ICRC", "LAHIRI_ICRC", (1956, 3, 21, 0), "TT", "true", "23°15'00\"", 0.4, "23°14'59.7043\""),
    ("CRC-1956-LAHIRI", "LAHIRI", (1956, 3, 21, 0), "TT", "true", None, None, "23°15'00.7963\""),
    ("CRC-1959-ICRC", "LAHIRI_ICRC", (1959, 2, 20, 0), "TT", "true", "23°17'16\"", 0.4, "23°17'15.6769\""),
    ("RP-1961-ICRC", "LAHIRI_ICRC", (1961, 3, 22, 0), "TT", "true", "23°18'47\"", 0.4, "23°18'47.0368\""),
    ("RP-2019", "LAHIRI", (2019, 3, 22, 0), "TT", "true", None, None, "24°07'16.1413\""),
    ("IAE-2019-p427", "LAHIRI", (2019, 1, 1, 0), "UT", "true", None, None, "24°07'05.9213\""),
    ("IAE-2020-0101", "LAHIRI", (2020, 1, 1, 0), "UT", "true", None, None, "24°07'54.7735\""),
    ("IAE-2020-0131", "LAHIRI", (2020, 1, 31, 0), "UT", "true", None, None, "24°07'59.5131\""),
    ("IAE1989-1950-mean(info)", "LAHIRI", (1950, 1, 1, 0), "TT", "mean", "23°09'30.79\"", 0.7, "23°09'31.4105\""),
    ("IAE1989-1989-mean", "LAHIRI", (1989, 1, 1, 0), "TT", "mean", "23°42'12.34\"", 0.2, "23°42'12.4125\""),
    ("IAE1989-1990-mean", "LAHIRI", (1990, 1, 1, 0), "TT", "mean", "23°43'02.62\"", 0.2, "23°43'02.6638\""),
    ("IAE2019-2000-mean", "LAHIRI", (2000, 1, 1, 12), "TT", "mean", "23°51'25.53\"", 0.2, "23°51'25.5324\""),
    ("IAE2019-2019-mean", "LAHIRI", (2019, 1, 1, 12), "TT", "mean", "24°07'21.20\"", 0.2, "24°07'21.0781\""),
    ("IAE2019-2020-mean", "LAHIRI", (2020, 1, 1, 12), "TT", "mean", "24°08'11.46\"", 0.2, "24°08'11.3359\""),
]

# AC §2.5 (Jan 1, 0h UT): LAHIRI true / mean ayanamsa (degrees, 9 decimals) and LAHIRI Spica sidereal longitude.
REF_YEARS = [1900, 1950, 2000, 2025]
AC25_TRUE = [22.465373224, 23.157807576, 23.853203493, 24.206398135]
AC25_MEAN = [22.460530592, 23.158725144, 23.857073231, 24.206343097]
AC25_SPICA = ["179°59'03.1989\"", "179°59'00.7874\"", "179°58'58.3549\"", "179°58'57.5004\""]
TOL_AC25_DEG = 6e-10  # printed to 1e-9 deg


class MeanEclipticOfDate:
    """Mean ecliptic and mean equinox of date: rot_x(-mean obliquity) . P . B (skyfield IAU 2006 precession)."""

    @staticmethod
    def rotation_at(t):
        eps0 = mean_obliquity(t.tdb) / 3600.0 * math.pi / 180.0
        return mxm(rot_x(-eps0), mxm(t.precession_matrix(), ICRS_to_J2000))


def run_app(instants, workdir):
    """App values via scripts/jpl-ts.mjs (app code path, default settings, SE's own Delta-T)."""
    node = os.environ.get("JYOTISH_NODE") or shutil.which("node")
    if not node:
        raise RuntimeError("node not found; set JYOTISH_NODE")
    ayan_rows = [
        {"id": r[0], "mode": r[1], "jd": jd_greg(*r[2]), "scale": r[3], "kind": r[4]} for r in IAE_ROWS
    ]
    for y in REF_YEARS:
        for kind in ("true", "mean"):
            ayan_rows.append({"id": f"AC25-{kind}-{y}", "mode": "LAHIRI", "jd": jd_greg(y, 1, 1), "scale": "UT",
                              "kind": kind})
    src = os.path.join(workdir, "jpl_app_in.json")
    dst = os.path.join(workdir, "jpl_app_out.json")
    with open(src, "w") as f:
        json.dump({"instants": instants, "ayanamsa": ayan_rows}, f)
    subprocess.run([node, TS_RUNNER, src, dst], check=True, cwd=ROOT, stdout=sys.stderr)
    with open(dst) as f:
        out = json.load(f)
    if len(out["instants"]) != len(instants) or any(a["id"] != b["id"] for a, b in zip(out["instants"], instants)):
        raise RuntimeError("app output does not match the request")
    return out


def de440_values(eph, ts, jd_tt):
    """DE440 tropical values at the given TT instants (arrays, degrees)."""
    t = ts.tt_jd(np.asarray(jd_tt, dtype=float))
    earth = eph["earth"]
    mean_ecl = MeanEclipticOfDate()
    res = {"true": {}, "mean": {}}
    for code, name in BODIES.items():
        app = earth.at(t).observe(eph[name]).apparent()
        res["true"][code] = app.frame_latlon(ecliptic_frame)[1].degrees
        res["mean"][code] = app.frame_latlon(mean_ecl)[1].degrees
    # Osculating node of the geometric geocentric Moon (AC §3.3): h = r x v, Omega = atan2(h_x, -h_y).
    geo = (eph["moon"] - earth).at(t)
    for key, frame in (("true", ecliptic_frame), ("mean", mean_ecl)):
        r, v = geo.frame_xyz_and_velocity(frame)
        h = np.cross(r.au, v.au_per_d, axis=0)
        res[key]["Ra_osc"] = np.degrees(np.arctan2(h[0], -h[1])) % 360.0
    spica = earth.at(t).observe(SPICA).apparent()
    res["true"]["Spica"] = spica.frame_latlon(ecliptic_frame)[1].degrees
    res["mean"]["Spica"] = spica.frame_latlon(mean_ecl)[1].degrees
    dpsi, _deps = iau2000a_radians(t)
    res["dpsi_arcsec"] = np.degrees(dpsi) * 3600.0
    return res


def meeus_mean_node(jd_tt):
    """MEEUS ch. 22 mean ascending node, mean equinox of date (AC §3.3)."""
    T = (jd_tt - 2451545.0) / 36525.0
    return norm(125.04452 - 1934.136261 * T + 0.0020708 * T * T + T ** 3 / 450000.0)


class Stat:
    def __init__(self, name, tol, goal=None):
        self.name, self.tol, self.goal = name, tol, goal
        self.max, self.at, self.sum2, self.n = 0.0, None, 0.0, 0

    def add(self, d_arcsec, where):
        a = abs(d_arcsec)
        self.n += 1
        self.sum2 += d_arcsec * d_arcsec
        if a > self.max or self.at is None:
            self.max, self.at = a, where

    def ok(self):
        return self.max < self.tol and (self.goal is None or self.max < self.goal)

    def row(self):
        rms = math.sqrt(self.sum2 / self.n) if self.n else 0.0
        goal = f'{self.goal:g}"' if self.goal is not None else "-"
        return (f"  {self.name:<34} n={self.n:<4} max {self.max:.5f}\"  rms {rms:.5f}\"  tol {self.tol:g}\"  "
                f"goal {goal:<4} {'PASS' if self.ok() else 'FAIL'}  (max at {self.at})")

    def as_dict(self):
        return {"n": self.n, "max_arcsec": self.max, "rms_arcsec": math.sqrt(self.sum2 / self.n) if self.n else 0.0,
                "tol_arcsec": self.tol, "goal_arcsec": self.goal, "max_at": self.at, "pass": self.ok()}


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--n", type=int, default=250)
    ap.add_argument("--seed", type=int, default=440)
    ap.add_argument("--workdir", default=None)
    ap.add_argument("--json", default=None, help="write the full report as JSON")
    ap.add_argument("--write-fixture", default=None, help="write a DE440 fixture for the vitest (subset)")
    ap.add_argument("--fixture-n", type=int, default=24)
    args = ap.parse_args()

    workdir = args.workdir or tempfile.mkdtemp(prefix="jpl_check_")
    os.makedirs(workdir, exist_ok=True)
    rng = random.Random(args.seed)
    rand = [{"id": f"r{i:03d}", "jd_ut": JD_1900 + rng.random() * (JD_2101 - JD_1900)} for i in range(args.n)]
    refs = [{"id": f"ref-{y}", "jd_ut": jd_greg(y, 1, 1)} for y in REF_YEARS]
    instants = rand + refs

    app = run_app(instants, workdir)
    ai = app["instants"]
    jd_tt = [x["jd_tt"] for x in ai]

    eph = load_file(KERNEL)
    ts = load.timescale(builtin=True)
    de = de440_values(eph, ts, jd_tt)

    stats = {}

    def stat(key, *a):
        if key not in stats:
            stats[key] = Stat(*a)
        return stats[key]

    for i, x in enumerate(ai):
        where = f"{x['id']} JD_UT {x['jd_ut']:.6f}"
        is_rand = not x["id"].startswith("ref-")
        for code in BODIES:
            # AC §8: lambda_sid(oracle) = norm(lambda_trop(DE440 apparent, true ecliptic of date) - ayanTrue(app))
            d_true = signed_diff(x["lon"][code], de["true"][code][i] - x["ayan_true"]) * 3600.0
            # AC §2.2 identity, mean variant: (mean equinox of date) - mean ayanamsa
            d_mean = signed_diff(x["lon"][code], de["mean"][code][i] - x["ayan_mean"]) * 3600.0
            if is_rand:
                stat(f"{code} true-true", f"{code} (DE440 true eq. - true ayan)", TOL_SPEC, TOL_GOALS[code]).add(
                    d_true, where)
                stat(f"{code} mean-mean", f"{code} (DE440 mean eq. - mean ayan)", TOL_SPEC, TOL_GOALS[code]).add(
                    d_mean, where)
            else:
                stat(f"{code} ref", f"{code} at AC §2.5 dates (true-true)", TOL_SPEC, TOL_GOALS[code]).add(d_true, where)
        if is_rand:
            stat("Ra true node", "True Rahu vs DE440 osculating node", TOL_TRUE_NODE).add(
                signed_diff(x["lon"]["Ra_true"], de["true"]["Ra_osc"][i] - x["ayan_true"]) * 3600.0, where)
            stat("Ra true node mean", "True Rahu vs osc. node (mean-mean)", TOL_TRUE_NODE).add(
                signed_diff(x["lon"]["Ra_true"], de["mean"]["Ra_osc"][i] - x["ayan_mean"]) * 3600.0, where)
            stat("Ra mean node", "Mean Rahu vs MEEUS ch.22 - mean ayan", TOL_MEAN_NODE).add(
                signed_diff(x["lon"]["Ra_mean"], meeus_mean_node(x["jd_tt"]) - x["ayan_mean"]) * 3600.0, where)
        # Spica: app's ayanamsa against the DE440 apparent place of Spica.
        stat("Spica Lahiri", "Spica: app sid. vs DE440 - app ayan", TOL_SPICA).add(
            signed_diff(x["spica_lahiri"], de["true"]["Spica"][i] - x["ayan_true"]) * 3600.0, where)
        # AC §2.2.1 (C1): the TRUE_CITRA ayanamsa leaves out Spica's light deflection d (SE's, from the app side), so an
        # apparent Spica, DE440's and the app's, stands at 180 deg + d.
        d = x["spica_deflection"]
        stat("Spica TRUE_CITRA", "TRUE_CITRA: DE440 Spica - app ayan = 180 + d", TOL_SPICA).add(
            signed_diff(180.0 + d, de["true"]["Spica"][i] - x["ayan_true_citra"]) * 3600.0, where)
        stat("Spica TRUE_CITRA app", "TRUE_CITRA: app Spica sidereal = 180 + d", TOL_REGRESSION).add(
            signed_diff(x["spica_true_citra"], 180.0 + d) * 3600.0, where)
        # AC §2.2: true - mean ayanamsa is the nutation in longitude.
        stat("nutation", "app (true - mean ayan) vs IAU2000A dpsi", TOL_NUTATION).add(
            (x["ayan_true"] - x["ayan_mean"]) * 3600.0 - de["dpsi_arcsec"][i], where)

    # "About 1' short of 180 deg" (AC §2.3, SE-GEN 2.8.5): LAHIRI Spica sidereal in [180 deg - 90", 180 deg).
    short = [(180.0 - norm(de["true"]["Spica"][i] - x["ayan_true"])) * 3600.0 for i, x in enumerate(ai)]
    spica_short = {"min_arcsec": min(short), "max_arcsec": max(short), "pass": all(0.0 < s < 90.0 for s in short)}

    # AC §2.5 Spica table and ayanamsa table at the reference dates.
    ref_rows = []
    by_id = {x["id"]: x for x in ai}
    ayan_by_id = {r["id"]: r["value"] for r in app["ayanamsa"]}
    for k, y in enumerate(REF_YEARS):
        x = by_id[f"ref-{y}"]
        ref_rows.append(("AC2.5 Spica LAHIRI", y, abs(signed_diff(x["spica_lahiri"], dms(AC25_SPICA[k]))) * 3600.0,
                         TOL_REGRESSION))
        ref_rows.append(("AC2.5 true LAHIRI", y, abs(ayan_by_id[f"AC25-true-{y}"] - AC25_TRUE[k]) * 3600.0,
                         TOL_AC25_DEG * 3600.0))
        ref_rows.append(("AC2.5 mean LAHIRI", y, abs(ayan_by_id[f"AC25-mean-{y}"] - AC25_MEAN[k]) * 3600.0,
                         TOL_AC25_DEG * 3600.0))
        # same-instant consistency: the instant runner's ayanamsa equals the ayanamsa-row runner's
        ref_rows.append(("AC2.5 instant/row ayan", y, abs(x["ayan_true"] - ayan_by_id[f"AC25-true-{y}"]) * 3600.0,
                         1e-9))

    iae = []
    for rid, mode, ymdh, scale, kind, pub, tol, prod in IAE_ROWS:
        v = ayan_by_id[rid]
        reg = abs(v - dms(prod)) * 3600.0
        dpub = abs(v - dms(pub)) * 3600.0 if pub is not None else None
        ok = reg < TOL_REGRESSION and (tol is None or dpub < tol)
        iae.append({"id": rid, "mode": mode, "instant": f"{ymdh[0]:04d}-{ymdh[1]:02d}-{ymdh[2]:02d} {ymdh[3]:02d}h {scale}",
                    "kind": kind, "app_deg": v, "published": pub, "diff_published_arcsec": dpub, "tol_arcsec": tol,
                    "production": prod, "diff_production_arcsec": reg, "pass": ok})

    # ---- report ------------------------------------------------------------------------------------------------------
    print(f"JPL DE440 check: skyfield {skyfield.__version__}, kernel {os.path.basename(KERNEL)}, app SE "
          f"{app['se_version']}, seed {args.seed}, {args.n} random instants 1900-01-01..2101-01-01 UT "
          f"+ {len(refs)} AC §2.5 dates")
    dts = [x["delta_t_s"] for x in ai]
    print(f"  app Delta-T range {min(dts):.3f} .. {max(dts):.3f} s (DE440 evaluated at jd_ut + Delta-T_app)")
    print("Sidereal longitudes (app) vs DE440 apparent longitude minus app ayanamsa, same TT:")
    for s in stats.values():
        print(s.row())
    print(f"  LAHIRI Spica sidereal (DE440) is {spica_short['min_arcsec']:.2f}\" .. {spica_short['max_arcsec']:.2f}\" "
          f"short of 180 deg (documented ~1' on Jan 1; annual aberration +-20.5\"; check 0..90\") "
          f"{'PASS' if spica_short['pass'] else 'FAIL'}")
    print("AC §2.5 reference values (regression):")
    for name, y, d, tol in ref_rows:
        print(f"  {name:<24} {y}  |diff| {d:.2e}\"  tol {tol:.1e}\"  {'PASS' if d < tol else 'FAIL'}")
    print("AC §2.6 published IAE / CRC / Rashtriya Panchang rows:")
    for r in iae:
        pub = (f"published {r['published']:<14} diff {r['diff_published_arcsec']:.3f}\" (tol {r['tol_arcsec']}\")"
               if r["published"] else "published: n/a (regression only)".ljust(48))
        print(f"  {r['id']:<24} {r['mode']:<11} {r['instant']:<17} {r['kind']:<4} {pub}  "
              f"prod diff {r['diff_production_arcsec']:.1e}\"  {'PASS' if r['pass'] else 'FAIL'}")

    all_ok = (all(s.ok() for s in stats.values()) and spica_short["pass"] and all(d < tol for _n, _y, d, tol in ref_rows)
              and all(r["pass"] for r in iae))
    print("RESULT:", "PASS" if all_ok else "FAIL")

    if args.json:
        with open(args.json, "w") as f:
            json.dump({"seed": args.seed, "n": args.n, "se_version": app["se_version"],
                       "skyfield": skyfield.__version__, "stats": {k: s.as_dict() for k, s in stats.items()},
                       "spica_short_of_180": spica_short,
                       "ac25": [{"name": n, "year": y, "diff_arcsec": d, "tol_arcsec": t} for n, y, d, t in ref_rows],
                       "iae": iae, "pass": all_ok}, f, indent=1)

    if args.write_fixture:
        write_fixture(args, rand, ai, de)

    return 0 if all_ok else 1


def write_fixture(args, rand, ai, de):
    """Subset of instants with DE440 TROPICAL values only (no app values): the vitest recomputes the app side."""
    n = len(rand)
    step = max(1, n // args.fixture_n)
    idx = list(range(0, n, step))[: args.fixture_n] + [n + k for k in range(len(REF_YEARS))]
    rows = []
    for i in idx:
        x = ai[i]
        rows.append({
            "id": x["id"],
            "jd_ut": x["jd_ut"],
            "jd_tt": x["jd_tt"],
            "de440_true_ecliptic_of_date": {
                **{c: float(de["true"][c][i]) for c in BODIES},
                "Ra_osc": float(de["true"]["Ra_osc"][i]),
                "Spica": float(de["true"]["Spica"][i]),
            },
        })
    doc = {
        "description": ("JPL DE440 (oracle/de440s.bsp) apparent geocentric ecliptic longitudes, true ecliptic and "
                        "equinox of date (skyfield ecliptic_frame), at jd_tt = jd_ut + Delta-T of sweph 2.10.04. "
                        "Ra_osc = osculating ascending node of the geometric geocentric Moon (AC §3.3). Planets "
                        "Ma/Ju/Sa are system barycentres (AC §8). Spica: Hipparcos (van Leeuwen 2007) J2000 ICRS."),
        "generator": f"python -I oracle/jpl_check.py --n {args.n} --seed {args.seed} --write-fixture <this file> "
                     f"--fixture-n {args.fixture_n}",
        "skyfield": skyfield.__version__,
        "tolerances_arcsec": {"planets_and_moon": TOL_SPEC, "true_node": TOL_TRUE_NODE, "spica": TOL_SPICA,
                              "goals": TOL_GOALS},
        "cases": rows,
    }
    with open(args.write_fixture, "w") as f:
        json.dump(doc, f, indent=1)
        f.write("\n")
    print(f"fixture: {len(rows)} instants -> {args.write_fixture}")


if __name__ == "__main__":
    sys.exit(main())
