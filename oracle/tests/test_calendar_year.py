"""Vectors of docs/spec/redesign/IR-PA3.md (cited "PA3 §x") for oracle/py/calendar_year.py.

- External (published) vectors, PA3 §4.1 and §5.1: X1 and X2 (Adhika Jyeṣṭha 2026: DRIK-DP day pages, read under the
  upperLimbRefracted sunrise per ruling R-J; HP-GA), X3 (the eleven PAC-PH new moons of 2026, ±1 min), X4 (DRIK-DP
  2029-03-20 Adhika Caitra, 2029-04-20 Caitra), X5 (NAOJ-R, the Indian Astronomical Ephemeris tables of 1963–64 and
  1982–83: every printed instant ±0.5 min in IST, the saṃsarpa, aṃhaspati, mala and śuddha labels as flags and
  names, the Kanyā 1982 row not compared, the 1982 naming convention recorded), X6 (the kṣaya years of OJ-K and HP-K),
  X7 (SSŚ 6 and HP-K: a kṣaya month in Kārttika, Mārgaśīrṣa or Pauṣa with an adhika month on each side, its kept and
  dropped names, and the record that holds each adhika month under both startsAtAdhikaChaitra values, PA3 §4.8), X8 (12
  or 13 months), X9 (Wikipedia: Adhika Kārttika once in 1901–2150, in 1963; under Lahiri in 1800–2398 also in 2321 and
  2340, PA3 §4.8), and DRIK-DP's Mithuna saṃkrānti of 2026-06-15 (PA3 §4.2, inside panchanga §2.5.9's band).
- Derived vectors V1–V6 (PA3 §4.2–§4.7: computed by the spec's author with the oracle's helpers and pyswisseph's
  built-in ΔT, which these tests use too), at PA3 §4's tolerances: instants 1 s; hours 1 s / 3600; arcmin 1e-3′;
  names, flags, signs and counts exact. The 10 ms vectors and the float case at the start of PA3 §4.7 are built here
  on the oracle's own new moon, as the spec describes the construction, and assert properties rather than numbers.
- PA3 §2.5's TRUE_REVATI vectors derived under SCOPE ruling C1 (the Meṣa saṃkrānti of 2025, 1994 and 2032; the
  Meṣa-boundary margins of 1994 and 2032), each also asserted apart from SE's deflected value (PA3 §7, R13).
- The identities of PA3 §2.7, each where it is checked: I1–I5 and I8's interpolant checks (at each saṃkrānti and each
  margin's new moon) for 2020–2030 and the kṣaya years of PA3 §4.8 (LAHIRI's five under LAHIRI, RAMAN's five under
  RAMAN); I3 and I4 in the float cases of PA3 §4.7, as PA3 §2.7 states their exceptions; I6's tiling, end(year) =
  start(year + 1), for 2020–2030; I7 and I9 on V1 (2026). I6's start = yearStart and I8's bit-for-bit equality with
  transit_series are not asserted: calendar_year takes `start` from year_start and `sun` from transit_series.
- The section "calendar-year-ext" (PA3 §6): key order, year, settings, refusal, tolerances, dump wiring, variant file.

The NAOJ-R rows below are transcribed from PA3 §4.3–§4.4 and §5.1 and were read again on the page itself
(https://eco.mtk.nao.ac.jp/koyomi/wiki/A5A4A5F3A5C9CEF12FRasi.html, 2026-12-11): every instant and label as printed.
Each label is assigned to the new moon that opens its lunation (PA3 §5.1 "Reading").

Run with pytest:
    python -I -m pytest oracle/tests/test_calendar_year.py
"""

# Run as a script (python -I oracle/tests/test_<unit>.py [more test files, pytest options]): the same run under pytest,
# whose conftest.py puts the oracle's modules on sys.path before the imports below. The further arguments are passed
# on, so the glob form python -I oracle/tests/test_*.py runs every file it names, not the first alone.
if __name__ == "__main__":
    import sys

    import pytest

    raise SystemExit(pytest.main(["-q", "-p", "no:cacheprovider", __file__, *sys.argv[1:]]))

import functools
import math
import os

import pytest
import swisseph as swe

import _vec
from _vec import Checker

import calendar_year as cy
import compare
import dump
import dump_settings
import panchanga as p
import panchanga_ext as x
import series as S
from variants import run as variants

SEC = 1.0 / 86400
MIN = 60 * SEC
DERIVED = 1 * SEC  # PA3 §4: a derived instant is compared at 1 s
HOURS_TOL = 1.0 / 3600  # PA3 §4: 1 s of hours
ARCMIN_TOL = 1e-3  # PA3 §4
ROOT_TOL = 0.01 * SEC + 1e-3 * SEC  # PS §9.1: two bracket ends of one crossing, 10 ms apart at most (+1 ms of float)
IST, UT = 5.5, 0.0
DELHI = (28.63576, 77.22445)  # PA3 §4.2 (T1-01 names Delhi); panchanga §2.5.9

# Month and sign indices (PA3 §0)
CAITRA, VAISAKHA, JYESTHA, ASADHA, SRAVANA, BHADRAPADA, ASVINA, KARTIKA, MARGASIRSA, PAUSA, MAGHA, PHALGUNA = range(12)
MESA, VRSABHA, MITHUNA, KARKA, SIMHA, KANYA, TULA, VRSCIKA, DHANU, MAKARA, KUMBHA, MINA = range(12)

USER_T0 = {"core.ayanamsa.userT0JdTt": 2451545.0, "core.ayanamsa.userAyanT0Kind": "mean"}  # PA3 §4.7


def at(text, offset_hours):
    """'YYYY-MM-DD hh:mm[:ss.ss]' civil time at `offset_hours` east of UT -> JD UT."""
    date, time = text.split()
    y, m, d = (int(v) for v in date.split("-"))
    parts = time.split(":")
    hours = int(parts[0]) + int(parts[1]) / 60 + (float(parts[2]) / 3600 if len(parts) > 2 else 0.0)
    return swe.julday(y, m, d, hours - offset_hours, swe.GREG_CAL)


def civil(jd, offset_hours):
    """The civil date 'YYYY-MM-DD' of the instant jd at `offset_hours` east of UT."""
    y, m, d, _h = swe.revjul(jd + offset_hours / 24, swe.GREG_CAL)
    return "%04d-%02d-%02d" % (y, m, d)


def s_of(cal="LAHIRI", af=True, **extra):
    patch = {"panchanga.calendarAyanamsa": cal, cy.AF_KEY: af}
    patch.update(extra)
    return cy.settings(patch)


def _user(deg, af=True):
    """PA3 §4.7's USER calendar ayanāṃśa: userAyanT0Deg `deg` at t0 J2000, mean."""
    return s_of("USER", af, **dict(USER_T0, **{"core.ayanamsa.userAyanT0Deg": deg}))


@functools.lru_cache(maxsize=None)
def record(year, cal="LAHIRI", af=True, user_deg=None):
    """The oracle's CalendarYear (pyswisseph's built-in ΔT, as the derived vectors); `user_deg` with cal USER."""
    return cy.calendar_year(year, s_of(cal, af) if user_deg is None else _user(user_deg, af))


def month_at(rec, start):
    """The month of `rec` that starts at `start` (within 1 s)."""
    found = [m for m in rec["months"] if abs(m["start"] - start) <= DERIVED]
    assert len(found) == 1, "no single month starts at %r" % start
    return found[0]


def check_month(c, label, m, start, end, name, adhika=False, kshaya=False):
    c.close(label + " start", m["start"], start, DERIVED)
    c.close(label + " end", m["end"], end, DERIVED)
    c.eq(label + " name, adhika, kshayaFollows", (m["name"], m["adhika"], m["kshayaFollows"]), (name, adhika, kshaya))


def check_margins(c, label, got, want):
    """want: [(new moon JD, saṃkrānti JD, sign, hours, arcmin)]."""
    c.eq(label + " count", len(got), len(want))
    for g, (nm, sk, sign, hours, arcmin) in zip(got, want):
        tag = "%s %d" % (label, sign)
        c.close(tag + " newMoonJdUt", g["newMoonJdUt"], nm, DERIVED)
        c.close(tag + " sankrantiJdUt", g["sankrantiJdUt"], sk, DERIVED)
        c.eq(tag + " sign", g["sign"], sign)
        c.close(tag + " hours", g["hours"], hours, HOURS_TOL)
        c.close(tag + " arcmin", g["arcmin"], arcmin, ARCMIN_TOL)


# ------------------------------------------------------------------------------------------------ V1: 2026 (PA3 §4.2)

V1_START, V1_END = 2461118.557974994, 2461502.493867159
V1_NEW_MOONS = ["2026-03-19 06:53:29.04", "2026-04-17 17:21:48.56", "2026-05-17 01:31:03.13", "2026-06-15 08:24:10.45",
                "2026-07-14 15:13:37.27", "2026-08-12 23:06:45.34", "2026-09-11 08:57:00.28", "2026-10-10 21:20:05.44",
                "2026-11-09 12:32:07.29", "2026-12-09 06:21:51.49", "2027-01-08 01:54:23.61", "2027-02-06 21:26:07.64",
                "2027-03-08 14:59:29.37", "2027-04-07 05:21:10.12"]
V1_NAMES = [CAITRA, VAISAKHA, JYESTHA, JYESTHA, ASADHA, SRAVANA, BHADRAPADA, ASVINA, KARTIKA, MARGASIRSA, PAUSA, MAGHA,
            PHALGUNA]
V1_SANKRANTIS = ["2026-04-14 09:32:39.08", "2026-05-15 06:22:02.28", "2026-06-15 12:53:00.65", "2026-07-16 23:39:22.86",
                 "2026-08-17 07:58:45.86", "2026-09-17 07:52:57.82", "2026-10-17 19:51:42.10", "2026-11-16 19:43:12.89",
                 "2026-12-16 10:25:02.64", "2027-01-14 21:10:25.64", "2027-02-13 10:09:05.04", "2027-03-15 07:00:05.95"]
V1_MARGINS = [(2461177.334063947, 2461175.536137462, VRSABHA, -43.150236, -104.063661),
              (2461206.620954275, 2461206.807646453, MITHUNA, 4.480612, 10.704843)]


def test_v1_2026_lahiri():
    """PA3 §4.2 V1: the T1-01 acceptance. Adhika Jyeṣṭha, the new moon 4.48 h before the Mithuna saṃkrānti (10.7′)."""
    c = Checker("PA3 V1 2026 LAHIRI")
    r = record(2026)
    c.close("start", r["start"], V1_START, DERIVED)
    c.close("end", r["end"], V1_END, DERIVED)
    c.eq("calendarAyanamsa", r["calendarAyanamsa"], "LAHIRI")
    c.eq("J", len(r["months"]), 13)
    for i, m in enumerate(r["months"]):
        check_month(c, "month %d" % i, m, at(V1_NEW_MOONS[i], IST), at(V1_NEW_MOONS[i + 1], IST), V1_NAMES[i],
                    adhika=(i == 2))
    c.eq("sankranti signs", [k["sign"] for k in r["sankrantis"]], list(range(12)))
    for k, text in zip(r["sankrantis"], V1_SANKRANTIS):
        c.close("sankranti %d" % k["sign"], k["jdUt"], at(text, IST), DERIVED)
    check_margins(c, "margin", r["margins"], V1_MARGINS)
    # PA3 §4.2 working: hours = (s − nm)·24; at the new moon λS = 59.821585961° (the series interpolant), so
    # arcmin = (60 − 59.821585961)·60 = 10.7048. arcmin itself reads the ephemeris λS (PA3 §2.4), the same within 2e-8°:
    # the interpolant exceeds it by 1.77e-8° in the oracle (PA3 §4.2), inside the series' declared error (SKY §3.4).
    mithuna = r["margins"][1]
    c.close("Mithuna hours working", mithuna["hours"], (mithuna["sankrantiJdUt"] - mithuna["newMoonJdUt"]) * 24, 1e-12)
    lam = S.interpolate(r["sun"]["patches"], "lon", "speed", mithuna["newMoonJdUt"], True)
    c.close("Mithuna λS at the new moon (interpolant)", lam, 59.821585961, 1e-9, angle=True)
    c.close("Mithuna λS: interpolant − ephemeris", lam - (60 - mithuna["arcmin"] / 60), 1.77e-8, 5e-11)
    c.eq("Mithuna λS: within 2e-8° of the ephemeris", abs(lam - (60 - mithuna["arcmin"] / 60)) < 2e-8, True)
    c.close("Mithuna arcmin working", (60 - lam) * 60, 10.7048, 5e-5)
    c.eq("source", r["source"], cy.SOURCE)
    c.done()


def test_v1_sun_series():
    """PA3 §4.2 `sun`: one patch, the three samples (1e-9° and 1e-9 °/d), and the interpolant at the Vṛṣabha and Mithuna
    saṃkrāntis (I8)."""
    c = Checker("PA3 V1 sun")
    r = record(2026)
    sun = r["sun"]
    c.eq("body, maxErrorDeg", (sun["body"], sun["maxErrorDeg"]), ("Su", 1e-6))
    c.eq("patches", [(q["t0"], q["stepDays"], q["n"]) for q in sun["patches"]], [(2461118.0, 1.0, 386)])
    q = sun["patches"][0]
    for j, lon, speed in ((0, 333.671141041, 0.995184057), (192, 159.190114064, 0.979943692),
                          (385, 353.209093366, 0.984076590)):
        c.close("lon[%d]" % j, q["lon"][j], lon, 1e-9, angle=True)
        c.close("speed[%d]" % j, q["speed"][j], speed, 1e-9)
    for sign, want in ((VRSABHA, 30.000000077), (MITHUNA, 60.000000020)):
        t = r["sankrantis"][sign]["jdUt"]
        c.close("interpolant at saṃkrānti %d" % sign, S.interpolate(sun["patches"], "lon", "speed", t, True), want,
                1e-9, angle=True)
    c.done()


def test_v1_sankrantis_against_solcross():
    """PA3 §4.2: the 2026 saṃkrāntis agree with an independent root finder, Swiss Ephemeris solcross_ut on the sidereal
    Sun (panchanga §9.1, §17.5), within 0.1 s (solcross_ut's 1 mas is 0.024 s of solar motion)."""
    c = Checker("PA3 V1 solcross")
    for cal in ("LAHIRI", "RAMAN"):
        r = record(2026, cal)
        with p.basis(p.cal_settings(s_of(cal))):
            p.f_sun(r["start"])  # sets the basis's sidereal mode for solcross_ut
            t = r["start"]
            for k in r["sankrantis"]:
                t = swe.solcross_ut(30.0 * k["sign"], t, swe.FLG_SWIEPH | swe.FLG_SIDEREAL)
                c.close("%s %d" % (cal, k["sign"]), k["jdUt"], t, 0.1 * SEC)
    c.done()


# PA3 §4.2, the same year under the other calendar ayanāṃśas: (cal, adhika month index and name, margins (IST
# saṃkrānti, the new moon it belongs to, sign, hours, arcmin)). The TRUE_PUSHYA row is §4.2's, derived under SCOPE
# ruling C1. SE's deflected ayanāṃśa, which the oracle's roots read before they followed C1 (PA3 R13), gives
# 08:17:25.46, −24.112497, −57.618657 and 18:58:59.74, +27.756240, +66.218987: 0.24 s and 0.72 s and 1.6e-4′ and
# 4.4e-4′ from the row, inside DERIVED, HOURS_TOL and ARCMIN_TOL, so the row holds on both sides of R13 (PA3 §7).
V1_OTHERS = [
    ("RAMAN", 3, ASADHA, [("2026-06-14 00:33:57.89", 3, MITHUNA, -31.836821, -76.073234),
                          ("2026-07-15 11:17:02.90", 4, KARKA, 20.057118, 47.849032)]),
    ("YUKTESHWAR", 3, ASADHA, [("2026-06-14 02:16:25.27", 3, MITHUNA, -30.129217, -71.992514),
                               ("2026-07-15 12:59:40.61", 4, KARKA, 21.767594, 51.929752)]),
    ("TRUE_PUSHYA", 3, ASADHA, [("2026-06-14 08:17:25.22", 3, MITHUNA, -24.112563, -57.618819),
                                ("2026-07-15 18:58:59.02", 4, KARKA, 27.756041, 66.218543)]),
    ("KRISHNAMURTI", 2, JYESTHA, [("2026-05-15 03:57:30.97", 2, VRSABHA, -45.558932, -109.874798),
                                  ("2026-06-15 10:27:04.29", 3, MITHUNA, 2.048288, 4.893706)]),
]


@pytest.mark.parametrize("cal, i, name, margins", V1_OTHERS, ids=[v[0] for v in V1_OTHERS])
def test_v1_other_calendar_ayanamsas(cal, i, name, margins):
    """PA3 §4.2: Adhika Āṣāḍha under RAMAN, YUKTESHWAR and TRUE_PUSHYA (derived only: no almanac on these ayanāṃśas);
    Adhika Jyeṣṭha under KRISHNAMURTI. The chain is V1's (I7); only the names and the margins change."""
    c = Checker("PA3 V1 " + cal)
    r, lahiri = record(2026, cal), record(2026)
    c.eq("calendarAyanamsa", r["calendarAyanamsa"], cal)
    c.eq("J", len(r["months"]), 13)
    for k, (m, ml) in enumerate(zip(r["months"], lahiri["months"])):  # I7
        c.close("month %d start (I7)" % k, m["start"], ml["start"], ROOT_TOL)
        c.close("month %d end (I7)" % k, m["end"], ml["end"], ROOT_TOL)
    names = ([CAITRA, VAISAKHA] + ([JYESTHA, JYESTHA, ASADHA] if name == JYESTHA else [JYESTHA, ASADHA, ASADHA])
             + V1_NAMES[5:])
    c.eq("names", [m["name"] for m in r["months"]], names)
    c.eq("adhika", [k for k, m in enumerate(r["months"]) if m["adhika"]], [i])
    c.eq("no kṣaya", [m["kshayaFollows"] for m in r["months"]], [False] * 13)
    check_month(c, "adhika", r["months"][i], at(V1_NEW_MOONS[i], IST), at(V1_NEW_MOONS[i + 1], IST), name, adhika=True)
    check_margins(c, "margin", r["margins"], [(at(V1_NEW_MOONS[k], IST), at(text, IST), sign, hours, arcmin)
                                              for text, k, sign, hours, arcmin in margins])
    c.done()


def test_v1_krishnamurti_arcmin_is_exact():
    """PA3 §2.4: KRISHNAMURTI lies 5.81′ below Lahiri in 2026, and its Mithuna margin is 10.70′ − 5.81′ = 4.89′: the
    new moon does not move with the ayanāṃśa, so arcmin moves by the ayanāṃśa difference alone."""
    nm = record(2026)["margins"][1]["newMoonJdUt"]
    with p.basis(p.cal_settings(s_of("LAHIRI"))):
        lam_l = p.f_sun(nm)
    with p.basis(p.cal_settings(s_of("KRISHNAMURTI"))):
        lam_k = p.f_sun(nm)
    diff = (lam_k - lam_l) * 60
    assert round(diff, 2) == 5.81
    lahiri, kp = record(2026)["margins"][1]["arcmin"], record(2026, "KRISHNAMURTI")["margins"][1]["arcmin"]
    assert kp == pytest.approx(lahiri - diff, abs=1e-9) and round(kp, 2) == 4.89


# --------------------------------------------------------------------- TRUE_REVATI under SCOPE ruling C1 (PA3 §2.5, §7)

# PA3 §2.5 "The record's instants follow C1", derived under C1 (PA3 §0): the Meṣa saṃkrānti, 0.17 d after the ζ Psc
# passage, (year, IST under C1, IST under SE's deflected ayanāṃśa, which the oracle's roots read before PA3 R13).
REVATI_MESA = [(2025, "2025-04-10 05:54:49.84", "2025-04-10 05:54:23.87"),
               (1994, "1994-04-10 07:06:20.85", "1994-04-10 07:05:55.02"),
               (2032, "2032-04-10 00:48:05.62", "2032-04-10 00:47:39.66")]
# The margin at the Adhika Vaiśākha's start, on the Meṣa boundary: (year, IST new moon, IST saṃkrānti, hours, arcmin
# under C1, arcmin under SE's deflected ayanāṃśa).
REVATI_MARGINS = [(1994, "1994-04-11 05:47:05.64", "1994-04-10 07:06:20.85", -22.679110, -55.677832, -55.684661),
                  (2032, "2032-04-10 08:09:31.06", "2032-04-10 00:48:05.62", -7.357065, -18.066568, -18.080319)]


@pytest.mark.parametrize("year, c1, deflected", REVATI_MESA, ids=[str(v[0]) for v in REVATI_MESA])
def test_true_revati_mesa_sankranti_under_c1(year, c1, deflected):
    """PA3 §2.5 and §7: under TRUE_REVATI the record's Meṣa saṃkrānti, s[0], is C1's to 1 s and lies over 25 s from SE's
    deflected root. This test pins these instants on the oracle's side, as the engine's test does on its side, and fails
    if PA3 R13 is undone. §6's TRUE_REVATI patch holds the twins to each other on the Meṣa saṃkrānti of the years its
    cases fall in, and on a Meṣa-boundary margin where a swept year has one, not in these years (SCOPE ruling C34)."""
    c = Checker("PA3 §2.5 TRUE_REVATI %d" % year)
    s0 = record(year, "TRUE_REVATI")["sankrantis"][0]
    c.eq("sign", s0["sign"], MESA)
    c.close("Meṣa saṃkrānti", s0["jdUt"], at(c1, IST), DERIVED)
    c.eq("over 25 s from SE's deflected root", abs(s0["jdUt"] - at(deflected, IST)) > 25 * SEC, True)
    c.done()


@pytest.mark.parametrize("year, nm, sk, hours, arcmin, deflected", REVATI_MARGINS,
                         ids=[str(v[0]) for v in REVATI_MARGINS])
def test_true_revati_mesa_margin_under_c1(year, nm, sk, hours, arcmin, deflected):
    """PA3 §2.5 and §7: TRUE_REVATI 1994 and 2032 are each a Caitra then an Adhika Vaiśākha; the margin at the Adhika
    Vaiśākha's start, of sign Meṣa, is C1's (saṃkrānti to 1 s, hours and arcmin to PA3 §4's tolerances), and its arcmin
    lies over ARCMIN_TOL from SE's deflected value, so §6's arcmin tolerance cannot pass the deflected root. This test
    pins these values on the oracle's side, as the engine's test does on its side, and fails if PA3 R13 is undone. §6's
    TRUE_REVATI patch holds the twins to each other on a Meṣa-boundary margin only where a swept year has one, not in
    these years (SCOPE ruling C34)."""
    c = Checker("PA3 §2.5 TRUE_REVATI margin %d" % year)
    r = record(year, "TRUE_REVATI")
    c.eq("Caitra, Adhika Vaiśākha", [(m["name"], m["adhika"]) for m in r["months"][:2]],
         [(CAITRA, False), (VAISAKHA, True)])
    found = [g for g in r["margins"] if abs(g["newMoonJdUt"] - r["months"][1]["start"]) <= ROOT_TOL]
    check_margins(c, "margin at the Adhika Vaiśākha's start", found, [(at(nm, IST), at(sk, IST), MESA, hours, arcmin)])
    c.eq("arcmin over ARCMIN_TOL from SE's deflected value", [abs(g["arcmin"] - deflected) > ARCMIN_TOL for g in found],
         [True])
    c.done()


# ------------------------------------------------------------------------------------------- X1–X4 (PA3 §4.1, §4.2)

def test_x1_x2_adhika_jyeshtha_2026():
    """X1: DRIK-DP 2026-06-05 and 2026-06-15 print "Jyeshtha (Adhik)": the sunrise of each day at New Delhi (DRIK's
    upperLimbRefracted sunrise, ruling R-J; the masa of a day is the one at sunrise, panchanga §12.4) lies in the Adhika
    Jyeṣṭha month. X2: HP-GA, "Gujarati Adhik Jyeshta Maas 2026 begins on 17 May and ends on 15 June"."""
    c = Checker("PA3 X1 X2")
    m = record(2026)["months"][2]
    c.eq("Adhika Jyeṣṭha", (m["name"], m["adhika"]), (JYESTHA, True))
    for day in (5, 15):
        sr = p.sunrise_on_civil_date(2026, 6, day, DELHI[0], DELHI[1], "upperLimbRefracted")
        c.eq("2026-06-%02d sunrise inside" % day, m["start"] <= sr < m["end"], True)
    c.eq("begins (IST)", civil(m["start"], IST), "2026-05-17")
    c.eq("ends (IST)", civil(m["end"], IST), "2026-06-15")
    c.done()


def test_x3_pac_new_moons():
    """X3: PAC-PH (panchanga §17.3), the eleven new moons that bound V1's first eleven months, IST to the minute, ±1 min."""
    c = Checker("PA3 X3 PAC-PH")
    pac = ["2026-03-19 06:53", "2026-04-17 17:22", "2026-05-17 01:31", "2026-06-15 08:24", "2026-07-14 15:14",
           "2026-08-12 23:07", "2026-09-11 08:57", "2026-10-10 21:20", "2026-11-09 12:32", "2026-12-09 06:22",
           "2027-01-08 01:54"]
    r = record(2026)
    for m, text in zip(r["months"], pac):
        c.close("new moon " + text, m["start"], at(text, IST), 1 * MIN)
    c.done()


def test_drik_mithuna_sankranti():
    """PA3 §4.2: DRIK-DP 2026-06-15 prints Sun "Vrishabha upto 12:59 PM" (panchanga §17.5): Drik's minute minus the
    engine's 12:53:00.65 lies in panchanga §2.5.9's band for Drik saṃkrāntis, [+5, +12] min. The 4.48 h margin is far
    larger than Drik's lag."""
    s = record(2026)["sankrantis"][MITHUNA]["jdUt"]
    lo, hi = (at("2026-06-15 12:59", IST) - s) / MIN, (at("2026-06-15 13:00", IST) - s) / MIN
    assert 5 <= lo and hi <= 12, (lo, hi)


def test_x4_adhika_chaitra_2029():
    """X4: DRIK-DP 2029-03-20 "Chaitra (Adhik)" and 2029-04-20 "Chaitra" (panchanga §13.1, §17.6): 2029 starts with
    Adhika Caitra, then nija Caitra. Each civil day (IST) lies wholly inside its month."""
    c = Checker("PA3 X4")
    r = record(2029)
    for i, day, adhika in ((0, "2029-03-20", True), (1, "2029-04-20", False)):
        m = r["months"][i]
        c.eq(day + " month", (m["name"], m["adhika"]), (CAITRA, adhika))
        c.eq(day + " inside", m["start"] <= at(day + " 00:00", IST) and at(day + " 24:00", IST) <= m["end"], True)
    c.done()


# --------------------------------------------------------------------------------------- V2, V3 (PA3 §4.3, §4.4)

V2_START, V2_END = 2438114.006691754, 2438468.592897475
V3_START, V3_END = 2445053.928801358, 2445437.832162738


def test_v2_1963():
    """PA3 §4.3 V2 (derived): 1963 under Lahiri, a kṣaya year of 12 months; 1964 opens with Adhika Caitra."""
    c = Checker("PA3 V2 1963")
    r, r64 = record(1963), record(1964)
    c.close("start", r["start"], V2_START, DERIVED)
    c.eq("start (IST)", civil(r["start"], IST), "1963-03-25")
    c.close("end", r["end"], V2_END, DERIVED)
    c.eq("J", len(r["months"]), 12)
    rows = [("1963-09-18 02:20:42.59", ASVINA, False, False), ("1963-10-17 18:12:39.56", KARTIKA, True, False),
            ("1963-11-16 12:20:16.50", KARTIKA, False, True), ("1963-12-16 07:36:15.04", PAUSA, False, False),
            ("1964-01-15 02:13:28.49", MAGHA, False, False), ("1964-02-13 18:31:08.99", PHALGUNA, False, False),
            ("1964-03-14 07:43:46.34", CAITRA, True, False), ("1964-04-12 18:07:23.52", CAITRA, False, False),
            ("1964-05-12 02:31:36.79", VAISAKHA, False, False)]
    for k, (text, name, adhika, kshaya) in enumerate(rows[:-1]):
        rec = r if k < 6 else r64
        m = month_at(rec, at(text, IST))
        check_month(c, text, m, at(text, IST), at(rows[k + 1][0], IST), name, adhika, kshaya)
    c.eq("1964 starts with Adhika Caitra", (r64["months"][0]["name"], r64["months"][0]["adhika"]), (CAITRA, True))
    c.close("1964 start = 1963 end", r64["start"], r["end"], ROOT_TOL)
    sk = ["1963-04-14 05:39:31.81", "1963-05-15 02:33:32.39", "1963-06-15 09:13:03.70", "1963-07-16 20:08:54.62",
          "1963-08-17 04:34:44.59", "1963-09-17 04:29:55.57", "1963-10-17 16:24:28.58", "1963-11-16 16:09:36.80",
          "1963-12-16 06:46:24.84", "1964-01-14 17:29:39.95", "1964-02-13 06:28:52.12", "1964-03-14 03:21:48.68"]
    for k, text in zip(r["sankrantis"], sk):
        c.close("sankranti %d" % k["sign"], k["jdUt"], at(text, IST), DERIVED)
    c.close("1964 Meṣa", r64["sankrantis"][MESA]["jdUt"], at("1964-04-13 11:52:06.36", IST), DERIVED)
    check_margins(c, "1963", r["margins"], [
        (2438320.029624581, at("1963-10-17 16:24:28.58", IST), TULA, -1.803052, -4.474730),
        (2438349.784913182, at("1963-11-16 16:09:36.80", IST), VRSCIKA, 3.822305, 9.633048),
        (2438379.587674081, at("1963-12-16 06:46:24.84", IST), DHANU, -0.830611, -2.113483)])
    check_margins(c, "1964", r64["margins"], [
        (at("1964-03-14 07:43:46.34", IST), at("1964-03-14 03:21:48.68", IST), MINA, -4.366018, -10.884096),
        (at("1964-04-12 18:07:23.52", IST), at("1964-04-13 11:52:06.36", IST), MESA, 17.745234, 43.492713)])
    c.eq("1964 Mīna margin precedes start", r64["margins"][0]["sankrantiJdUt"] < r64["start"], True)
    c.done()


def test_v2_margins_from_naoj():
    """PA3 §4.3 (derived from published): the 1963 margins from NAOJ-R's printed instants, saṃkrānti − new moon:
    16h24.4m − 18h12.6m = −108.2 min (−1.803 h); 16h09.5m − 12h20.3m = +229.2 min (+3.820 h); 6h46.4m − 7h36.2m =
    −49.8 min (−0.830 h). Each printed instant is good to ±0.5 min, so a difference to 1 min."""
    c = Checker("PA3 V2 NAOJ-R margins")
    for g, minutes in zip(record(1963)["margins"], (-108.2, 229.2, -49.8)):
        c.close("margin %d (min)" % g["sign"], g["hours"] * 60, minutes, 1.0)
    c.done()


def test_v3_1982():
    """PA3 §4.4 V3 (derived): 1982 under Lahiri, a kṣaya year of 13 months (= 12 + 2 − 1, I4)."""
    c = Checker("PA3 V3 1982")
    r, r83 = record(1982), record(1983)
    c.close("start", r["start"], V3_START, DERIVED)
    c.eq("start (IST)", civil(r["start"], IST), "1982-03-25")
    c.close("end", r["end"], V3_END, DERIVED)
    c.eq("J", len(r["months"]), 13)
    rows = [("1982-09-17 17:39:05.39", ASVINA, True, False), ("1982-10-17 05:34:06.67", ASVINA, False, False),
            ("1982-11-15 20:39:54.17", KARTIKA, False, False), ("1982-12-15 14:48:03.55", MARGASIRSA, False, False),
            ("1983-01-14 10:37:46.70", PAUSA, False, True), ("1983-02-13 06:01:49.33", PHALGUNA, True, False),
            ("1983-03-14 23:13:25.67", PHALGUNA, False, False), ("1983-04-13 13:28:18.86", CAITRA, False, False)]
    for k, (text, name, adhika, kshaya) in enumerate(rows[:-1]):
        check_month(c, text, month_at(r, at(text, IST)), at(text, IST), at(rows[k + 1][0], IST), name, adhika, kshaya)
    c.eq("1983 starts with Caitra", (r83["months"][0]["name"], r83["months"][0]["adhika"]), (CAITRA, False))
    c.close("1983 start", r83["start"], at(rows[-1][0], IST), DERIVED)
    c.eq("12 + adhika − kṣaya (I4)", 12 + sum(m["adhika"] for m in r["months"]) - sum(m["kshayaFollows"]
                                                                                       for m in r["months"]), 13)
    sk = {KANYA: "1982-09-17 01:22:57.66", TULA: "1982-10-17 13:16:57.32", VRSCIKA: "1982-11-16 13:01:35.08",
          DHANU: "1982-12-16 03:37:43.08", MAKARA: "1983-01-14 14:20:41.75", KUMBHA: "1983-02-13 03:20:33.88",
          MINA: "1983-03-15 00:14:56.30"}
    for sign, text in sk.items():
        c.close("sankranti %d" % sign, r["sankrantis"][sign]["jdUt"], at(text, IST), DERIVED)
    check_margins(c, "1982", r["margins"], [
        (at(rows[0][0], IST), at(sk[KANYA], IST), KANYA, -16.268814, -39.690992),
        (at(rows[1][0], IST), at(sk[TULA], IST), TULA, 7.714070, 19.142769),
        (at(rows[4][0], IST), at(sk[MAKARA], IST), MAKARA, 3.715293, 9.464834),
        (at(rows[5][0], IST), at(sk[KUMBHA], IST), KUMBHA, -2.687625, -6.795618),
        (at(rows[6][0], IST), at(sk[MINA], IST), MINA, 1.025175, 2.555675)])
    c.done()


# ------------------------------------------------------------------------------------------- X5: NAOJ-R (PA3 §5.1)

# PA3 §5.1 / NAOJ-R, IST to 0.1 min: ("nm", date, h, m, label month, status) for a new moon with the label of the
# lunation it opens; ("sk", date, h, m, sign) for a saṃkrānti. Status: "samsarpa", "amhaspati" (the label names the
# dropped month), "mala" (Mala/Adhika), "shuddha" (Śuddha/Nija), "convention" (a plain label one name ahead of the
# engine's, 1982, PA3 §5.1), or None (a plain label equal to the engine's name).
NAOJ_1963 = [
    ("sk", "1963-10-17", 16, 24.4, TULA),
    ("nm", "1963-10-17", 18, 12.6, KARTIKA, "samsarpa"),  # Kārtika (Saṃsarpa)
    ("nm", "1963-11-16", 12, 20.3, MARGASIRSA, "amhaspati"),  # Mārgaśīrṣa (Kṣaya – Aṃhaspati), or second Kārtika
    ("sk", "1963-11-16", 16, 9.5, VRSCIKA),
    ("sk", "1963-12-16", 6, 46.4, DHANU),
    ("nm", "1963-12-16", 7, 36.2, PAUSA, None),
    ("sk", "1964-01-14", 17, 29.6, MAKARA),
    ("nm", "1964-01-15", 2, 13.4, MAGHA, None),
    ("sk", "1964-02-13", 6, 28.8, KUMBHA),
    ("nm", "1964-02-13", 18, 31.1, PHALGUNA, None),
    ("sk", "1964-03-14", 3, 21.7, MINA),
    ("nm", "1964-03-14", 7, 43.7, CAITRA, "mala"),  # Caitra (Mala/Adhika)
    ("nm", "1964-04-12", 18, 7.3, CAITRA, "shuddha"),  # Caitra (Śuddha/Nija)
    ("sk", "1964-04-13", 11, 51.9, MESA),
    ("nm", "1964-05-12", 2, 31.6, VAISAKHA, None),
]
NAOJ_1982 = [
    ("sk", "1982-09-17", 1, 25.8, KANYA),  # notCompared: engine −2.84 min (PA3 §5.1 "The exception")
    ("nm", "1982-09-17", 17, 39.1, ASVINA, "samsarpa"),  # Āśvina (Saṃsarpa)
    ("nm", "1982-10-17", 5, 34.1, KARTIKA, "convention"),
    ("sk", "1982-10-17", 13, 16.8, TULA),
    ("nm", "1982-11-15", 20, 39.9, MARGASIRSA, "convention"),
    ("sk", "1982-11-16", 13, 1.5, VRSCIKA),
    ("nm", "1982-12-15", 14, 48.0, PAUSA, "convention"),
    ("sk", "1982-12-16", 3, 37.7, DHANU),
    ("nm", "1983-01-14", 10, 37.7, MAGHA, "amhaspati"),  # Māgha (Kṣaya – Aṃhaspati)
    ("sk", "1983-01-14", 14, 20.7, MAKARA),
    ("sk", "1983-02-13", 3, 20.4, KUMBHA),
    ("nm", "1983-02-13", 6, 1.8, PHALGUNA, "mala"),  # Phālguna (Mala/Adhika)
    ("nm", "1983-03-14", 23, 13.4, PHALGUNA, "shuddha"),  # Phālguna (Śuddha/Nija)
    ("sk", "1983-03-15", 0, 14.8, MINA),
    ("nm", "1983-04-13", 13, 28.3, CAITRA, None),
]
NAOJ_NOT_COMPARED = ("sk", "1982-09-17", 1, 25.8, KANYA)
NAOJ_TOL = 0.5 * MIN  # PA3 §4.1 X5


def naoj_jd(row):
    return swe.julday(*(int(v) for v in row[1].split("-")), row[2] + row[3] / 60 - IST, swe.GREG_CAL)


@pytest.mark.parametrize("table, years", [(NAOJ_1963, (1963, 1964)), (NAOJ_1982, (1982, 1983))],
                         ids=["1963-64", "1982-83"])
def test_x5_naoj(table, years):
    """X5, PA3 §5.1: every printed instant ±0.5 min (IST), the Kanyā 1982 row excepted and asserted to differ by more
    than 2 min (so that a correction of the transcription is seen); the saṃsarpa is adhika, the aṃhaspati is the
    kshayaFollows lunation whose dropped name is the printed one, Mala/Adhika is adhika and Śuddha/Nija is not, both with
    the printed name; no other printed lunation is adhika or kṣaya. Naming convention (PA3 §5.1): NAOJ-R counts the 1982
    saṃsarpa as Āśvina itself, so its next three labels are one name ahead of panchanga §12.2's."""
    c = Checker("PA3 X5 NAOJ-R %d-%d" % years)
    recs = [record(y) for y in years]
    months = recs[0]["months"] + recs[1]["months"]
    for row in table:
        t = naoj_jd(row)
        label = "%s %s %02dh%04.1fm" % (row[0], row[1], row[2], row[3])
        if row[0] == "sk":
            got = min((k["jdUt"] for rec in recs for k in rec["sankrantis"] if k["sign"] == row[4]),
                      key=lambda v: abs(v - t))
            if row == NAOJ_NOT_COMPARED:
                c.eq(label + " not compared: differs by more than 2 min", abs(got - t) > 2 * MIN, True)
                c.close(label + " engine − printed (min)", (got - t) / MIN, -2.84, 0.005)
            else:
                c.close(label, got, t, NAOJ_TOL)
            continue
        found = [m for m in months if abs(m["start"] - t) <= NAOJ_TOL]
        c.eq(label + " one engine new moon", len(found), 1)
        if len(found) != 1:
            continue
        m, name, status = found[0], row[4], row[5]
        flags = (m["adhika"], m["kshayaFollows"])
        if status in ("samsarpa", "mala"):
            c.eq(label + " adhika, name", (flags, m["name"]), ((True, False), name))
        elif status == "amhaspati":
            c.eq(label + " kshayaFollows, dropped name", (flags, (m["name"] + 1) % 12), ((False, True), name))
        elif status == "convention":
            c.eq(label + " normal, name one ahead", (flags, (m["name"] + 1) % 12), ((False, False), name))
        else:
            c.eq(label + " normal, name", (flags, m["name"]), ((False, False), name))
    c.done()


def test_x5_naoj_zone_is_ist():
    """PA3 §5.1 "The zone": NAOJ-R states no zone; with IST, engine − printed lies in −0.025 … +0.206 min (1963–64) and
    −0.010 … +0.165 min (1982–83) for the compared rows, at the spec's three decimals."""
    for table, years, lo, hi in ((NAOJ_1963, (1963, 1964), -0.025, 0.206), (NAOJ_1982, (1982, 1983), -0.010, 0.165)):
        recs = [record(y) for y in years]
        instants = [k["jdUt"] for rec in recs for k in rec["sankrantis"]] + [m["start"] for rec in recs
                                                                             for m in rec["months"]]
        rows = [row for row in table if row != NAOJ_NOT_COMPARED]
        assert len(rows) == (15 if years[0] == 1963 else 14)
        diffs = [min((v - naoj_jd(row) for v in instants), key=abs) / MIN for row in rows]
        assert (round(min(diffs), 3), round(max(diffs), 3)) == (lo, hi), (years, min(diffs), max(diffs))


# ----------------------------------------------------------------------------------- X6, X7, X9 (PA3 §4.1, §4.8)

# PA3 §4.8: Lahiri's five kṣaya months (start, IST), with the adhika month before and after: (name, start, lunations)
KSHAYA_LAHIRI = [
    (1822, "1822-12-13", "1823-01-12", (ASVINA, "1822-09-15", 3), (CAITRA, "1823-03-13", 3)),
    (1963, "1963-11-16", "1963-12-16", (KARTIKA, "1963-10-17", 1), (CAITRA, "1964-03-14", 4)),
    (1982, "1983-01-14", "1983-02-13", (ASVINA, "1982-09-17", 4), (PHALGUNA, "1983-02-13", 1)),
    (2123, "2123-12-18", "2124-01-16", (ASVINA, "2123-09-20", 3), (CAITRA, "2124-03-16", 3)),
    (2283, "2284-01-18", "2284-02-17", (ASVINA, "2283-09-22", 4), (CAITRA, "2284-03-18", 2)),
]
# PA3 §4.8's first table: the kept name of each of Lahiri's kṣaya months (the dropped name is the next one)
KSHAYA_KEPT = {1822: MARGASIRSA, 1963: KARTIKA, 1982: PAUSA, 2123: MARGASIRSA, 2283: PAUSA}
KSHAYA_RAMAN = [1814, 1955, 2096, 2115, 2256]  # PA3 §4.8


def test_x6_kshaya_years():
    """X6: OJ-K lists the kṣaya years 1823, 1963, 1983, 2124, 2284 (HP-K: 1983, 2124, 2284). Under Lahiri the record
    years 1822, 1963, 1982, 2123, 2283 each hold one kshayaFollows lunation, and it ends in exactly that civil year
    (IST): 1823-01-12, 1963-12-16, 1983-02-13, 2124-01-16, 2284-02-17."""
    c = Checker("PA3 X6")
    published = [1823, 1963, 1983, 2124, 2284]
    for (year, start, end, _b, _a), pub in zip(KSHAYA_LAHIRI, published):
        k = [m for m in record(year)["months"] if m["kshayaFollows"]]
        c.eq("%d kṣaya count" % year, len(k), 1)
        c.eq("%d kṣaya lunation (IST)" % year, [(civil(m["start"], IST), civil(m["end"], IST)) for m in k],
             [(start, end)])
        c.eq("%d published civil year" % year, int(civil(k[0]["end"], IST)[:4]) if k else None, pub)
    c.done()


def test_x7_sss_kshaya_pattern():
    """X7: SSŚ 6 and HP-K: the kṣaya month falls in Kārttika, Mārgaśīrṣa or Pauṣa (the two-saṃkrānti lunation named by
    its first saṃkrānti, its kept name, PA3 §2.2), with the kept and dropped names of PA3 §4.8's table, and an adhika
    month precedes it and another follows it, one to four lunations away (PA3 §4.8's table, exactly)."""
    c = Checker("PA3 X7 SSŚ")
    for year, start, _end, before, after in KSHAYA_LAHIRI:
        kept = KSHAYA_KEPT[year]
        r0, r1 = record(year), record(year + 1)
        c.close("%d tiles %d" % (year, year + 1), r1["start"], r0["end"], ROOT_TOL)
        months = r0["months"] + r1["months"]
        k = next(i for i, m in enumerate(months) if m["kshayaFollows"])
        c.eq("%d kṣaya starts" % year, civil(months[k]["start"], IST), start)
        c.eq("%d kṣaya name in Kārttika … Pauṣa" % year, months[k]["name"] in (KARTIKA, MARGASIRSA, PAUSA), True)
        c.eq("%d kept, dropped name" % year, (months[k]["name"], (months[k]["name"] + 1) % 12), (kept, (kept + 1) % 12))
        b = max(i for i in range(k) if months[i]["adhika"])
        a = min(i for i in range(k + 1, len(months)) if months[i]["adhika"])
        c.eq("%d adhika before" % year, (months[b]["name"], civil(months[b]["start"], IST), k - b), before)
        c.eq("%d adhika after" % year, (months[a]["name"], civil(months[a]["start"], IST), a - k), after)
        c.eq("%d one to four lunations" % year, (1 <= k - b <= 4, 1 <= a - k <= 4), (True, True))
    for year in KSHAYA_RAMAN:  # SSŚ's months under RAMAN too (PA3 §4.8)
        k = [m["name"] for m in record(year, "RAMAN")["months"] if m["kshayaFollows"]]
        c.eq("RAMAN %d kṣaya in Kārttika … Pauṣa" % year, len(k) == 1 and k[0] in (KARTIKA, MARGASIRSA, PAUSA), True)
    c.done()


def test_x7_records_by_starts_at_adhika_chaitra():
    """X7, PA3 §3 "A kṣaya year" and §4.8's second table: SSŚ's "two adhimāsas within the year" holds within the kṣaya
    year's record only with startsAtAdhikaChaitra false. With it true (the default) the second adhika month of 1822,
    1963, 2123 and 2283 is an Adhika Caitra that opens the next record; 1982's record holds both."""
    def adhika_of(r):
        return len(r["months"]), [(m["name"], civil(m["start"], IST)) for m in r["months"] if m["adhika"]]

    c = Checker("PA3 X7 records")
    for year, _start, _end, before, after in KSHAYA_LAHIRI:
        first, second = (before[0], before[1]), (after[0], after[1])
        t, n = record(year), record(year, af=False)
        c.eq("%d the same start" % year, n["start"], t["start"])
        if after[0] == CAITRA:
            c.eq("%d af true: 12 months, one adhika" % year, adhika_of(t), (12, [first]))
            nxt = record(year + 1)["months"][0]
            c.eq("%d af true: the Adhika Caitra opens %d" % (year, year + 1),
                 (nxt["name"], nxt["adhika"], civil(nxt["start"], IST)), (CAITRA, True, after[1]))
        else:
            c.eq("%d af true: 13 months, both adhika" % year, adhika_of(t), (13, [first, second]))
        c.eq("%d af false: 13 months, both adhika" % year, adhika_of(n), (13, [first, second]))
    c.done()


# The TRUE_CITRA row is PA3 §4.8's, derived under SCOPE ruling C1. SE's deflected ayanāṃśa, which the oracle's roots
# read before they followed C1 (PA3 R13), gives Siṃha 07:41:19.51, +810.85 s, +0.541422′ and −0.542312′ for 2359:
# within these tolerances, so the test holds on both sides of R13.
@pytest.mark.parametrize("cal, year, arc, table", [
    ("LAHIRI", 2137, ("2137-07-18 10:29:30.01", "2137-07-18 10:15:05.31", KARKA, -864.70, -0.573085),
     (2283, "2284-01-18 18:56:41.43", MAKARA, 822.98, 0.582284)),
    ("TRUE_CITRA", 2389, ("2389-08-22 07:27:48.66", "2389-08-22 07:41:19.34", SIMHA, 810.68, 0.541306),
     (2359, "2359-10-23 04:00:04.85", TULA, -787.23, -0.542296)),
])
def test_nearest_pair_by_arc_is_decisive(cal, year, arc, table):
    """PA3 §4.8: under LAHIRI and TRUE_CITRA the pair nearest by arc bounds an Adhika Śrāvaṇa (decisive); the table lists
    another because it ranks by |hours|, and the Sun is slower in July and August."""
    c = Checker("PA3 §4.8 %s %d" % (cal, year))
    r = record(year, cal)
    c.eq("adhika months", [(m["name"], m["adhika"]) for m in r["months"] if m["adhika"]], [(SRAVANA, True)])

    def find(rec, nm_text, sign):
        found = [g for g in rec["margins"] if abs(g["newMoonJdUt"] - at(nm_text, IST)) <= DERIVED and g["sign"] == sign]
        assert len(found) == 1, "no margin at %s" % nm_text
        return found[0]

    nm_text, sk_text, sign, seconds, arcmin = arc
    a = find(r, nm_text, sign)
    c.close("saṃkrānti", a["sankrantiJdUt"], at(sk_text, IST), DERIVED)
    c.close("seconds", a["hours"] * 3600, seconds, 1.0)
    c.close("arcmin", a["arcmin"], arcmin, ARCMIN_TOL)
    t_year, t_text, t_sign, t_seconds, t_arcmin = table
    t = find(record(t_year, cal), t_text, t_sign)
    c.close("table pair seconds", t["hours"] * 3600, t_seconds, 1.0)
    c.close("table pair arcmin", t["arcmin"], t_arcmin, ARCMIN_TOL)
    c.eq("the smaller arc, the larger |hours|", (abs(a["arcmin"]) < abs(t["arcmin"]), abs(a["hours"]) > abs(t["hours"])),
         (True, True))
    c.done()


def test_x9_adhika_kartika_1901_2150():
    """X9: Wikipedia, "Adhika-masa": in 1901–2150 Adhika Kārttika occurs once, in 1963 (Lahiri). By panchanga §12.2 an
    Adhika Kārttika is a lunation whose two new moons both have the Sun in Tulā; its first new moon is then the first
    one after the Tulā saṃkrānti. So each year needs only that new moon and the next."""
    found = []
    with p.basis(p.cal_settings(s_of())):
        for year in range(1901, 2151):
            tula = p.transition_after(p.f_sun, 180.0, swe.julday(year, 9, 20, 0.0, swe.GREG_CAL))
            n1 = cy.new_moon_after(tula)
            n2 = cy.new_moon_after(n1 + cy.CHAIN_START_DAYS)
            if cy.sun_sign(p.f_sun(n1)) == TULA and cy.sun_sign(p.f_sun(n2)) == TULA:
                found.append(civil(n1, IST))
    assert found == ["1963-10-17"]
    m = month_at(record(1963), at("1963-10-17 18:12:39.56", IST))
    assert (m["name"], m["adhika"]) == (KARTIKA, True)


# PA3 §4.8, Adhika Kārttika under Lahiri after 2150 (the independent script's instants, IST): (record year, start, end,
# (Tulā saṃkrānti, hours), (Vṛścika saṃkrānti, hours))
ADHIKA_KARTTIKA_LATER = [
    (2321, "2321-10-22 11:01:47.51", "2321-11-20 20:45:01.57", ("2321-10-22 10:43:40.08", -0.302066),
     ("2321-11-21 11:01:54.76", 14.281443)),
    (2340, "2340-10-22 10:32:24.11", "2340-11-20 21:16:43.21", ("2340-10-22 07:36:04.49", -2.938782),
     ("2340-11-21 07:54:44.35", 10.633651)),
]


@pytest.mark.parametrize("year, start, end, tula, vrscika", ADHIKA_KARTTIKA_LATER,
                         ids=[str(v[0]) for v in ADHIKA_KARTTIKA_LATER])
def test_x9_adhika_kartika_2321_2340(year, start, end, tula, vrscika):
    """PA3 §4.8: the Adhika Kārttika of 2321 and 2340 under Lahiri, its bounds (1 s) and its two margins, the Tulā
    saṃkrānti before its start and the Vṛścika saṃkrānti after its end (instants 1 s, hours 1 s / 3600)."""
    c = Checker("PA3 §4.8 Adhika Kārttika %d" % year)
    r = record(year)
    check_month(c, "Adhika Kārttika", month_at(r, at(start, IST)), at(start, IST), at(end, IST), KARTIKA, adhika=True)
    for nm_text, (sk_text, hours), sign in ((start, tula, TULA), (end, vrscika, VRSCIKA)):
        g = [g for g in r["margins"] if abs(g["newMoonJdUt"] - at(nm_text, IST)) <= DERIVED]
        c.eq("one margin at %s" % nm_text, [q["sign"] for q in g], [sign])
        if g:
            c.close("saṃkrānti %d" % sign, g[0]["sankrantiJdUt"], at(sk_text, IST), DERIVED)
            c.close("hours %d" % sign, g[0]["hours"], hours, HOURS_TOL)
    c.done()


# ------------------------------------------------------------------------------------------- V4–V6 (PA3 §4.5–§4.7)

def test_v4_2029_and_starts_at_adhika_chaitra():
    """PA3 §4.5 V4: 2029 under Lahiri (Adhika Caitra first, its Mīna margin before `start`) and KRISHNAMURTI (Caitra,
    then Adhika Vaiśākha, E6A-X CAL-07's contrast); 2028 and 2029 with startsAtAdhikaChaitra false."""
    c = Checker("PA3 V4")
    r = record(2029)
    c.close("2029 start", r["start"], 2462210.680044949, DERIVED)
    c.close("2029 end", r["end"], 2462594.418440104, DERIVED)
    c.eq("2029 J", len(r["months"]), 13)
    check_month(c, "2029 Adhika Caitra", r["months"][0], at("2029-03-15 09:49:15.88", IST),
                at("2029-04-14 03:10:11.27", IST), CAITRA, adhika=True)
    check_margins(c, "2029", r["margins"], [
        (at("2029-03-15 09:49:15.88", IST), at("2029-03-14 19:23:30.98", IST), MINA, -14.429139, -35.964311),
        (at("2029-04-14 03:10:11.27", IST), at("2029-04-14 03:54:10.68", IST), MESA, 0.733167, 1.796543)])
    c.eq("2029 Mīna margin before start", r["margins"][0]["sankrantiJdUt"] < r["start"], True)
    kp = record(2029, "KRISHNAMURTI")
    c.close("KP start", kp["start"], r["start"], ROOT_TOL)
    c.close("KP end", kp["end"], r["end"], ROOT_TOL)
    check_month(c, "KP Caitra", kp["months"][0], at("2029-03-15 09:49:15.88", IST), at("2029-04-14 03:10:11.27", IST),
                CAITRA)
    check_month(c, "KP Adhika Vaiśākha", kp["months"][1], at("2029-04-14 03:10:11.27", IST),
                at("2029-05-13 19:12:09.55", IST), VAISAKHA, adhika=True)
    check_margins(c, "KP 2029", kp["margins"], [
        (at("2029-04-14 03:10:11.27", IST), at("2029-04-14 01:31:53.38", IST), MESA, -1.638303, -4.014593),
        (at("2029-05-13 19:12:09.55", IST), at("2029-05-14 22:21:25.74", IST), VRSABHA, 27.154495, 65.523863)])
    f28 = record(2028, af=False)
    c.close("2028 af false start", f28["start"], 2461856.688425243, DERIVED)
    c.close("2028 af false end", f28["end"], 2462240.402908266, DERIVED)
    c.eq("2028 af false J", len(f28["months"]), 13)
    check_month(c, "2028 af false last", f28["months"][-1], at("2029-03-15 09:49:15.88", IST),
                at("2029-04-14 03:10:11.27", IST), CAITRA, adhika=True)
    last = f28["margins"][-1]
    c.eq("2028 af false Meṣa margin after end", (last["sign"], last["sankrantiJdUt"] > f28["end"]), (MESA, True))
    c.close("2028 af false Meṣa saṃkrānti", last["sankrantiJdUt"], at("2029-04-14 03:54:10.68", IST), DERIVED)
    f29 = record(2029, af=False)
    c.close("2029 af false start", f29["start"], at("2029-04-14 03:10:11.27", IST), DERIVED)
    c.close("2029 af false end", f29["end"], at("2030-04-03 03:32:33.22", IST), DERIVED)
    c.close("end(2028) = start(2029), af false", f28["end"], f29["start"], ROOT_TOL)
    c.close("af true end(2029) = af false end(2029)", r["end"], f29["end"], ROOT_TOL)
    c.done()


def test_v5_ss_citra_2020():
    """PA3 §4.6 V5: SS_CITRA 2020, Adhika Kārttika decided by a Vṛścika saṃkrānti 30.45 s after the new moon (the
    near-boundary case of panchanga §12.2: within 60 s); Lahiri gives Adhika Āśvina in 2020 instead."""
    c = Checker("PA3 V5")
    r = record(2020, "SS_CITRA")
    c.close("start", r["start"], 2458932.894590497, DERIVED)
    c.close("end", r["end"], 2459316.604753196, DERIVED)
    c.eq("J", len(r["months"]), 13)
    check_month(c, "Adhika Kārttika", month_at(r, at("2020-10-17 01:01:02.79", IST)), at("2020-10-17 01:01:02.79", IST),
                at("2020-11-15 10:37:11.09", IST), KARTIKA, adhika=True)
    c.eq("one adhika", sum(m["adhika"] for m in r["months"]), 1)
    check_margins(c, "margin", r["margins"], [
        (2459139.313226700, at("2020-10-16 10:30:14.78", IST), TULA, -14.513336, -36.005008),
        (2459168.713322759, at("2020-11-15 10:37:41.54", IST), VRSCIKA, 0.008459, 0.021308)])
    g = r["margins"][1]
    c.close("gap (s)", (g["sankrantiJdUt"] - g["newMoonJdUt"]) * 86400, 30.45, 1.0)
    c.eq("within 60 s (sankrantiWithin60s)", abs(g["sankrantiJdUt"] - g["newMoonJdUt"]) < 60 * SEC, True)
    lahiri = [m for m in record(2020)["months"] if m["adhika"]]
    c.eq("Lahiri adhika", [(m["name"], m["adhika"]) for m in lahiri], [(ASVINA, True)])
    if lahiri:
        check_month(c, "Lahiri Adhika Āśvina", lahiri[0], at("2020-09-17 16:30:12.46", IST),
                    at("2020-10-17 01:01:02.79", IST), ASVINA, adhika=True)
    c.done()


def test_v6_repeated_and_skipped_run():
    """PA3 §4.7 V6, USER −49.6° (mean, t0 J2000): the Mīna saṃkrānti falls near 1 January, so year 2021's anchor skips
    the run after 2020-12-31 and repeats year 2022's start; the chain still ends year 2020 at that skipped run."""
    c = Checker("PA3 V6 repeat")
    s = _user(-49.6)
    with p.basis(p.cal_settings(s)):
        c.close("Mīna saṃkrānti after 2020-01-01",
                p.transition_after(p.f_sun, 330.0, swe.julday(2020, 1, 1, 0.0, swe.GREG_CAL)),
                at("2020-01-01 15:39:45.60", UT), DERIVED)
        nxt = p.transition_after(p.f_sun, 330.0, at("2020-01-01 15:39:45.60", UT) + 1)
        c.close("next Mīna saṃkrānti", nxt, at("2020-12-31 21:51:31.93", UT), DERIVED)
        c.close("year 2021's anchor", p.transition_after(p.f_sun, 330.0, swe.julday(2021, 1, 1, 0.0, swe.GREG_CAL)),
                at("2022-01-01 04:06:19.60", UT), DERIVED)
    r20, r21, r22 = (record(y, "USER", user_deg=-49.6) for y in (2020, 2021, 2022))
    c.close("start(2020)", r20["start"], 2458873.404161155, DERIVED)
    c.close("end(2020)", r20["end"], 2459227.708455682, DERIVED)
    c.eq("J(2020)", len(r20["months"]), 12)
    c.close("start(2021)", r21["start"], 2459582.273267090, DERIVED)
    c.eq("calendarYear(2021) = calendarYear(2022)", r21 == r22, True)
    c.eq("end(2020) < start(2021)", r20["end"] < r21["start"], True)
    c.done()


DROPPED_CAITRA = -57.5


def _check_dropped_caitra(c, year, nm_text, mina_text, mesa_text, nm2_text):
    """PA3 §3 "Caitra dropped" under the current basis: the lunation from the new moon at `nm_text` (UT, the Sun in
    Kumbha) to the next (the Sun in Meṣa) holds the Mīna and the Meṣa saṃkrāntis, so it is the kṣaya month Phālguna and
    Caitra is its dropped name; year_start(year) refuses with R2's message, without the field path (PA3 §1 (a))."""
    nm = cy.new_moon_after(at(nm_text, UT) - 1)
    c.close("new moon", nm, at(nm_text, UT), DERIVED)
    c.eq("Sun in Kumbha at it", cy.sun_sign(p.f_sun(nm)), KUMBHA)
    c.close("Mīna saṃkrānti", p.transition_after(p.f_sun, 330.0, nm), at(mina_text, UT), DERIVED)
    c.close("Meṣa saṃkrānti", p.transition_after(p.f_sun, 0.0, nm), at(mesa_text, UT), DERIVED)
    nm2 = cy.new_moon_after(nm + cy.CHAIN_START_DAYS)
    c.close("next new moon", nm2, at(nm2_text, UT), DERIVED)
    c.eq("Sun in Meṣa at it", cy.sun_sign(p.f_sun(nm2)), MESA)
    k = cy.months_of([nm, nm2], [p.f_sun(nm), p.f_sun(nm2)])[0]
    c.eq("the kṣaya month Phālguna, Caitra dropped", (k["name"], k["adhika"], k["kshayaFollows"], (k["name"] + 1) % 12),
         (PHALGUNA, False, True, CAITRA))
    with pytest.raises(cy.CalendarYearError) as e:
        cy.year_start(year, True, "USER")
    c.eq("year_start(%d) refusal (a), no field path" % year, (e.value.code, e.value.message),
         ("INVALID_INPUT", cy.NO_START % (year, "USER")))


def test_v6_dropped_caitra():
    """PA3 §4.7 V6, USER −57.5°: Caitra dropped (the lunation from 2011-12-24 holds the Mīna and the Meṣa saṃkrāntis, so
    it is the kṣaya month Phālguna and Caitra is its dropped name, PA3 §3), so year 2011 has no start (refusal (a)) and
    year 2010 no end (refusal (b)); year 2012 is whole."""
    c = Checker("PA3 V6 Caitra dropped")
    with p.basis(p.cal_settings(_user(DROPPED_CAITRA))):
        _check_dropped_caitra(c, 2011, "2011-12-24 18:06:23.31", "2011-12-24 20:26:04.14", "2012-01-23 07:11:37.60",
                              "2012-01-23 07:39:16.59")
        start = cy.year_start(2010, True, "USER")
        c.close("start(2010)", start, at("2011-01-04 09:02:36.62", UT), DERIVED)
        chain, t = [], start
        for _ in range(13):
            t = cy.new_moon_after(t + cy.CHAIN_START_DAYS)
            chain.append(cy.sun_sign(p.f_sun(t)))
        c.eq("signs of the chain's 13 new moons", chain, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 9, 10, 0])
    for year, message in ((2011, "request.year: " + cy.NO_START % (2011, "USER")),
                          (2010, cy.NO_END % (2010, "USER", 2010))):
        with pytest.raises(cy.CalendarYearError) as e:
            record(year, "USER", user_deg=DROPPED_CAITRA)
        c.eq("%d refusal" % year, (e.value.code, e.value.message), ("INVALID_INPUT", message))
    r12 = record(2012, "USER", user_deg=DROPPED_CAITRA)
    c.close("start(2012)", r12["start"], at("2013-01-11 19:43:37.21", UT), DERIVED)
    c.eq("J(2012)", len(r12["months"]), 12)
    c.eq("end(2012) civil date (UT)", civil(r12["end"], UT), "2014-01-01")
    c.done()


# PA3 §4.7, Caitra dropped elsewhere (UT): (userAyanT0Deg, year, new moon, Mīna saṃkrānti, Meṣa saṃkrānti, next new
# moon)
DROPPED_CAITRA_ELSEWHERE = [
    (-30.0, 1958, "1958-01-19 22:07:47.09", "1958-01-19 23:44:22.61", "1958-02-18 13:58:13.44",
     "1958-02-18 15:38:10.10"),
    (-90.0, 1938, "1938-11-22 00:04:40.44", "1938-11-22 02:54:47.50", "1938-12-21 16:13:36.35",
     "1938-12-21 18:06:40.02"),
]


@pytest.mark.parametrize("deg, year, nm, mina, mesa, nm2", DROPPED_CAITRA_ELSEWHERE,
                         ids=["%g" % v[0] for v in DROPPED_CAITRA_ELSEWHERE])
def test_v6_dropped_caitra_elsewhere(deg, year, nm, mina, mesa, nm2):
    """PA3 §4.7 V6, USER −30° (1958) and −90° (1938, Mīna in November and December): the same structure as at −57.5°,
    a kṣaya Phālguna with Caitra dropped, and the entry refuses the year with refusal (a), prefixed with the field
    path."""
    c = Checker("PA3 V6 Caitra dropped at %g" % deg)
    with p.basis(p.cal_settings(_user(deg))):
        _check_dropped_caitra(c, year, nm, mina, mesa, nm2)
    with pytest.raises(cy.CalendarYearError) as e:
        cy.calendar_year(year, _user(deg))
    c.eq("calendarYear(%d) refusal (a)" % year, (e.value.code, e.value.message),
         ("INVALID_INPUT", "request.year: no amānta month of %d is named Caitra under the calendar ayanāṃśa USER "
          "(Caitra is the dropped name of a kṣaya month)" % year))
    c.done()


def test_v6_range_refusal_start():
    """PA3 §4.7 V6, USER −45.6°: year 1800's new moon at or before its Mīna saṃkrānti precedes JD_UT_MIN, so the entry
    refuses with INVALID_INPUT (refusal (c1)), though the year's Caitra, the next new moon, lies inside the range."""
    s = _user(-45.6)
    with p.basis(p.cal_settings(s)):
        tm = p.transition_after(p.f_sun, 330.0, p.JD_MIN_USABLE + 1e-3)
        caitra = cy.new_moon_after(tm)
        caitra_sign = cy.sun_sign(p.f_sun(caitra))
    assert abs(tm - at("1800-01-02 03:40:41.04", UT)) <= DERIVED
    assert abs(caitra - at("1800-01-25 03:20:59.40", UT)) <= DERIVED
    assert caitra_sign == MINA
    with pytest.raises(cy.CalendarYearError) as e:
        cy.calendar_year(1800, s)
    assert (e.value.code, e.value.message) == ("INVALID_INPUT", cy.BEFORE_RANGE % (1800, "USER"))


def test_v6_range_refusal_end():
    """PA3 §4.7 V6, USER −57.5°: year 2398 starts at 2399-01-07, and the chain's twelfth new moon, 2399-12-27, has the
    Sun in Kumbha; the next search starts after JD_UT_MAX, so the entry refuses with INVALID_INPUT (refusal (c2))."""
    s = _user(DROPPED_CAITRA)
    with p.basis(p.cal_settings(s)):
        tm = p.transition_after(p.f_sun, 330.0, swe.julday(2398, 1, 1, 0.0, swe.GREG_CAL))
        start = cy.year_start(2398, True, "USER")
        last = p.transition_before(p.f_elong, 0.0, at("2399-12-29 00:00", UT))
        last_sign = cy.sun_sign(p.f_sun(last))
    assert abs(tm - at("2398-12-30 02:14:30.73", UT)) <= DERIVED
    assert abs(start - at("2399-01-07 22:38:56.14", UT)) <= DERIVED
    assert abs(last - at("2399-12-27 23:53:43.86", UT)) <= DERIVED
    assert last_sign == KUMBHA
    assert last + cy.CHAIN_START_DAYS > p.JD_MAX_USABLE
    with pytest.raises(cy.CalendarYearError) as e:
        cy.calendar_year(2398, s)
    assert (e.value.code, e.value.message) == ("INVALID_INPUT", cy.AFTER_RANGE % (2398, "USER"))


# PA3 §4.7, a saṃkrānti within 10 ms of a new moon: V1's new moon of 2026-06-15 (months[3]), the Mithuna boundary put on
# it by d0 = 24 + λS(nm) − 60 (λS under USER 24°), and about 5 ms of solar motion (0.957 °/d) either side of it.
FIVE_MS_DEG = 5.5e-8


def _ten_ms_case(deg):
    """The record of 2026 under USER `deg`, V1's new moon of 2026-06-15 and the margin there (sign Mithuna)."""
    r = record(2026, "USER", user_deg=deg)
    nm = record(2026)["months"][3]["start"]
    assert r["months"][3]["start"] == nm, "the new moon does not move with the ayanāṃśa"
    m = [g for g in r["margins"] if g["newMoonJdUt"] == nm]
    assert len(m) == 1 and m[0]["sign"] == MITHUNA
    return r, nm, m[0]


def _lam_at(t, deg):
    with p.basis(p.cal_settings(_user(deg))):
        return p.f_sun(t)


def _d0():
    return 24 + _lam_at(record(2026)["months"][3]["start"], 24.0) - 60


def _i4(r, skip=()):
    """PA3 I4 for the months of r, those listed excepted: [(month index, saṃkrāntis inside, expected)]."""
    out = []
    for i, m in enumerate(r["months"]):
        if i not in skip:
            inside = sum(1 for k in r["sankrantis"] if m["start"] < k["jdUt"] <= m["end"])
            out.append((i, inside, 1 - m["adhika"] + m["kshayaFollows"]))
    return out


def _labels(r, i, j):
    return [(m["name"], m["adhika"]) for m in r["months"][i:j]]


def test_v6_ten_ms_after():
    """PA3 §4.7: the Mithuna saṃkrānti 5 ms after the new moon: Adhika Jyeṣṭha; the margin 0 to 10 ms after the new moon
    with arcmin > 0; I4 holds."""
    r, _nm, m = _ten_ms_case(_d0() + FIVE_MS_DEG)
    assert _labels(r, 2, 4) == [(JYESTHA, True), (JYESTHA, False)]
    assert 0 < m["hours"] * 3600 <= 0.01
    assert m["arcmin"] > 0 and abs(m["arcmin"] - FIVE_MS_DEG * 60) < 1e-7
    assert all(inside == want for _i, inside, want in _i4(r))


def test_v6_ten_ms_before():
    """PA3 §4.7: the Mithuna saṃkrānti 5 ms before the new moon: Jyeṣṭha, then Adhika Āṣāḍha; hours 0 to −10 ms with
    arcmin < 0 (PA3 §2.4 "Signs": never opposite signs); I4 holds."""
    r, _nm, m = _ten_ms_case(_d0() - FIVE_MS_DEG)
    assert _labels(r, 2, 4) == [(JYESTHA, False), (ASADHA, True)]
    assert -0.01 <= m["hours"] * 3600 <= 0
    assert m["arcmin"] < 0 and abs(m["arcmin"] + FIVE_MS_DEG * 60) < 1e-7
    assert all(inside == want for _i, inside, want in _i4(r))


def test_v6_ten_ms_float_case():
    """PA3 §4.7, §2.4 "The guards": d0 moved by a few ulps until r reads the Sun in Vṛṣabha at the new moon while
    wrap180(λS − 60) is 0. The margin is the new moon itself (hours 0, arcmin 0 to rounding), not the next year's
    crossing; the Mithuna saṃkrānti lies within 10 ms of the new moon, and I4 holds for the other months."""
    nm = record(2026)["months"][3]["start"]
    base = _d0()
    found = [d for d in (base + (k - 16) * 4e-15 for k in range(33))
             if cy.sun_sign(_lam_at(nm, d)) == VRSABHA and p.wrap180(_lam_at(nm, d) - 60) == 0]
    assert found, "no calendar ayanāṃśa near d0 puts λS(nm) a rounding error below 60°"
    r, nm, m = _ten_ms_case(found[0])
    assert _labels(r, 2, 4) == [(JYESTHA, True), (JYESTHA, False)]
    assert (m["sankrantiJdUt"], m["hours"]) == (nm, 0)
    assert 0 <= m["arcmin"] < 1e-9
    assert abs(r["sankrantis"][MITHUNA]["jdUt"] - nm) <= ROOT_TOL
    assert all(inside == want for _i, inside, want in _i4(r, skip=(2, 3)))


@functools.lru_cache(maxsize=None)
def _float_start():
    """PA3 §4.7 "The float case at the start": V1's start `nm` (the Caitra new moon of 2026-03-19) and a USER value
    that puts λS(nm) a rounding error below 360°: d1 = 24 + λS(nm) − 360 (λS under USER 24°), moved by multiples of
    4e-15° until floor(λS(nm) / 30) is 11 (Mīna) and wrap180(λS(nm) − 0) is 0. A value that puts λS(nm) at or above
    360° reads Meṣa and is not taken."""
    nm = record(2026)["start"]
    d1 = 24 + _lam_at(nm, 24.0) - 360
    found = [d for d in (d1 + k * 4e-15 for k in range(-64, 65))
             if cy.sun_sign(_lam_at(nm, d)) == MINA and p.wrap180(_lam_at(nm, d) - 0) == 0]
    assert found, "no calendar ayanāṃśa near d1 puts λS(nm) a rounding error below 360°"
    return nm, found[0]


def test_v6_float_case_at_the_start_af_false():
    """PA3 §4.7, §2.3: in the float case at `start` (r reads Mīna, wrap180(λS − 0) and wrap180(λS − 360) are exactly 0),
    with startsAtAdhikaChaitra false the year starts at nm, the nija Caitra: 12 months to the Mīna new moon of
    2027-03-08, none adhika, no margin. s[0] = start by §2.3's guard; without it transitionAfter skips the crossing as
    an exact hit at `start` (panchanga §9.1) and returns the next year's Meṣa saṃkrānti, 2027-03-19, which is also
    I3's nextSankranti exception (request R10). I4 holds for every month but months[0]."""
    nm, deg = _float_start()
    lam = _lam_at(nm, deg)
    assert (cy.sun_sign(lam), p.wrap180(lam - 0), p.wrap180(lam - 360)) == (MINA, 0, 0)
    r = record(2026, "USER", af=False, user_deg=deg)
    assert r["start"] == nm
    assert [(m["name"], m["adhika"], m["kshayaFollows"]) for m in r["months"]] == [(k, False, False) for k in range(12)]
    assert r["margins"] == [] and civil(r["end"], IST) == "2027-03-08"
    sk = [k["jdUt"] for k in r["sankrantis"]]
    assert sk[0] == r["start"] and sk[11] <= r["end"] + ROOT_TOL
    assert all(a < b for a, b in zip(sk, sk[1:]))
    with p.basis(p.cal_settings(_user(deg, af=False))):
        vrsabha = p.transition_after(p.f_sun, 30.0, r["start"])  # the Vṛṣabha crossing after start
        assert abs(sk[1] - vrsabha) <= ROOT_TOL
        skipped = next_sankranti(r["start"])
    assert civil(skipped, IST) == "2027-03-19" and skipped - r["start"] > 365
    assert all(inside == want for _i, inside, want in _i4(r, skip=(0,)))


def test_v6_float_case_at_the_start_af_true():
    """PA3 §4.7: the same value with startsAtAdhikaChaitra true. The Caitra run is 2026-02-17 and nm, so the year starts
    at 02-17 with Adhika Caitra, which ends at nm. The float case falls on that margin's new moon, in §2.4's second row
    at the Meṣa boundary: sign Meṣa, the saṃkrānti nm itself, hours 0, arcmin 0 to rounding. s[0] lies within 10 ms of
    nm, and I4 holds for every month but months[0] and months[1], whose shared bound has the saṃkrānti within 10 ms."""
    nm, deg = _float_start()
    r = record(2026, "USER", user_deg=deg)
    assert civil(r["start"], IST) == "2026-02-17"
    assert _labels(r, 0, 2) == [(CAITRA, True), (CAITRA, False)] and r["months"][0]["end"] == nm
    m = [g for g in r["margins"] if g["newMoonJdUt"] == nm]
    assert len(m) == 1 and (m[0]["sign"], m[0]["sankrantiJdUt"], m[0]["hours"]) == (MESA, nm, 0)
    assert 0 <= m[0]["arcmin"] < 1e-9
    assert abs(r["sankrantis"][MESA]["jdUt"] - nm) <= ROOT_TOL
    assert all(inside == want for _i, inside, want in _i4(r, skip=(0, 1)))


def test_range_edges_named_modes():
    """PA3 §1, §4.8: no named mode refuses 1800 or 2398. The earliest start is JD 2378579.848105 and the latest end
    JD 2597372.709507, the same new moons under every mode (PA3 §0); here LAHIRI and the two named modes farthest from
    it, FAGAN_BRADLEY and TRUE_REVATI."""
    c = Checker("PA3 range edges")
    for cal in ("LAHIRI", "FAGAN_BRADLEY", "TRUE_REVATI"):
        c.close(cal + " start(1800)", record(1800, cal)["start"], 2378579.848105, DERIVED)
        c.close(cal + " end(2398)", record(2398, cal)["end"], 2597372.709507, DERIVED)
    c.done()


def test_refusal_messages():
    """PA3 §1: the four refusal messages, with <year> and <calA> filled in. Refusal (a) is year_start's message (request
    R2's, without the field path), which the entry prefixes with it, as the other three are."""
    assert cy.NO_START % (2011, "USER") == ("no amānta month of 2011 is named Caitra under the calendar ayanāṃśa USER "
                                            "(Caitra is the dropped name of a kṣaya month)")
    assert cy.FIELD + cy.NO_START % (2011, "USER") == (
        "request.year: no amānta month of 2011 is named Caitra under the calendar ayanāṃśa USER (Caitra is the dropped "
        "name of a kṣaya month)")
    assert cy.NO_END % (2010, "USER", 2010) == (
        "request.year: the year after 2010 has no Caitra under the calendar ayanāṃśa USER (Caitra is the dropped name "
        "of a kṣaya month), so the calendar year 2010 has no end")
    assert cy.BEFORE_RANGE % (1800, "USER") == (
        "request.year: finding the start of the calendar year 1800 under the calendar ayanāṃśa USER needs an instant "
        "before the start of the ephemeris range")
    assert cy.AFTER_RANGE % (2398, "USER") == (
        "request.year: computing the calendar year 2398 under the calendar ayanāṃśa USER needs an instant after the "
        "end of the ephemeris range")


# ----------------------------------------------------------------------------------------- identities (PA3 §2.7)

IDENTITY_CASES = ([(y, "LAHIRI") for y in range(2020, 2031)] + [(k[0], "LAHIRI") for k in KSHAYA_LAHIRI]
                  + [(y, "RAMAN") for y in KSHAYA_RAMAN])


def next_sankranti(t):
    """panchanga §10 nextSankranti(t): the first saṃkrānti after t, under the current basis."""
    return p.transition_after(p.f_sun, 30.0 * ((cy.sun_sign(p.f_sun(t)) + 1) % 12), t)


@pytest.mark.parametrize("year, cal", IDENTITY_CASES, ids=["%s-%d" % (c, y) for y, c in IDENTITY_CASES])
def test_identities(year, cal):
    """PA3 §2.7 I1–I5 and I8's interpolant checks."""
    c = Checker("PA3 I1-I5 %s %d" % (cal, year))
    r = record(year, cal)
    months, sk, margins = r["months"], r["sankrantis"], r["margins"]
    # I1
    c.eq("I1 12 or 13 months", len(months) in (12, 13), True)
    c.eq("I1 tiles", ([m["start"] for m in months] + [r["end"]]) == ([r["start"]] + [m["end"] for m in months]), True)
    # I2
    with p.basis(p.cal_settings(s_of(cal))):
        for i, m in enumerate(months):
            a = x.amanta_month((m["start"] + m["end"]) / 2)
            c.eq("I2 month %d" % i, (m["name"], m["adhika"], m["kshayaFollows"]),
                 (a["name"], a["adhika"], a["kshayaFollows"]))
            c.close("I2 month %d start" % i, m["start"], a["start"], ROOT_TOL)
            c.close("I2 month %d end" % i, m["end"], a["end"], ROOT_TOL)
        # I3
        c.eq("I3 signs", [k["sign"] for k in sk], list(range(12)))
        c.eq("I3 ascending", all(a["jdUt"] < b["jdUt"] for a, b in zip(sk, sk[1:])), True)
        c.eq("I3 start < s[0]", r["start"] < sk[0]["jdUt"], True)
        c.eq("I3 s[11] <= end + 10 ms", sk[11]["jdUt"] <= r["end"] + ROOT_TOL, True)
        prev = r["start"]
        for k in sk:
            c.close("I3 nextSankranti %d" % k["sign"], k["jdUt"], next_sankranti(prev), ROOT_TOL)
            prev = k["jdUt"]
        # I5 arcmin
        for g in margins:
            c.close("I5 arcmin %r" % g["newMoonJdUt"], g["arcmin"] / 60, p.wrap180(30 * g["sign"] - p.f_sun(
                g["newMoonJdUt"])), 1e-9)
    # I4
    for i, m in enumerate(months):
        inside = sum(1 for k in sk if m["start"] < k["jdUt"] <= m["end"])
        c.eq("I4 month %d" % i, inside, 1 - m["adhika"] + m["kshayaFollows"])
    c.eq("I4 count", len(months), 12 + sum(m["adhika"] for m in months) - sum(m["kshayaFollows"] for m in months))
    # I5
    nms = [g["newMoonJdUt"] for g in margins]
    c.eq("I5 ascending", all(a < b for a, b in zip(nms, nms[1:])), True)
    bounds = sorted({t for m in months if m["adhika"] or m["kshayaFollows"] for t in (m["start"], m["end"])})
    c.eq("I5 every boundary, and only those", nms, bounds)
    # I5 signs: the first row of PA3 §2.4 (sign r at the new moon) has hours <= 0 and arcmin <= 0, the second (sign
    # r + 1) both >= 0; a 0 beside a non-zero value only within 10 ms
    with p.basis(p.cal_settings(s_of(cal))):
        rows = [cy.sun_sign(p.f_sun(g["newMoonJdUt"])) == g["sign"] for g in margins]
    for g, first in zip(margins, rows):
        tag = "I5 signs %r" % g["newMoonJdUt"]
        c.eq(tag, (g["hours"] <= 0 and g["arcmin"] <= 0) if first else (g["hours"] >= 0 and g["arcmin"] >= 0), True)
        if (g["hours"] == 0) != (g["arcmin"] == 0):
            c.eq(tag + " zero within 10 ms", abs(g["hours"]) * 3600 <= 0.01, True)
    # PA3 §2.4 "Size": an adhika month's two margins under 2.22 d, a kṣaya month's under 0.42 d
    by_nm = {g["newMoonJdUt"]: g for g in margins}
    for m in months:
        if m["adhika"] or m["kshayaFollows"]:
            size = abs(by_nm[m["start"]]["hours"]) + abs(by_nm[m["end"]]["hours"])
            c.eq("size %r" % m["start"], size < (2.22 if m["adhika"] else 0.42) * 24, True)
    # I8: the interpolant at each saṃkrānti and at each margin's new moon
    sun = r["sun"]["patches"]
    for k in sk:
        c.close("I8 saṃkrānti %d" % k["sign"], S.interpolate(sun, "lon", "speed", k["jdUt"], True), 30.0 * k["sign"],
                1e-6, angle=True)
    for g in margins:
        c.close("I8 margin %d" % g["sign"], S.interpolate(sun, "lon", "speed", g["newMoonJdUt"], True),
                30.0 * g["sign"] - g["arcmin"] / 60, 1e-6, angle=True)
    c.done()


def test_tiling_2020_2030():
    """PA3 §2.1 "Tiling" and I6: end(year) = start(year + 1) within 10 ms, under LAHIRI with both startsAtAdhikaChaitra
    values, and under RAMAN."""
    c = Checker("PA3 tiling")
    for cal, af in (("LAHIRI", True), ("LAHIRI", False), ("RAMAN", True)):
        for year in range(2020, 2030):
            c.close("%s af=%s %d" % (cal, af, year), record(year, cal, af)["end"], record(year + 1, cal, af)["start"],
                    ROOT_TOL)
    c.done()


def test_i9_settings_not_read():
    """PA3 §1, I9: topocentric positions, the chart ayanāṃśa under a named calendar ayanāṃśa, and the other pañcāṅga
    settings change nothing; 'chart' is the chart's mode (panchanga §2.5.1)."""
    base = cy.calendar_year(2026, s_of())
    assert cy.calendar_year(2026, s_of(**{"core.positions.topocentric": True})) == base
    assert cy.calendar_year(2026, s_of(**{"core.ayanamsa.mode": "RAMAN"})) == base
    assert cy.calendar_year(2026, s_of(**{"panchanga.ritu.system": "solarTropical",
                                          "panchanga.ayana.system": "tropical"})) == base
    assert cy.calendar_year(2026, s_of("chart", **{"core.ayanamsa.mode": "RAMAN"})) == record(2026, "RAMAN")


def test_settings():
    """PA3 §1: startsAtAdhikaChaitra defaults to true and must be a boolean."""
    assert cy.settings()[cy.AF_KEY] is True
    with pytest.raises(ValueError):
        cy.settings({cy.AF_KEY: "false"})


def test_source():
    """PA3 §2.6: the fixed source string; its only non-ASCII characters are ā, Ś, ṇ and §."""
    assert cy.SOURCE == ("Siddhānta Śiromaṇi, Gaṇitādhyāya, Madhyamādhikāra, Adhikamāsādinirṇaya 6; panchanga §12.2, "
                         "§13.1")
    assert {ch for ch in cy.SOURCE if ord(ch) > 127} == {"ā", "Ś", "ṇ", "§"}


# ------------------------------------------------------------------------------------- the dump section (PA3 §6)

CASE = {"id": "PA3-2026", "jd_ut": at("2026-06-15 12:00", IST), "lat": DELHI[0], "lon": DELHI[1], "alt": 0.0,
        "tz_offset_hours": IST}
MONTH_KEYS = ["name", "adhika", "kshaya_follows", "start_jd", "end_jd"]
SANKRANTI_KEYS = ["at_jd", "sign"]
MARGIN_KEYS = ["new_moon_jd", "sankranti_jd", "sign", "hours", "arcmin"]
SUN_KEYS = ["body", "max_error_deg", "patches"]
PATCH_KEYS = ["t0_jd", "step_days", "n", "lon", "speed"]


def _ext(case, patch=None):
    c = dict(case)
    if patch:
        c["dump_settings"] = {"calc": patch}
    with dump_settings.case_scope(c):
        return cy.calendar_year_ext(c)


def test_section_shape_and_values():
    """PA3 §6: key order (the "calendar-year-ext" row of ORACLE_EXT_SECTION_KEYS), and the values of calendarYear for
    the case's civil year, field by field."""
    out = _ext(CASE)
    assert list(out) == cy.SECTION_KEYS == ["year", "start_jd", "end_jd", "calendar_ayanamsa", "months", "sankrantis",
                                            "margins", "sun", "source"]
    r = record(2026)
    assert out["year"] == 2026 and out["calendar_ayanamsa"] == "LAHIRI" and out["source"] == cy.SOURCE
    assert (out["start_jd"], out["end_jd"]) == (r["start"], r["end"])
    assert all(list(m) == MONTH_KEYS for m in out["months"])
    assert [(m["name"], m["adhika"], m["kshaya_follows"], m["start_jd"], m["end_jd"]) for m in out["months"]] == \
           [(m["name"], m["adhika"], m["kshayaFollows"], m["start"], m["end"]) for m in r["months"]]
    assert all(list(k) == SANKRANTI_KEYS for k in out["sankrantis"])
    assert [(k["at_jd"], k["sign"]) for k in out["sankrantis"]] == [(k["jdUt"], k["sign"]) for k in r["sankrantis"]]
    assert all(list(g) == MARGIN_KEYS for g in out["margins"])
    assert [tuple(g.values()) for g in out["margins"]] == [
        (g["newMoonJdUt"], g["sankrantiJdUt"], g["sign"], g["hours"], g["arcmin"]) for g in r["margins"]]
    assert list(out["sun"]) == SUN_KEYS and (out["sun"]["body"], out["sun"]["max_error_deg"]) == ("Su", 1e-6)
    assert all(list(q) == PATCH_KEYS for q in out["sun"]["patches"])
    assert [(q["t0_jd"], q["step_days"], q["n"], q["lon"], q["speed"]) for q in out["sun"]["patches"]] == \
           [(q["t0"], q["stepDays"], q["n"], q["lon"], q["speed"]) for q in r["sun"]["patches"]]


def test_section_year():
    """PA3 §6 "The year": the proleptic Gregorian year of N = floor(jd_ut + tz_offset_hours/24 + 0.5)."""
    jd = swe.julday(2026, 12, 31, 20.0, swe.GREG_CAL)  # 2027-01-01 01:30 IST
    assert _ext(dict(CASE, jd_ut=jd))["year"] == 2027
    assert _ext(dict(CASE, jd_ut=jd, tz_offset_hours=0.0))["year"] == 2026


def test_section_settings():
    """PA3 §6 "Variants": the calendar ayanāṃśa and startsAtAdhikaChaitra change what they name; topocentric changes
    nothing; a leaf the section does not read is refused by dump.py (null), never computed with the default; a refusal
    of the entry is a null section."""
    base = _ext(CASE)
    assert _ext(CASE, {"core": {"positions": {"topocentric": True}}}) == base
    raman = _ext(CASE, {"panchanga": {"calendarAyanamsa": "RAMAN"}})
    assert raman["calendar_ayanamsa"] == "RAMAN" and [m["adhika"] for m in raman["months"]].index(True) == 3
    case29 = dict(CASE, jd_ut=at("2029-06-01 12:00", IST))
    af = _ext(case29, {"panchanga": {"year": {"startsAtAdhikaChaitra": False}}})
    assert abs(af["start_jd"] - _ext(case29)["months"][1]["start_jd"]) <= ROOT_TOL and not af["months"][0]["adhika"]
    user = {"panchanga": {"calendarAyanamsa": "USER"},
            "core": {"ayanamsa": {"userT0JdTt": 2451545.0, "userAyanT0Deg": DROPPED_CAITRA, "userAyanT0Kind": "mean"}}}
    assert _ext(dict(CASE, jd_ut=at("2011-06-01 12:00", UT)), user) is None
    externals = {"calendar-year-ext": dump._resolve("calendar-year-ext")}
    assert externals["calendar-year-ext"] == (cy.calendar_year_ext, tuple(cy.DUMP_PATHS))
    case = dict(CASE, delta_t=swe.deltat(CASE["jd_ut"]),
                dump_settings={"calc": {"panchanga": {"hora": {"system": "equal60"}}}})
    assert dump.dump_case(case, externals)["calendar-year-ext"] is None


def test_section_tolerance():
    """PA3 §6 "Tolerances", through compare.tolerance (the hook found by the registry), with list indices as ints and,
    as compare.print_stats passes them, as digit strings."""
    c = Checker("PA3 §6 TOLERANCE")
    compare._HOOKS.clear()
    for path, want in (
            (["calendar-year-ext", "sun", "patches", 0, "lon", 7], (1e-6, True)),
            (["calendar-year-ext", "sun", "patches", 0, "speed", 7], (1e-6, False)),
            (["calendar-year-ext", "start_jd"], (1e-5, False)),
            (["calendar-year-ext", "end_jd"], (1e-5, False)),
            (["calendar-year-ext", "months", 3, "start_jd"], (1e-5, False)),
            (["calendar-year-ext", "sankrantis", 11, "at_jd"], (1e-5, False)),
            (["calendar-year-ext", "margins", 1, "new_moon_jd"], (1e-5, False)),
            (["calendar-year-ext", "margins", 1, "sankranti_jd"], (1e-5, False)),
            (["calendar-year-ext", "sun", "patches", 0, "t0_jd"], (1e-5, False)),
            (["calendar-year-ext", "margins", 0, "hours"], (5e-4, False)),
            (["calendar-year-ext", "margins", 0, "arcmin"], (1e-3, False)),
            (["calendar-year-ext", "sun", "patches", 0, "step_days"], (1e-9, False)),
            (["calendar-year-ext", "sun", "max_error_deg"], (1e-9, False))):
        c.eq(".".join(str(q) for q in path[1:]), compare.tolerance(path), want)
        c.eq("stats " + ".".join(str(q) for q in path[1:]), compare.tolerance([str(q) for q in path]), want)
    compare._HOOKS.clear()
    c.eq("hours covers two _jd tolerances", 2 * 1e-5 * 24 <= 5e-4, True)
    c.eq("arcmin covers one _jd tolerance of solar motion", 1e-5 * 1.02 * 60 <= 1e-3, True)
    c.done()


def test_dump_wiring():
    """The registered function computes the key for a plain case (IC §13: landed, so present), in its place in the key
    order."""
    externals = {k: dump._resolve(k) for k in dump.EXTERNAL}
    out = dump.dump_case(dict(CASE, delta_t=swe.deltat(CASE["jd_ut"])), externals)
    assert "error" not in out and list(out["calendar-year-ext"]) == cy.SECTION_KEYS
    assert list(out) == [k for k in dump.dump_registry.KEY_ORDER if k in out]


def test_variant_file():
    """PA3 §6 "Variant file", in its state after R13 (the oracle's _sid_lon follows C1): calendarYear.json sweeps
    calendar-year-ext only, with the nine patches #p0–#p8 and then TRUE_REVATI and TRUE_CITRA as #p9 and #p10,
    which by SCOPE ruling C34 enter the sweep only once R13 has landed; every patch leaf is declared, every patch
    computes the section, and the topocentric patch changes nothing. The TRUE_REVATI tests above hold the oracle's
    roots to C1, so they fail if R13 is undone."""
    c = Checker("PA3 §6 variant file")
    v = variants.load_variant(os.path.join(_vec.ORACLE, "variants", "calendarYear.json"))
    c.eq("sections", v["sections"], ["calendar-year-ext"])
    cals = [q["panchanga"]["calendarAyanamsa"] for q in v["patches"] if "calendarAyanamsa" in q.get("panchanga", {})]
    c.eq("calendar ayanāṃśas", cals, ["RAMAN", "KRISHNAMURTI", "YUKTESHWAR", "TRUE_PUSHYA", "SS_CITRA", "chart", "USER",
                                      "TRUE_REVATI", "TRUE_CITRA"])
    c.eq("patches", len(v["patches"]), 11)
    c.eq("#p9, #p10", v["patches"][9:], [{"panchanga": {"calendarAyanamsa": "TRUE_REVATI"}},
                                         {"panchanga": {"calendarAyanamsa": "TRUE_CITRA"}}])
    base = _ext(CASE)
    for i, patch in enumerate(v["patches"]):
        c.eq("patch %d leaves declared" % i,
             [q for q in dump_settings.leaf_paths(patch) if q not in cy.VARIANTS["calendar-year-ext"]], [])
        out = _ext(CASE, patch)
        c.eq("patch %d computes" % i, list(out or {}), cy.SECTION_KEYS)
        if patch == {"core": {"positions": {"topocentric": True}}}:
            c.eq("topocentric changes nothing", out == base, True)
    c.done()


def test_x8_month_counts():
    """X8 (timeanddate, "Hindu leap year"): a year has 12 or 13 months, never fewer. The proof of PA3 §2.1 from the
    measured bounds (lunations 29.2734–29.8316 d, solar speed 0.95277–1.01984 °/d): the Sun advances by more than 330°
    and less than 390° in J lunations, so the span is more than 365.256 − 31.49 d and less than 365.256 + 31.49 d (30°
    takes at most 30 / 0.95277 = 31.49 d), and 11 < J < 14."""
    slow = 30 / 0.95277
    assert math.floor((365.256 - slow) / 29.8316) == 11 and math.ceil((365.256 + slow) / 29.2734) == 14
    counts = {len(record(y)["months"]) for y in range(2020, 2031)} | {len(record(k[0])["months"]) for k in KSHAYA_LAHIRI}
    assert counts == {12, 13}
