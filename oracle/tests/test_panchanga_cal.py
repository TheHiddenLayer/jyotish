"""E6a vectors for the oracle: calendar ayanamsa, topocentric dual, basis echo (docs/spec/panchanga.md §2.5, §8,
§8.1-§8.3, §14.3; external vectors test/fixtures/external/E6a.json = E6A-X).

Run with pytest:
    python -I -m pytest oracle/tests/test_panchanga_cal.py

Expected values come only from the fixture's "expected" blocks (Drik Panchang, JPL Horizons, SE documentation) and
from test/fixtures/settings-epoch0-golden.json (output of the release before the defaults epoch, never regenerated
except its three sun leaves, re-pinned once under Port-C ruling C51 by the raw-SE script oracle/tools/golden_sun.py;
panchanga §2.5.3 P4, ruling C121). The fixture's "contrast" blocks and "seLahiriReference" are COMPUTED by an independent pyswisseph
script; they are checked in their own functions, labelled as N-version cross-checks, never as expected values.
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
import sys


import swisseph as swe

import _vec
import dump_settings
import panchanga as p
import panchanga_ext as x
from tools import golden_sun

SEC = 1.0 / 86400
MIN = 60 * SEC
IST = 5.5
FIXTURE = os.path.join(_vec.ROOT, "test", "fixtures", "external", "E6a.json")
GOLDEN = os.path.join(_vec.ROOT, "test", "fixtures", "settings-epoch0-golden.json")
with open(FIXTURE, encoding="utf-8") as _f:
    E6A = json.load(_f)
VEC = {v["id"]: v for v in E6A["vectors"]}
SEEN = set()  # vector ids exercised (test_zz_every_vector_exercised)

# Drik tolerances, panchanga §2.5.9 / §17 intro (DRIK is a cross-check with tolerance, §1.4)
DRIK_TOL = {"nakshatra": 2 * MIN, "moonRashi": 2 * MIN, "yoga": 3 * MIN, "tithi": 2 * MIN}
SANKRANTI_LAG = (5 * MIN, 12 * MIN)  # DRIK - engine, §1.4

_ISO = re.compile(r"(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}(?:\.\d+)?))?(Z|[+-]\d{2}:\d{2})")


def iso_jd(s):
    """First ISO instant in s ('2025-01-14T09:03+05:30 (Drik) ...', '...Z') -> JD UT."""
    m = _ISO.search(s)
    if not m:
        raise ValueError("no ISO instant in %r" % s)
    y, mo, d, hh, mi, ss, z = m.groups()
    off = 0.0 if z == "Z" else (1 if z[0] == "+" else -1) * (int(z[1:3]) + int(z[4:6]) / 60.0)
    h = int(hh) + int(mi) / 60.0 + (float(ss) if ss else 0.0) / 3600.0
    return swe.julday(int(y), int(mo), int(d), h - off, swe.GREG_CAL)


def ymd(s):
    return tuple(int(v) for v in s.split("-"))


def place(v):
    pl = v["input"]["place"]
    return pl["lat"], pl["lon"], pl.get("elevation", 0)


def tz_hours(v):
    assert v["input"]["place"]["tz"] == "Asia/Kolkata"
    return IST


_DAY_CACHE = {}


def day(v, date, calc):
    """day_record for vector v's place on date (memoised: the vectors repeat settings)."""
    key = (date, v["input"]["place"]["lat"], v["input"]["place"]["lon"], tuple(sorted(calc.items())))
    if key not in _DAY_CACHE:
        lat, lon, _el = place(v)
        y, m, d = ymd(date)
        _DAY_CACHE[key] = x.day_record(y, m, d, lat, lon, calc, shift=p.date_line_shift(tz_hours(v), lon))
    return _DAY_CACHE[key]


def with_(calc, **kw):
    out = dict(calc)
    for k, val in kw.items():
        out[k.replace("__", ".")] = val
    return out


def _sys_key(k):
    """'ritu (solarTropical)' -> ('ritu', 'solarTropical'); 'ayana (sidereal)' -> ('ayana', 'sidereal')."""
    m = re.fullmatch(r"(ayana|ritu) \((\w+)\)", k)
    return (m.group(1), m.group(2)) if m else None


def check_day(c, label, v, date, calc, exp):
    """Compare a day_record with an E6A-X 'expected' block (dayPanchanga kind)."""
    rec = day(v, date, calc)
    for k, e in exp.items():
        lab = "%s %s" % (label, k)
        sk = _sys_key(k)
        if sk:
            name, system = sk
            r2 = day(v, date, with_(calc, **{"panchanga__%s__system" % name: system}))
            c.eq(lab, r2[name], e)
            c.eq(lab + " echo", r2[name + "System"], system)
        elif k == "masa":
            for sysname, fields in e.items():
                for f, val in fields.items():
                    c.eq("%s.%s.%s" % (lab, sysname, f), rec["masa"][sysname][f], val)
        elif k == "year":
            for f, val in e.items():
                c.eq("%s.%s" % (lab, f), rec["year"][f], val)
        elif k == "sunRashi":
            c.eq(lab + ".index", rec["sunRashi"]["index"], e["index"])
            got = rec["sunRashi"]["sankrantiToday"]
            if e["sankrantiToday"] is None:
                c.eq(lab + ".sankrantiToday", got, None)
            else:
                lag = iso_jd(e["sankrantiToday"]) - got if got is not None else None
                c.eq(lab + ".sankrantiToday Drik - engine in [5, 12] min",
                     lag is not None and SANKRANTI_LAG[0] <= lag <= SANKRANTI_LAG[1], True)
        elif re.fullmatch(r"(nakshatra|yoga|moonRashi)\[0\]", k):
            el = k[:-3]
            c.eq(lab + ".index", rec[el][0]["idx"], e["index"])
            c.close(lab + ".end vs Drik", rec[el][0]["end"], iso_jd(e["end"]), DRIK_TOL[el])
        elif k in ("calendarAyanamsa", "paksha", "sunSignAtSunrise", "moonSignAtSunrise", "udayaNakshatra",
                   "udayaYoga", "ayana", "ritu", "ayanaSystem", "rituSystem"):
            c.eq(lab, rec[k], e)
        else:
            raise AssertionError("unhandled expected key %r in %s" % (k, label))
    return rec


def note_codes(rec):
    return [w["code"] for w in rec["warnings"]]


# --------------------------------------------------------------------------- fixture integrity

def test_fixture_shape():
    c = _vec.Checker("E6A-X fixture shape")
    c.eq("package", E6A["package"], "E6a")
    ids = [v["id"] for v in E6A["vectors"]]
    c.eq("15 vectors", len(ids), 15)
    c.eq("unique ids", len(set(ids)), len(ids))
    for v in E6A["vectors"]:
        for f in ("rule", "kind", "input", "expected", "tolerance", "source", "howObtained"):
            c.eq("%s has %s" % (v["id"], f), f in v, True)
    c.done()


# --------------------------------------------------------------------------- §2.5.1 resolution, astro-core §2.4 ids

def test_ayanamsa_ids_astro_core_2_4():
    """AYANAMSA_SE_ID equals the astro-core §2.4 table (parsed, so no transcription error) and pyswisseph's ids."""
    c = _vec.Checker("astro-core §2.4 SE ids")
    rows = _vec.md_table_after(_vec.read_spec("astro-core.md"), "### 2.4 Alternatives")
    table = {}
    for r in rows:
        name = re.search(r"`(\w+)`", r[0]).group(1)
        table[name] = int(r[1])
    c.eq("same names", sorted(table), sorted(p.AYANAMSA_SE_ID))
    for name, sid in table.items():
        c.eq("id " + name, p.AYANAMSA_SE_ID.get(name), sid)
    swe_names = {"USHA_SHASHI": "SIDM_USHASHASHI"}
    for name, sid in p.AYANAMSA_SE_ID.items():
        c.eq("pyswisseph " + name, getattr(swe, swe_names.get(name, "SIDM_" + name)), sid)
    c.done()


def test_resolution_2_5_1():
    c = _vec.Checker("§2.5.1 resolution")
    s = p.settings()
    c.eq("fresh calendarAyanamsa default (§2.1, §2.5.7)", s["panchanga.calendarAyanamsa"], "LAHIRI")
    c.eq("fresh chart default", s["core.ayanamsa.mode"], "LAHIRI")
    c.eq("topocentric default off", s["core.positions.topocentric"], False)
    for chart in ("LAHIRI", "RAMAN", "KRISHNAMURTI", "USER"):
        for setting in ["chart"] + sorted(p.AYANAMSA_SE_ID):
            s = p.settings({"core.ayanamsa.mode": chart, "panchanga.calendarAyanamsa": setting,
                            "core.positions.topocentric": True})
            cal = p.cal_a(s)
            c.eq("calA %s/%s" % (chart, setting), cal, chart if setting == "chart" else setting)
            c.eq("calA never 'chart' %s/%s" % (chart, setting), cal != "chart", True)
            c.eq("differ %s/%s" % (chart, setting), p.bases_differ(s), cal != chart)
            cs = p.cal_settings(s)
            c.eq("calSettings mode %s/%s" % (chart, setting), cs["core.ayanamsa.mode"], cal)
            c.eq("calSettings geocentric %s/%s" % (chart, setting), cs["core.positions.topocentric"], False)
            c.eq("chartGeo geocentric", p.chart_geo(s)["core.positions.topocentric"], False)
            c.eq("chartGeo keeps chart mode", p.chart_geo(s)["core.ayanamsa.mode"], chart)
    # one set of USER parameters: the calendar USER uses the same t0 / V / kind as a chart USER
    user = {"core.ayanamsa.userT0JdTt": 2451545.0, "core.ayanamsa.userAyanT0Deg": 23.9,
            "core.ayanamsa.userAyanT0Kind": "mean"}
    a = p.sid_mode_args(p.cal_settings(p.settings(dict(user, **{"panchanga.calendarAyanamsa": "USER"}))))
    b = p.sid_mode_args(p.settings(dict(user, **{"core.ayanamsa.mode": "USER"})))
    c.eq("calendar USER = chart USER parameters", a, b)
    c.eq("USER mean: ayan_t0 = V", a, (255, 2451545.0, 23.9))
    for bad in ({"panchanga.calendarAyanamsa": "chartt"}, {"core.ayanamsa.mode": "chart"},
                {"core.positions.topocentric": 1}, {"panchanga.ritu.system": "solar"}):
        try:
            p.settings(bad)
            c.eq("rejects %r" % bad, False, True)
        except ValueError:
            c.eq("rejects %r" % bad, True, True)
    c.done()


def test_user_ayanamsa_astro_core_2_4_1():
    """astro-core §2.4.1: kind 'true' subtracts Δψ(t0); with the fresh default V the USER mode is LAHIRI."""
    c = _vec.Checker("astro-core §2.4.1 USER")
    c.close("Δψ(1956-03-21 0h TT)", p.nutation_longitude(2435553.5), 0.0046602448306, 1e-12)

    def aya(s, jd):
        with p.basis(s):
            p._init_ephemeris()
            return swe.get_ayanamsa_ex_ut(jd, swe.FLG_SWIEPH)[1]

    user = p.settings({"core.ayanamsa.mode": "USER"})  # V 23.250221199425269, kind true
    for jd in (2378497.0, 2415020.5, 2433282.5, 2451544.5, 2460676.5, 2597640.5):
        c.close("USER(default) - LAHIRI at %.1f" % jd, aya(user, jd) - aya(p.settings(), jd), 0.0, 2.1e-10 / 3600)
    with p.basis(user):
        p._init_ephemeris()
        c.close("USER true value at t0 = V", swe.get_ayanamsa_ex(2435553.5, swe.FLG_SWIEPH)[1],
                23.250221199425269, 1e-12)
    c.done()


# --------------------------------------------------------------------------- §2.5.5 note logic

def test_note_2_5_5_conditions():
    c = _vec.Checker("§2.5.5 note conditions")
    cases = [  # chart, setting -> sentences (None = no note)
        ("LAHIRI", "LAHIRI", None), ("LAHIRI", "chart", None),
        ("RAMAN", "LAHIRI", [1]), ("RAMAN", "chart", [2, 3]), ("RAMAN", "RAMAN", [3]),
        ("LAHIRI", "RAMAN", [1, 3]), ("KRISHNAMURTI", "chart", [2, 3]), ("KRISHNAMURTI", "LAHIRI", [1]),
        ("LAHIRI", "SURYASIDDHANTA", [1, 3, 4]), ("SURYASIDDHANTA", "chart", [2, 3, 4]),
        ("SURYASIDDHANTA", "SURYASIDDHANTA", [3, 4]), ("USER", "chart", [2, 3]), ("SS_CITRA", "chart", [2, 3]),
    ]
    for chart, setting, sentences in cases:
        s = p.settings({"core.ayanamsa.mode": chart, "panchanga.calendarAyanamsa": setting})
        n = x.calendar_note(s)
        lab = "%s/%s" % (chart, setting)
        if sentences is None:
            c.eq(lab + " no note", n, None)
            continue
        c.eq(lab + " code", n["code"], "PANCHANGA_CALENDAR_AYANAMSA")
        c.eq(lab + " severity", n["severity"], "info")
        c.eq(lab + " source", n["source"], "panchanga §2.5")
        c.eq(lab + " data", n["data"], {"calendar": p.cal_a(s), "chart": chart, "setting": setting})
        c.eq(lab + " sentences", n["sentences"], sentences)
        c.eq(lab + " sentence 4 is the §2.5.6 text", ("Sūrya Siddhānta's own calendar" in n["message"]),
             4 in sentences)
    c.done()


def test_note_2_5_5_text():
    """§2.5.5 message text, from the spec sentences and the §2.5.5 display-name table (sentence 1 per record)."""
    c = _vec.Checker("§2.5.5 note text")
    s1b0 = ("The calendar elements (lunar month, year, saṃvatsara, saṃkrāntis, sidereal ayana and ṛtu, and the yoga) "
            "use %s; the nakṣatra, pāda and the Sun and Moon signs use the chart's %s. The Yogī and Avayogī also use "
            "the chart's %s, so they can differ from those of the yoga shown.")

    def s1b_text(cal, chart):
        return s1b0 % (cal, chart, chart)
    s1d = ("This day's nakṣatra, yoga, Sun and Moon signs, saṃkrānti, lunar month, year, saṃvatsara, sidereal ayana "
           "and ṛtu use %s, not the chart's %s.")
    s2 = "The calendar follows the chart ayanāṃśa %s (setting \"Same as the chart\")."
    # strings pass (2026-12-08): the almanac's name in IAST (राष्ट्रीय पञ्चाङ्ग), escaped below so each code point is
    # explicit; "Drik Panchang" is a website's brand name and stays as it is
    s3 = ("The R\u0101\u1e63\u1e6dr\u012bya Pa\u00f1c\u0101\u1e45ga and Drik Panchang use Lahiri, so the lunar month, year and "
          "sa\u1e43vatsara can differ from theirs.")
    s4 = ("Here the Sūrya Siddhānta ayanāṃśa is an approximation: modern positions with the Sūrya Siddhānta zero "
          "point (499 CE), not the Sūrya Siddhānta's own calendar.")
    fb = "Fagan-Bradley (Western sidereal)"
    cases = [  # chart, setting, birth text, day text
        ("RAMAN", "LAHIRI", s1b_text("Lahiri", "Raman"), s1d % ("Lahiri", "Raman")),
        ("RAMAN", "chart", s2 % "Raman" + " " + s3, s2 % "Raman" + " " + s3),
        ("LAHIRI", "SURYASIDDHANTA", " ".join([s1b_text("Sūrya Siddhānta", "Lahiri"), s3, s4]),
         " ".join([s1d % ("Sūrya Siddhānta", "Lahiri"), s3, s4])),
        ("USER", "TRUE_CITRA", s1b_text("True Citrā", "User-defined") + " " + s3,
         s1d % ("True Citrā", "User-defined") + " " + s3),
        ("FAGAN_BRADLEY", "chart", s2 % fb + " " + s3, s2 % fb + " " + s3),
        ("KRISHNAMURTI_VP291", "TRUE_PUSHYA", s1b_text("True Puṣya", "Krishnamurti (VP291)") + " " + s3,
         s1d % ("True Puṣya", "Krishnamurti (VP291)") + " " + s3),
    ]
    for chart, setting, birth, day in cases:
        s = p.settings({"core.ayanamsa.mode": chart, "panchanga.calendarAyanamsa": setting})
        c.eq("%s/%s birth" % (chart, setting), x.calendar_note(s)["message"], birth)
        c.eq("%s/%s day" % (chart, setting), x.calendar_note(s, "day")["message"], day)
    c.eq("every mode has a display name", sorted(x.AYANAMSA_DISPLAY_NAMES), sorted(p.AYANAMSA_SE_ID))
    c.done()


# --------------------------------------------------------------------------- CAL-01..07 (day panchanga, DRIK-DP)

def _cal_vector(vid):
    SEEN.add(vid)
    v = VEC[vid]
    c = _vec.Checker("E6A-X " + vid)
    dates = v["input"].get("dates") or [v["input"]["date"]]
    for calc in v["input"]["settings"]:
        tag = "%s %s/%s" % (vid, calc.get("core.ayanamsa.mode"), calc.get("panchanga.calendarAyanamsa"))
        for date in dates:
            exp = v["expected"][date] if len(dates) > 1 else v["expected"]
            rec = check_day(c, "%s %s" % (tag, date), v, date, calc, exp)
            c.eq("%s %s calendarAyanamsa echo" % (tag, date), rec["calendarAyanamsa"], "LAHIRI")
            c.eq("%s %s ayanamsaMode echo" % (tag, date), rec["ayanamsaMode"], calc["core.ayanamsa.mode"])
            chart = calc["core.ayanamsa.mode"]
            c.eq("%s %s note is the last warning iff chart != LAHIRI" % (tag, date),
                 note_codes(rec)[-1:] == ["PANCHANGA_CALENDAR_AYANAMSA"], chart != "LAHIRI")
    c.done()


def test_cal_01():
    _cal_vector("CAL-01")


def test_cal_02():
    _cal_vector("CAL-02")


def test_cal_03():
    _cal_vector("CAL-03")


def test_cal_04():
    _cal_vector("CAL-04")


def test_cal_05():
    _cal_vector("CAL-05")


def test_cal_06():
    _cal_vector("CAL-06")


def test_cal_07():
    _cal_vector("CAL-07")


# --------------------------------------------------------------------------- AYR-01 (§14.3)

def test_ayr_01():
    SEEN.add("AYR-01")
    v = VEC["AYR-01"]
    c = _vec.Checker("E6A-X AYR-01")
    for calc in v["input"]["settings"]:
        rec = day(v, v["input"]["date"], calc)
        a, r = calc["panchanga.ayana.system"], calc["panchanga.ritu.system"]
        c.eq("ayana %s" % a, rec["ayana"], v["expected"]["ayana"][a])
        c.eq("ritu %s" % r, rec["ritu"], v["expected"]["ritu"][r])
        c.eq("ayanaSystem echo %s" % a, rec["ayanaSystem"], a)
        c.eq("rituSystem echo %s" % r, rec["rituSystem"], r)
        lat, lon, el = place(v)
        b = x.birth_panchanga(iso_jd("2025-01-13T12:00+05:30"), lat, lon, IST, calc, el)
        c.eq("birth ayanaSystem echo %s" % a, b["ayanaSystem"], a)
        c.eq("birth rituSystem echo %s" % r, b["rituSystem"], r)
        c.eq("birth ayana %s (same day, noon)" % a, b["ayana"], v["expected"]["ayana"][a])
        c.eq("birth ritu %s (same day, noon)" % r, b["ritu"], v["expected"]["ritu"][r])
    c.done()


# --------------------------------------------------------------------------- BIRTH-01 (§2.5.3, §8)

def _birth(v, calc):
    lat, lon, el = place(v)
    return x.birth_panchanga(iso_jd(v["input"]["instantUt"]), lat, lon, tz_hours(v), calc, el)


def test_birth_01():
    SEEN.add("BIRTH-01")
    v = VEC["BIRTH-01"]
    c = _vec.Checker("E6A-X BIRTH-01")
    c.eq("instantLocal = instantUt", iso_jd(v["input"]["instantLocal"]), iso_jd(v["input"]["instantUt"]))
    e = v["expected"]
    b = _birth(v, v["input"]["settings"])
    c.eq("calendarAyanamsa", b["calendarAyanamsa"], e["calendarAyanamsa"])
    c.eq("basis", b["basis"], e["basis"])
    c.eq("yoga.index", b["yoga"]["index"], e["yoga"]["index"])
    c.close("yoga.end vs Drik (±3 min)", b["yoga"]["end"], iso_jd(e["yoga"]["end"]), DRIK_TOL["yoga"])
    c.eq("tithi.index", b["tithi"]["index"], e["tithi"]["index"])
    c.close("tithi.end vs Drik (±2 min)", b["tithi"]["end"], iso_jd(e["tithi"]["end"]), DRIK_TOL["tithi"])
    for k in ("paksha", "ayana", "ritu", "moonSign", "sunSign"):
        c.eq(k, b[k], e[k])
    for sysname, fields in e["masa"].items():
        for f, val in fields.items():
            c.eq("masa.%s.%s" % (sysname, f), b["masa"][sysname][f], val)
    for f, val in e["year"].items():
        c.eq("year." + f, b["year"][f], val)
    c.eq("nakshatra.index", b["nakshatra"]["index"], e["nakshatra"]["index"])
    c.eq("nakshatra.pada", b["nakshatra"]["pada"], e["nakshatra"]["pada"])
    c.eq("warnings", [{k: w[k] for k in ("code", "severity", "data")} for w in b["warnings"]], e["warnings"])
    c.eq("topocentric off -> null", b["topocentric"], None)
    c.eq("pakshaForDashas = paksha", b["pakshaForDashas"], b["paksha"])
    u = v["expectedUnderLahiriChart"]
    bl = _birth(v, u["settings"])
    for k in ("moonSign", "sunSign"):
        c.eq("Lahiri chart " + k, bl[k], u[k])
    c.eq("Lahiri chart nakshatra", (bl["nakshatra"]["index"], bl["nakshatra"]["pada"]),
         (u["nakshatra"]["index"], u["nakshatra"]["pada"]))
    c.eq("Lahiri chart yoga", bl["yoga"]["index"], u["yoga"]["index"])
    c.eq("Lahiri chart warnings", bl["warnings"], u["warnings"])
    # the calendar-basis fields do not move with the chart ayanamsa (P2) -- bit for bit
    for k in ("yoga", "masa", "year", "ayana", "ritu"):
        c.eq("P2 %s RAMAN chart = LAHIRI chart" % k, b[k], bl[k])
    c.done()


def test_birth_ext_record_8_4():
    """§8.4 "panchanga-birth-ext": key order, and the BIRTH-01 record from the fixture's published values."""
    v = VEC["BIRTH-01"]
    e = v["expected"]
    c = _vec.Checker("§8.4 panchanga-birth-ext")
    r = x.birth_ext_record(_birth(v, v["input"]["settings"]))
    c.eq("key order", list(r), ["calendar_ayanamsa", "basis", "ayana_system", "ritu_system", "nakshatra", "yoga",
                                "moon_sign", "sun_sign", "paksha", "masa", "year", "ayana", "ritu", "topocentric",
                                "paksha_for_dashas", "notes"])
    c.eq("calendar_ayanamsa", r["calendar_ayanamsa"], e["calendarAyanamsa"])
    c.eq("basis", r["basis"], {"nakshatra": "chart", "yoga": "calendar", "moon_sign": "chart", "sun_sign": "chart"})
    c.eq("systems", (r["ayana_system"], r["ritu_system"]), ("sidereal", "lunar"))
    c.eq("nakshatra", r["nakshatra"], e["nakshatra"])
    c.eq("yoga.index", r["yoga"]["index"], e["yoga"]["index"])
    c.close("yoga.end_jd vs Drik (±3 min)", r["yoga"]["end_jd"], iso_jd(e["yoga"]["end"]), DRIK_TOL["yoga"])
    c.eq("signs", (r["moon_sign"], r["sun_sign"]), (e["moonSign"], e["sunSign"]))
    c.eq("paksha", r["paksha"], e["paksha"])
    c.eq("masa", (r["masa"]["amanta"], r["masa"]["amanta_adhika"], r["masa"]["purnimanta"],
                  r["masa"]["purnimanta_adhika"]),
         (e["masa"]["amanta"]["name"], e["masa"]["amanta"]["adhika"], e["masa"]["purnimanta"]["name"],
          e["masa"]["purnimanta"]["adhika"]))
    c.eq("year", (r["year"]["shaka"], r["year"]["samvatsara_south"]),
         (e["year"]["shaka"], e["year"]["samvatsaraSouth"]))
    c.eq("ayana, ritu", (r["ayana"], r["ritu"]), (e["ayana"], e["ritu"]))
    c.eq("topocentric", r["topocentric"], None)
    c.eq("paksha_for_dashas", r["paksha_for_dashas"], e["paksha"])
    c.eq("notes", [{k: n[k] for k in ("code", "severity", "data")} for n in r["notes"]], e["warnings"])
    c.eq("note source", [n["source"] for n in r["notes"]], ["panchanga §2.5"])
    c.eq("declared variants", x.VARIANTS["panchanga-birth-ext"],
         p.BASIS_PATHS + p.SYSTEM_PATHS + ["panchanga.karana.fixedOrder"])
    c.done()


# --------------------------------------------------------------------------- SS-01 (§2.5.6)

def test_ss_01():
    SEEN.add("SS-01")
    v = VEC["SS-01"]
    c = _vec.Checker("E6A-X SS-01")
    start = swe.julday(2025, 3, 1, 0.0, swe.GREG_CAL)
    lah = x.sankranti(0, start, {"panchanga.calendarAyanamsa": "LAHIRI"})
    drik = iso_jd(v["expected"]["LAHIRI"])
    lag = drik - lah
    c.eq("LAHIRI: Drik - engine in [5, 12] min (got %.2f min)" % (lag / MIN),
         SANKRANTI_LAG[0] <= lag <= SANKRANTI_LAG[1], True)
    c.eq("LAHIRI: civil date (IST) = the published festival date 2025-04-14",
         x.civil_date(lah, IST), (2025, 4, 14))
    s = p.settings({"panchanga.calendarAyanamsa": "SURYASIDDHANTA"})
    n = x.calendar_note(s)
    c.eq("SURYASIDDHANTA note fires", n is not None, True)
    c.eq("SURYASIDDHANTA note has sentence 4", 4 in n["sentences"], True)
    c.eq("SURYASIDDHANTA note data", n["data"], {"calendar": "SURYASIDDHANTA", "chart": "LAHIRI",
                                                 "setting": "SURYASIDDHANTA"})
    c.eq("SE id 21 (SE-GEN §2.8.4)", p.AYANAMSA_SE_ID["SURYASIDDHANTA"], 21)
    c.done()


# --------------------------------------------------------------------------- DEF-01 / P4 (golden)

GOLDEN_INPUTS = {  # test/core/settings-epoch.test.ts INPUTS (the golden's births; elevation unused: useElevation off)
    "pune1984": ((1984, 7, 9, 21, 15), 18.5204, 73.8567, 560),
    "delhi2023": ((2023, 8, 1, 12, 0), 28.6139, 77.209, 216),
}
GOLDEN_SETTINGS = {  # the golden $comment; epoch-0 USER settings are upgraded to kind 'mean' (astro-core §2.4.1)
    "theme": {},
    "custom": {"core.ayanamsa.mode": "USER", "core.ayanamsa.userT0JdTt": 2435553.5,
               "core.ayanamsa.userAyanT0Deg": 23.5, "core.ayanamsa.userAyanT0Kind": "mean"},
    "themeRaman": {"core.ayanamsa.mode": "RAMAN"},
    "themeUser": {"core.ayanamsa.mode": "USER", "core.ayanamsa.userT0JdTt": 2435553.5,
                  "core.ayanamsa.userAyanT0Deg": 23.250182778, "core.ayanamsa.userAyanT0Kind": "mean"},
    "themeKp": {"core.ayanamsa.mode": "KRISHNAMURTI"},
}
CHART_KEYS = ("tithi", "karana", "nakshatra", "moonSign", "sunSign", "paksha")
CAL_KEYS = ("yoga", "masa", "year", "ayana", "ritu")


def _flat(o, pre=""):
    r = {}
    if isinstance(o, dict):
        for k, v in o.items():
            r.update(_flat(v, pre + k + "."))
    else:
        r[pre[:-1]] = o
    return r


def _golden_birth(case, calc):
    (y, mo, d, hh, mi), lat, lon, el = GOLDEN_INPUTS[case]
    jd = swe.julday(y, mo, d, hh + mi / 60.0 - IST, swe.GREG_CAL)
    return x.birth_panchanga(jd, lat, lon, IST, calc, el)


def _cmp_golden(c, lab, got, gold, keys):
    """Compare the projection subtrees `keys`. pyswisseph 2.10.03 and the app's sweph 2.10.04 have different ΔT
    tables (ARCHITECTURE), so instants get ±1 s and elapsed fractions 1e-5; everything else is exact."""
    for k in keys:
        g, b = _flat({k: gold[k]}), _flat({k: got[k]})
        for path, val in g.items():
            if path.endswith("karana.name"):
                continue  # display name; not an E6a field
            w = b.get(path)
            if isinstance(val, float) and path.endswith("elapsedFraction"):
                c.close("%s %s" % (lab, path), w, val, 1e-5)
            elif isinstance(val, float):
                c.close("%s %s" % (lab, path), w, val, 1.0 * SEC)
            else:
                c.eq("%s %s" % (lab, path), w, val)


def test_def_01_golden_p4():
    """§2.5.3 P4 / DEF-01: calendarAyanamsa 'chart' reproduces the pre-epoch release (themeRaman, themeKp, USER)."""
    SEEN.add("DEF-01")
    c = _vec.Checker("E6A-X DEF-01 / P4 golden")
    c.eq("fresh default LAHIRI (DEF-01)", p.DEFAULTS["panchanga.calendarAyanamsa"], "LAHIRI")
    with open(GOLDEN, encoding="utf-8") as f:
        golden = json.load(f)["cases"]
    c.eq("golden cases", sorted(golden), sorted("%s/%s" % (s, i) for s in GOLDEN_SETTINGS for i in GOLDEN_INPUTS))
    for key, g in sorted(golden.items()):
        sname, case = key.split("/")
        calc = dict(GOLDEN_SETTINGS[sname], **{"panchanga.calendarAyanamsa": "chart"})
        c.eq(key + " ayanamsa mode", g["ayanamsa"]["mode"], p.settings(calc)["core.ayanamsa.mode"])
        b = _golden_birth(case, calc)
        gp = g["panchanga"]
        _cmp_golden(c, key, b, gp, CHART_KEYS + CAL_KEYS)
        c.eq(key + " vara", b["vara"], gp["vara"]["index"])
        c.eq(key + " dayNight", b["dayNight"], gp["dayNight"])
        for f in ("sunrise", "sunset", "nextSunrise"):
            c.close("%s sun.%s" % (key, f), b["sun"][f], gp["sun"][f], 1.0 * SEC)
        c.eq(key + " 'chart' gives no note iff chart is LAHIRI",
             [w["code"] for w in b["warnings"]] == [], g["ayanamsa"]["mode"] == "LAHIRI")
        # P2 against the golden: with the fresh LAHIRI calendar, a non-Lahiri chart keeps its own chart-basis limbs
        # (= this case's golden) and takes the Lahiri calendar limbs (= the theme/<case> golden).
        fresh = dict(GOLDEN_SETTINGS[sname], **{"panchanga.calendarAyanamsa": "LAHIRI"})
        bf = _golden_birth(case, fresh)
        _cmp_golden(c, key + " [cal LAHIRI]", bf, gp, CHART_KEYS)
        _cmp_golden(c, key + " [cal LAHIRI]", bf, golden["theme/" + case]["panchanga"], CAL_KEYS)
    c.done()


def test_def_01_golden_sun_leaves_from_raw_se():
    """§2.5.3 P4 (Port-C ruling C121): the golden's sunrise, sunset and nextSunrise, the only leaves re-pinned, equal
    the raw-SE script's slow-search values bit for bit in all 10 cases; nothing else of the golden is checked here."""
    c = _vec.Checker("P4 golden sun leaves (C121)")
    c.eq("golden cases whose sun leaves differ from oracle/tools/golden_sun.py", golden_sun.check(), [])
    c.done()


# --------------------------------------------------------------------------- TOPO-01..04 (§8.2, §8.3; JPL-HZ)

def _topo_vector(vid):
    SEEN.add(vid)
    v = VEC[vid]
    c = _vec.Checker("E6A-X " + vid)
    jd = v["input"]["jdUt"]
    c.close("jdUt = instantUt", jd, iso_jd(v["input"]["instantUt"]), 1e-8)
    lat, lon, el = place(v)
    calc = v["input"]["settings"]
    b = x.birth_panchanga(jd, lat, lon, tz_hours(v), calc, el)
    eg, et = v["expected"]["geocentric (birth fields)"], v["expected"]["topocentric"]
    geo = {"nakshatra": b["nakshatra"]["index"], "pada": b["nakshatra"]["pada"], "moonSign": b["moonSign"],
           "tithi": b["tithi"]["index"], "karana": b["karana"]["index"], "yoga": b["yoga"]["index"],
           "paksha": b["paksha"]}
    for k in p.TOPO_LIMBS:
        c.eq("geocentric " + k, geo[k], eg[k])
        c.eq("topocentric " + k, b["topocentric"][k], et[k])
    w = [w for w in b["warnings"] if w["code"] == "PANCHANGA_TOPOCENTRIC_DIFFERS"]
    ew = v["expected"]["warning"]
    c.eq("one topocentric warning", len(w), 1)
    if w:
        c.eq("warning severity", w[0]["severity"], ew["severity"])
        c.eq("warning data", w[0]["data"], ew["data"])
        c.eq("warning source", w[0]["source"], "panchanga §8.2; astro-core §2.1")
        c.eq("warning is the last entry", b["warnings"][-1]["code"], "PANCHANGA_TOPOCENTRIC_DIFFERS")
    c.eq("pakshaForDashas", b["pakshaForDashas"], v["expected"]["pakshaForDashas"].split()[0])
    # JPL Horizons longitudes (ObsEcLon - A_true): SE and Horizons agree to <= 0.1" (§8.2); pyswisseph's ΔT for the
    # instant differs from Horizons' UT by < 1 s (Moon < 0.6"), so 1" is the bound here.
    with p.basis(p.chart_geo(p.settings(calc))):
        gs, gm = p.sun_moon(jd)
        p._init_ephemeris()
        a_true = swe.get_ayanamsa_ex_ut(jd, swe.FLG_SWIEPH)[1]
    with p.basis(p.settings(calc)):
        ts, tm = p.topo_sun_moon(jd, lat, lon, el)
    raw = v["raw"]["tropical apparent ecliptic-of-date longitude, degrees"]
    c.close("A_true LAHIRI", a_true, v["raw"]["A_true LAHIRI, degrees"], 5e-7)
    arc = 1.0 / 3600
    for lab, got, exp in (("geo λM", gm, eg["λM"]), ("geo λS", gs, eg["λS"]), ("topo λM", tm, et["λM"]),
                          ("topo λS", ts, et["λS"]), ("geo λM vs raw", gm, p.norm(raw["Moon geo"] - a_true)),
                          ("topo λM vs raw", tm, p.norm(raw["Moon topo"] - a_true)),
                          ("geo λS vs raw", gs, p.norm(raw["Sun geo"] - a_true)),
                          ("topo λS vs raw", ts, p.norm(raw["Sun topo"] - a_true)),
                          ("geo E", p.elong(gs, gm), eg["E"]), ("topo E", p.elong(ts, tm), et["E"]),
                          ("geo Y", p.yoga_angle(gs, gm), eg["Y"]), ("topo Y", p.yoga_angle(ts, tm), et["Y"])):
        c.close(lab, got, exp, arc, angle=True)
    # topocentric off: no dual, no warning, the geocentric paksha goes to the dashas (§8.3)
    off = x.birth_panchanga(jd, lat, lon, tz_hours(v), dict(calc, **{"core.positions.topocentric": False}), el)
    c.eq("off: topocentric null", off["topocentric"], None)
    c.eq("off: no topocentric warning", [w["code"] for w in off["warnings"]], [])
    c.eq("off: pakshaForDashas = geocentric paksha", off["pakshaForDashas"], eg["paksha"])
    c.eq("off: geocentric limbs unchanged (the panchanga stays geocentric)",
         {k: off[k] for k in ("tithi", "karana", "nakshatra", "yoga", "moonSign", "sunSign", "paksha")},
         {k: b[k] for k in ("tithi", "karana", "nakshatra", "yoga", "moonSign", "sunSign", "paksha")})
    c.done()
    return b


def test_topo_01():
    _topo_vector("TOPO-01")


def test_topo_02():
    _topo_vector("TOPO-02")


TOPO_TAIL = ("The pañcāṅga shows the geocentric values (almanac convention); the planet table, the daśā seed, the "
             "daśā pakṣa and the tārās use the topocentric Moon.")
TOPO_JANMA = (" The janma nakṣatra, and with it the Viṃśottarī lord and the tārā count, differ from a geocentric "
              "reading.")


def test_topo_03():
    b = _topo_vector("TOPO-03")
    c = _vec.Checker("E6A-X TOPO-03 §8.3, §8.2 text")
    c.eq("geocentric paksha shukla, dashas get krishna", (b["paksha"], b["pakshaForDashas"]), ("shukla", "krishna"))
    # §8.2 exact text; values from the vector (Ashlesha p4 Karka Purnima Bava Shukla -> Magha p1 Simha K. Pratipada
    # Balava Krishna) named by display §2.2-§2.4
    w = [w for w in b["warnings"] if w["code"] == "PANCHANGA_TOPOCENTRIC_DIFFERS"][0]
    c.eq("message", w["message"],
         "With topocentric positions these birth pañcāṅga limbs differ from the geocentric ones: "
         "nakṣatra geocentric Āśleṣā, topocentric Maghā; pāda geocentric 4, topocentric 1; "
         "Moon sign geocentric Karka (Karkaṭa), topocentric Siṃha; tithi geocentric Pūrṇimā, topocentric Kṛṣṇa "
         "Pratipadā; karaṇa geocentric Bava, topocentric Bālava; pakṣa geocentric Śukla, topocentric Kṛṣṇa. "
         + TOPO_TAIL + TOPO_JANMA)
    c.eq("no U+2192 (display §11.5)", "\u2192" in w["message"], False)
    c.done()


def test_topo_04():
    b = _topo_vector("TOPO-04")
    c = _vec.Checker("E6A-X TOPO-04 §8.2 text")
    w = [w for w in b["warnings"] if w["code"] == "PANCHANGA_TOPOCENTRIC_DIFFERS"][0]
    c.eq("message (the §8.2 example)", w["message"],
         "With topocentric positions these birth pañcāṅga limbs differ from the geocentric ones: yoga geocentric "
         "Vajra, topocentric Siddhi. " + TOPO_TAIL)
    c.done()


def test_topo_names():
    """§8.2 value names: display §2.4 tithi / karana rules, §6 fixed order."""
    c = _vec.Checker("§8.2 limb names")
    c.eq("tithi 0", p.tithi_iast(0), "Śukla Pratipadā")
    c.eq("tithi 14", p.tithi_iast(14), "Pūrṇimā")
    c.eq("tithi 15", p.tithi_iast(15), "Kṛṣṇa Pratipadā")
    c.eq("tithi 28", p.tithi_iast(28), "Kṛṣṇa Caturdaśī")
    c.eq("tithi 29", p.tithi_iast(29), "Amāvāsyā")
    c.eq("karana 0", p.karana_iast(0, "shakuniChatushpadaNaga"), "Kiṃstughna")
    c.eq("karana 7", p.karana_iast(7, "shakuniChatushpadaNaga"), "Viṣṭi (Bhadrā)")
    c.eq("karana 56", p.karana_iast(56, "shakuniChatushpadaNaga"), "Viṣṭi (Bhadrā)")
    c.eq("karana 57-59 default", [p.karana_iast(k, "shakuniChatushpadaNaga") for k in (57, 58, 59)],
         ["Śakuni", "Catuṣpada", "Nāga"])
    c.eq("karana 57-59 suryaSiddhanta", [p.karana_iast(k, "suryaSiddhanta") for k in (57, 58, 59)],
         ["Śakuni", "Nāga", "Catuṣpada"])
    c.eq("table sizes", [len(p.NAKSHATRA_IAST), len(p.SIGN_IAST), len(p.YOGA_IAST), len(p.TITHI_IAST)],
         [27, 12, 27, 14])
    c.done()


def test_topo_bases_and_order():
    """§8.2 'same basis as the geocentric limb' and the §2.5.5 / §8.2 warning order, on the TOPO-03 instant."""
    v = VEC["TOPO-03"]
    c = _vec.Checker("§8.2 topocentric bases / order")
    jd = v["input"]["jdUt"]
    lat, lon, el = place(v)
    base = {"core.positions.topocentric": True}
    b = x.birth_panchanga(jd, lat, lon, IST, dict(base, **{"core.ayanamsa.mode": "RAMAN",
                                                          "panchanga.calendarAyanamsa": "LAHIRI"}), el)
    c.eq("order: note before topocentric warning", [w["code"] for w in b["warnings"]],
         ["PANCHANGA_CALENDAR_AYANAMSA", "PANCHANGA_TOPOCENTRIC_DIFFERS"])
    # the dual's yoga is on the calendar basis: with cal LAHIRI it equals the all-LAHIRI dual's yoga
    lah = x.birth_panchanga(jd, lat, lon, IST, base, el)
    c.eq("topo yoga follows calA", b["topocentric"]["yoga"], lah["topocentric"]["yoga"])
    # and the dual's nakshatra is on the chart basis: it equals the RAMAN chart's own topocentric Moon
    with p.basis(p.settings({"core.ayanamsa.mode": "RAMAN"})):
        _s, m = p.topo_sun_moon(jd, lat, lon, el)
    c.eq("topo nakshatra follows chartA", b["topocentric"]["nakshatra"], p.nakshatra_index(m))
    c.eq("topo pada follows chartA", b["topocentric"]["pada"], p.pada_in_nak(m))
    c.eq("topo moonSign follows chartA", b["topocentric"]["moonSign"], p.sign_index(m))
    c.done()


# --------------------------------------------------------------------------- P1-P3 property tests (§2.5.3)

PROP_INSTANTS = [  # (jd UT, lat, lon): CAL / TOPO / BIRTH instants plus two ordinary ones
    (iso_jd("2025-01-13T21:30Z"), 28.63576, 77.22445),
    (iso_jd("2021-03-20T06:30Z"), 28.63576, 77.22445),
    (iso_jd("2029-04-14T00:00Z"), 28.63576, 77.22445),
    (iso_jd("2025-02-12T13:05Z"), 28.63576, 77.22445),
    (iso_jd("1984-07-09T15:45Z"), 18.5204, 73.8567),
]
COMPUTED = ("tithi", "karana", "nakshatra", "moonSign", "sunSign", "paksha", "yoga", "masa", "year", "ayana",
            "ritu", "topocentric", "pakshaForDashas", "sun", "vara", "dayNight", "calendarAyanamsa", "basis")
USER_P = {"core.ayanamsa.userT0JdTt": 2435553.5, "core.ayanamsa.userAyanT0Deg": 23.5,
          "core.ayanamsa.userAyanT0Kind": "true"}


def test_p1_chart_equals_explicit_mode():
    """P1: {mode X, 'chart'} and {mode X, X} give identical computed output (bit-exact). The §2.5.5 note's
    data.setting and sentence 2 differ by definition (see the report's ambiguity 1)."""
    c = _vec.Checker("§2.5.3 P1")
    for jd, lat, lon in PROP_INSTANTS[:3]:
        for mode in ("LAHIRI", "RAMAN", "KRISHNAMURTI", "SURYASIDDHANTA", "USER"):
            for topo in (False, True):
                base = dict(USER_P, **{"core.ayanamsa.mode": mode, "core.positions.topocentric": topo})
                a = x.birth_panchanga(jd, lat, lon, IST, dict(base, **{"panchanga.calendarAyanamsa": "chart"}))
                b = x.birth_panchanga(jd, lat, lon, IST, dict(base, **{"panchanga.calendarAyanamsa": mode}))
                lab = "%.3f %s topo=%s" % (jd, mode, topo)
                c.eq(lab, {k: a[k] for k in COMPUTED}, {k: b[k] for k in COMPUTED})
                c.eq(lab + " warning codes", [w["code"] for w in a["warnings"]], [w["code"] for w in b["warnings"]])
        y, m, d, _h = swe.revjul(jd + IST / 24)
        for mode in ("RAMAN", "KRISHNAMURTI"):
            da = x.day_panchanga_ext(y, m, int(d), lat, lon, calc={"core.ayanamsa.mode": mode,
                                                                   "panchanga.calendarAyanamsa": "chart"})
            db = x.day_panchanga_ext(y, m, int(d), lat, lon, calc={"core.ayanamsa.mode": mode,
                                                                   "panchanga.calendarAyanamsa": mode})
            c.eq("day %.3f %s" % (jd, mode), da, db)
    c.done()


def test_p2_p3_independence():
    """P2: for a fixed calA the calendar-basis fields do not depend on the chart mode or on topocentric.
    P3: the chart-basis fields do not depend on panchanga.calendarAyanamsa. Bit-exact."""
    c = _vec.Checker("§2.5.3 P2/P3")
    for jd, lat, lon in PROP_INSTANTS:
        for cal in ("LAHIRI", "RAMAN", "SURYASIDDHANTA"):
            ref = None
            for mode in ("LAHIRI", "RAMAN", "KRISHNAMURTI", "USER"):
                for topo in (False, True):
                    b = x.birth_panchanga(jd, lat, lon, IST, dict(USER_P, **{
                        "core.ayanamsa.mode": mode, "panchanga.calendarAyanamsa": cal,
                        "core.positions.topocentric": topo}))
                    got = {k: b[k] for k in CAL_KEYS}
                    if ref is None:
                        ref = got
                    c.eq("P2 %.3f cal %s chart %s topo %s" % (jd, cal, mode, topo), got, ref)
        for mode in ("LAHIRI", "RAMAN", "USER"):
            ref = None
            for cal in ("chart", "LAHIRI", "RAMAN", "KRISHNAMURTI", "SURYASIDDHANTA", "USER"):
                b = x.birth_panchanga(jd, lat, lon, IST, dict(USER_P, **{
                    "core.ayanamsa.mode": mode, "panchanga.calendarAyanamsa": cal}))
                got = {k: b[k] for k in CHART_KEYS}
                if ref is None:
                    ref = got
                c.eq("P3 %.3f chart %s cal %s" % (jd, mode, cal), got, ref)
    # day record: calendar fields independent of the chart mode (and of topocentric)
    for date in ("2021-03-20", "2023-08-01", "2029-04-20"):
        y, m, d = ymd(date)
        ref = None
        for mode in ("LAHIRI", "RAMAN", "KRISHNAMURTI"):
            for topo in (False, True):
                r = x.day_panchanga_ext(y, m, d, 28.63576, 77.22445, calc={
                    "core.ayanamsa.mode": mode, "panchanga.calendarAyanamsa": "KRISHNAMURTI",
                    "core.positions.topocentric": topo})
                if ref is None:
                    ref = r
                c.eq("P2 day %s chart %s topo %s" % (date, mode, topo), r, ref)
    c.done()


# --------------------------------------------------------------------------- dump sections (VARIANTS)

def _case(jd, calc=None):
    case = {"id": "t", "jd_ut": jd, "lat": 28.63576, "lon": 77.22445, "alt": 0.0, "tz_offset_hours": IST}
    if calc is not None:
        case["dump_settings"] = {"calc": calc}
    return case


def _dump(fn, key, case):
    dump_settings.check(case, getattr(sys.modules[fn.__module__], "VARIANTS")[key])
    with dump_settings.case_scope(case):
        return fn(case)


def test_dump_sections_variants():
    c = _vec.Checker("dump panchanga / panchanga-ext variants")
    jd = iso_jd("2025-01-13T21:30Z")  # BIRTH-01 instant: RAMAN and LAHIRI yogas differ
    plain = _dump(p.panchanga, "panchanga", _case(jd))
    chart = _dump(p.panchanga, "panchanga", _case(jd, {"panchanga": {"calendarAyanamsa": "chart"}}))
    c.eq("'chart' (chart LAHIRI) = default, bit-exact", chart, plain)
    raman = _dump(p.panchanga, "panchanga", _case(jd, {"panchanga": {"calendarAyanamsa": "RAMAN"}}))
    c.eq("cal RAMAN: nakshatra/tithi/karana stay on the chart basis",
         {k: raman[k] for k in raman if not k.startswith("yoga")}, {k: plain[k] for k in plain if not k.startswith("yoga")})
    c.eq("cal RAMAN: yoga Vishkambha (calendar basis; BIRTH-01 contrast)", (plain["yoga"], raman["yoga"]), (26, 0))
    topo = _dump(p.panchanga, "panchanga", _case(jd, {"core": {"positions": {"topocentric": True}}}))
    c.eq("topocentric on: the panchanga stays geocentric", topo, plain)
    systems = _dump(p.panchanga, "panchanga", _case(jd, {"panchanga": {"ayana": {"system": "tropical"},
                                                                       "ritu": {"system": "solarTropical"}}}))
    c.eq("ayana/ritu systems change no field of the panchanga section", systems, plain)
    ext_plain = _dump(x.panchanga_ext, "panchanga-ext", _case(iso_jd("2021-03-20T06:30Z")))
    ext_raman = _dump(x.panchanga_ext, "panchanga-ext",
                      _case(iso_jd("2021-03-20T06:30Z"), {"panchanga": {"calendarAyanamsa": "RAMAN"}}))
    c.eq("ext cal LAHIRI: Phalguna, Shaka 1942 (CAL-01)", (ext_plain["masa"]["amanta"], ext_plain["year"]["shaka"]),
         (11, 1942))
    c.eq("ext cal RAMAN: Adhika Chaitra, Shaka 1943 (CAL-01 contrast)",
         (ext_raman["masa"]["amanta"], ext_raman["masa"]["amanta_adhika"], ext_raman["year"]["shaka"]),
         (0, True, 1943))
    c.eq("ext: sunrise-based periods do not move", (ext_raman["horas"], ext_raman["rahu_kalam"]),
         (ext_plain["horas"], ext_plain["rahu_kalam"]))
    solar = _dump(x.panchanga_ext, "panchanga-ext", _case(iso_jd("2025-01-13T06:30Z"), {
        "panchanga": {"ayana": {"system": "tropical"}, "ritu": {"system": "solarTropical"}}}))
    c.eq("ext ayana/ritu systems (AYR-01): Uttarayana, Shishira", (solar["ayana"], solar["ritu"]), (0, 5))
    # declared leaves; core.ayanamsa.mode is deliberately not declared (frozen test_dump_registry, see panchanga.py)
    c.eq("panchanga VARIANTS", sorted(p.VARIANTS["panchanga"]),
         sorted(p.BASIS_PATHS + ["panchanga.ayana.system", "panchanga.ritu.system"]))
    c.eq("panchanga-ext VARIANTS", sorted(x.VARIANTS["panchanga-ext"]),
         sorted(p.BASIS_PATHS + ["panchanga.ayana.system", "panchanga.ritu.system"]))
    for mod, key in ((p, "panchanga"), (x, "panchanga-ext")):
        try:
            dump_settings.check(_case(jd, {"core": {"ayanamsa": {"mode": "RAMAN"}}}), mod.VARIANTS[key])
            c.eq(key + " rejects core.ayanamsa.mode", False, True)
        except dump_settings.UnsupportedVariant:
            c.eq(key + " rejects core.ayanamsa.mode", True, True)
    c.done()


# --------------------------------------------------------------------------- contrast cross-checks (N-version)

def test_contrast_cross_checks():
    """The fixture's 'contrast' / 'seLahiriReference' values: COMPUTED by the spec author's independent pyswisseph
    script, NOT external expected values. Agreement here is an N-version check of the 'calendar follows the chart'
    branch (and of the solver): indices exact, instants ±1.5 s (displayed to the second)."""
    c = _vec.Checker("E6A-X contrast cross-checks (COMPUTED)")
    for vid in ("CAL-01", "CAL-02", "CAL-03", "CAL-04", "CAL-05", "CAL-06", "CAL-07"):
        v = VEC[vid]
        con = v["contrast"]
        calc = con["settings"]
        dates = v["input"].get("dates") or [v["input"]["date"]]
        for k, val in con["values"].items():
            m = re.match(r"(\d{4}-\d{2}-\d{2}) (.*)", k)
            date, key = (m.group(1), m.group(2)) if m else (dates[0], k)
            rec = day(v, date, calc)
            lab = "%s %s %s" % (vid, date, key)
            if key == "masa.amanta":
                for f, fv in val.items():
                    c.eq(lab + "." + f, rec["masa"]["amanta"][f], fv)
            elif key.startswith("year."):
                c.eq(lab, rec["year"][key[5:]], val)
            elif _sys_key(key):
                name, system = _sys_key(key)
                c.eq(lab, day(v, date, with_(calc, **{"panchanga__%s__system" % name: system}))[name], val)
            elif key in ("sunSignAtSunrise", "ayana"):
                c.eq(lab, rec[key], val)
            elif key.endswith("[0].end"):
                c.close(lab, rec[key[:-7]][0]["end"], iso_jd(val), 1.5 * SEC)
            elif key == "sunRashi.sankrantiToday":
                c.eq(lab, rec["sunRashi"]["sankrantiToday"], val)
            elif key == "RAMAN Makara saṃkrānti":
                c.close(lab, x.sankranti(9, iso_jd("2025-01-01T00:00Z"), calc), iso_jd(val), 1.5 * SEC)
            else:
                raise AssertionError("unhandled contrast key %r" % k)
    ref = VEC["CAL-05"]["seLahiriReference"]
    rec = day(VEC["CAL-05"], "2025-01-13", {"core.ayanamsa.mode": "LAHIRI"})
    for lab, el, val in (("Ardra end", "nakshatra", "2025-01-13T%s+05:30" % ref["Ardra end"]),
                         ("Vaidhriti end", "yoga", "2025-01-14T%s+05:30" % ref["Vaidhriti end"]),
                         ("Mithuna end", "moonRashi", "2025-01-14T%s+05:30" % ref["Mithuna end"])):
        c.close("CAL-05 SE-Lahiri " + lab, rec[el][0]["end"], iso_jd(val), 1.5 * SEC)
    b = _birth(VEC["BIRTH-01"], VEC["BIRTH-01"]["contrast"]["settings"])
    cv = VEC["BIRTH-01"]["contrast"]["values"]
    c.eq("BIRTH-01 contrast yoga", b["yoga"]["index"], cv["yoga.index"])
    c.eq("BIRTH-01 contrast ayana", b["ayana"], cv["ayana"])
    c.eq("BIRTH-01 contrast note data", b["warnings"][0]["data"], cv["warnings[0].data"])
    chk = VEC["BIRTH-01"]["derivation"]["pyswissephCheck"]
    vals = {m[0]: tuple(float(t) for t in m[1:])
            for m in re.findall(r"(LAHIRI|RAMAN) λS (\d+\.\d+), λM (\d+\.\d+), Y (\d+\.\d+)", chk)}
    c.eq("BIRTH-01 pyswissephCheck parsed", sorted(vals), ["LAHIRI", "RAMAN"])
    jd = iso_jd(VEC["BIRTH-01"]["input"]["instantUt"])
    for mode, (s_exp, m_exp, y_exp) in vals.items():
        with p.basis(p.settings({"core.ayanamsa.mode": mode})):
            s_, m_ = p.sun_moon(jd)
        c.close("BIRTH-01 %s λS" % mode, s_, s_exp, 1e-4, angle=True)
        c.close("BIRTH-01 %s λM" % mode, m_, m_exp, 1e-4, angle=True)
        c.close("BIRTH-01 %s Y" % mode, p.yoga_angle(s_, m_), y_exp, 1e-4, angle=True)
    ss = x.sankranti(0, swe.julday(2025, 3, 1, 0.0, swe.GREG_CAL), {"panchanga.calendarAyanamsa": "SURYASIDDHANTA"})
    c.close("SS-01 SURYASIDDHANTA Meṣa saṃkrānti", ss, iso_jd(VEC["SS-01"]["contrast"]["values"]["Meṣa saṃkrānti"]),
            1.5 * SEC)
    c.eq("SS-01 SURYASIDDHANTA saṃkrānti is not on the almanac date", x.civil_date(ss, IST) != (2025, 4, 14), True)
    c.done()


def test_moon_rashi_start():
    """panchanga.md §16.1 / §15.13: every Moon-sign entry of the day record says since when. The first entry's start is
    its true ingress before the day (transition_before), every other entry's the previous entry's end. External vector:
    DRIK-DP New Delhi 2025-01-13 (CAL-05) prints "Mithuna upto 04:19 AM, Jan 14", so on 2025-01-14 the Moon has been in
    Karka since 04:19 IST (the fixture's Moon-sign tolerance, 2 min)."""
    c = _vec.Checker("moonRashi start (§16.1)")
    v = VEC["CAL-05"]
    m0 = day(v, "2025-01-14", {})["moonRashi"][0]
    c.eq("2025-01-14 moonRashi[0] is Karka", m0["idx"], 3)
    c.close("2025-01-14 moonRashi[0].start vs Drik (Mithuna upto 04:19 AM, Jan 14)", m0["start"],
            iso_jd("2025-01-14T04:19+05:30"), DRIK_TOL["moonRashi"])
    prev = day(v, "2025-01-13", {})["moonRashi"]
    c.eq("2025-01-13 Moon signs (its day runs to the 2025-01-14 sunrise)", [e["idx"] for e in prev], [2, 3])
    c.close("the ingress from both sides (two root searches, §9.1)", m0["start"], prev[0]["end"], 0.05 * SEC)
    for date in ("2024-10-31", "2025-01-14", "2025-06-21"):
        lst = day(v, date, {})["moonRashi"]
        for i in range(1, len(lst)):
            c.eq("%s moonRashi[%d].start = moonRashi[%d].end" % (date, i, i - 1), lst[i]["start"], lst[i - 1]["end"])
        c.eq("%s every entry starts before it ends" % date, all(e["start"] < e["end"] for e in lst), True)
    c.done()


def test_r2_range_start_1800():
    """panchanga.md Review log R2 (§13.1, §13.4): 1800-02-01 (the first supported civil date, astro-core §1.3) to the
    1800 Chaitra start. MeshaSankranti(1799) is outside the ephemeris and is bracketed from MeshaSankranti(1800)."""
    c = _vec.Checker("R2 range start 1800")
    # Expected from the spec arithmetic alone: Shaka 1721 began in 1799, VS = 1721 + 135, Kali = 1721 + 3179, south
    # = (1721 + 11) mod 60; north = jovianIdx over the bracket, which lies inside Jovian year 4957
    # (jovianYearChange(4957) = 1798-12-14, jovianYearChange(4958) = 1799-12-10), so (4957 + 26) mod 60.
    c.eq("Jovian year 4957 starts before 1799-03-01", x.jovian_year_change(4957) < swe.julday(1799, 3, 1, 0.0), True)
    c.eq("Jovian year 4958 starts after 1799-06-01", x.jovian_year_change(4958) > swe.julday(1799, 6, 1, 0.0), True)
    exp = {"shaka": 1721, "vsChaitradi": 1856, "kali": 4900, "samvatsaraSouth": (1721 + 11) % 60,
           "samvatsaraNorth": (4957 + 26) % 60}
    for cal in ("LAHIRI", "RAMAN", "SURYASIDDHANTA", "chart"):
        for chart in ("LAHIRI", "KRISHNAMURTI"):
            calc = {"core.ayanamsa.mode": chart, "panchanga.calendarAyanamsa": cal}
            lab = "%s/%s" % (chart, cal)
            dr = x.day_record(1800, 2, 1, 28.6, 77.2, calc=calc)
            b = x.birth_panchanga(swe.julday(1800, 2, 1, 6.5, swe.GREG_CAL), 28.6, 77.2, IST, calc)
            for k, v in exp.items():
                c.eq(lab + " day " + k, dr["year"][k], v)
                c.eq(lab + " birth " + k, b["year"][k], v)
    # after the 1800 year start: Shaka 1722, north = jovianIdx(MeshaSankranti(1800)) directly
    may = x.day_record(1800, 5, 15, 28.6, 77.2)
    c.eq("1800-05-15 Shaka", may["year"]["shaka"], 1722)
    # The bracket rule against the direct definition, for years whose March 1 is inside the range: forcing the
    # bracket must give the same name (or refuse, never a different one).
    agree = 0
    for G in range(1801, 1861):
        direct = x.jovian_idx(x.mesha_sankranti(G))
        saved = p.JD_MIN_USABLE
        p.JD_MIN_USABLE = swe.julday(G, 3, 1, 0.0, swe.GREG_CAL) + 1.0  # make March 1 of G "out of range"
        try:
            got = x.north_samvatsara(G)
        except p.EphemerisError:
            got = None
        finally:
            p.JD_MIN_USABLE = saved
        if got is not None:
            agree += 1
            c.eq("G=%d bracket = direct" % G, got, direct)
    c.eq("the bracket decides most years (refuses only near a Jovian year change)", agree >= 50, True)
    c.done()


def test_polar_note():
    """panchanga.md §7 (engine cohesion pass, 2026-12-09): the birth chart's SUNRISE_POLAR says what is not computed,
    then the cause, in the form and with the data.missing of the chart's other polar notes; it is raised exactly when
    the birth lies in no Vedic day; its list uses the names of the §15.0.2 table (Wave 2A engine pass). Tromsø
    2026-12-07 11:00 UT (12:00 CET): timeanddate.com, polar night 2026-11-27 … 2027-01-15, no sunrise. New Delhi at
    the same instant has its sunrise.

    panchanga.md §7, §16.2 (Wave 2A engine pass, 2026-12-09): the day record of a day that is not ordinary is the §16.1
    record from the divisions, with §15.0.2's one note naming only what is missing. Tromsø 2025-11-22 under the
    defaults (the last hinduGeometric sunrise before the polar night, no next sunrise): 2025-11-22 is a Saturday, so
    vāra 6, Rāhu kāla = the third eighth of the day (§15.1, by hand sr0 + 2·D/8 = JD 2461001.9283365), 12 day horās
    from Saturn (§15.4, SS 12.78-79)."""
    c = _vec.Checker("§7 polar note")
    jd = swe.julday(2026, 12, 7, 11.0, swe.GREG_CAL)
    b = x.birth_panchanga(jd, 69.6492, 18.9553, 1.0)
    c.eq("Tromsø: no sunrise before the birth", b["sun"]["sunrise"], None)
    c.eq("Tromsø: the one polar note, text and data", [w for w in b["warnings"] if w["code"] == "SUNRISE_POLAR"], [{
        "code": "SUNRISE_POLAR", "severity": "warning",
        "message": "The vāra, the values at sunrise, the kṣaya/vṛddhi tags, the kālas, horās, Choghaḍiyā and Abhijit "
                   "are not computed: this Vedic day has no sunrise at this place.",
        "source": "panchanga §7; astro-core §6.2", "data": {"missing": "sunrise"}}])
    c.eq("no developer's 'undefined' in it", any(re.search(r"\bundefined\b", w.get("message", "")) for w in b["warnings"]),
         False)
    d = x.birth_panchanga(jd, 28.6139, 77.2090, 5.5)
    c.eq("New Delhi: no polar note", [w["code"] for w in d["warnings"] if w["code"] == "SUNRISE_POLAR"], [])
    all_items = ("the vāra, Rāhu kāla, Yamagaṇḍa, Gulika kāla, Abhijit, the day muhūrtas, the night muhūrtas, the day "
                 "horās, the night horās, the day Choghaḍiyā, the night Choghaḍiyā, Durmuhūrta, Niśītha, Brāhma "
                 "muhūrta, the day length, the night length, the next day's first horā, the next day's first "
                 "Choghaḍiyā, the values at sunrise and the kṣaya/vṛddhi tags")
    all_keys = ("vara,rahuKalam,yamaganda,gulikaKalam,abhijit,dayMuhurtas,nightMuhurtas,dayHoras,nightHoras,"
                "dayChoghadiya,nightChoghadiya,durmuhurta,nishita,brahmaMuhurta,dinamana,ratrimana,horaFollowing,"
                "choghadiyaFollowing,udaya,kshayaVriddhi")
    day = x.day_record(2026, 12, 7, 69.6492, 18.9553)
    c.eq("Tromsø 2026-12-07 day record: §15.0.2's note, every item, data.missing by §15.0.2",
         [w for w in day["warnings"] if w["code"] == "SUNRISE_POLAR"], [{
             "code": "SUNRISE_POLAR", "severity": "warning",
             "message": "No sunrise at this place for 2026-12-07: %s are not computed." % all_items,
             "source": "panchanga §15.0.2; astro-core §6.4", "data": {"missing": "sunrise", "unavailable": all_keys}}])
    c.eq("Tromsø 2026-12-07: no vāra", day["vara"], None)
    lon = 18.95508
    last = x.day_record(2025, 11, 22, 69.6489, lon, shift=p.date_line_shift(1.0, lon))
    sr0, ss0 = last["sun"]["sunrise"], last["sun"]["sunset"]
    c.eq("Tromsø 2025-11-22: sunrise and sunset, no next sunrise",
         (sr0 is not None, ss0 is not None, last["sun"]["nextSunrise"]), (True, True, None))
    c.eq("Tromsø 2025-11-22: vāra 6 (a Saturday)", last["vara"], {"index": 6, "lord": "Sa"})
    D = ss0 - sr0
    c.eq("Tromsø 2025-11-22: Rāhu kāla = Saturday's third eighth (§15.1)", last["rahuKalam"],
         {"start": sr0 + 2 * D / 8, "end": sr0 + 3 * D / 8})
    c.close("Tromsø 2025-11-22: Rāhu kāla start, by hand", last["rahuKalam"]["start"], 2461001.9283365, 0.01 / 86400)
    c.eq("Tromsø 2025-11-22: 12 day horās from Saturn (§15.4)", [h["lord"] for h in last["horas"]],
         ["Sa", "Ju", "Ma", "Su", "Ve", "Me", "Mo", "Sa", "Ju", "Ma", "Su", "Ve"])
    c.eq("Tromsø 2025-11-22: Abhijit = the 8th day muhūrta (§15.3)", last["abhijit"],
         {"start": sr0 + 7 * D / 15, "end": sr0 + 8 * D / 15})
    c.eq("Tromsø 2025-11-22: the values at sunrise (§15.0.2 `udaya`)", last["masa"] is not None, True)
    c.eq("Tromsø 2025-11-22: §15.0.2's note names only what is missing",
         [(w["message"], w["data"]) for w in last["warnings"] if w["code"] == "SUNRISE_POLAR"],
         [("No next sunrise at this place for 2025-11-22: the night muhūrtas, the night horās, the night Choghaḍiyā, "
           "Niśītha, the night length, the next day's first horā, the next day's first Choghaḍiyā and the kṣaya/vṛddhi "
           "tags are not computed.",
           {"missing": "nextSunrise",
            "unavailable": "nightMuhurtas,nightHoras,nightChoghadiya,nishita,ratrimana,horaFollowing,"
                           "choghadiyaFollowing,kshayaVriddhi"})])
    c.done()


def test_zz_every_vector_exercised():
    c = _vec.Checker("E6A-X coverage")
    c.eq("every vector id exercised", sorted(SEEN), sorted(VEC))
    c.done()
