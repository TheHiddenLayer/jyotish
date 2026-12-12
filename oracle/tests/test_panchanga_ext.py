"""Spec test vectors for oracle/py/panchanga_ext.py (dump key "panchanga-ext"; docs/spec/panchanga.md §7, §10-§17).

Run with pytest:
    python -I -m pytest oracle/tests/test_panchanga_ext.py

Large tables (§17.5 sankrantis, §17.7 years, §17.8 periods, §17.6 adhika list) are parsed out of panchanga.md so
no transcription error can creep in; the small §17.4 masa columns and §17.9 / §17.10 lists are inline.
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


import swisseph as swe

import _vec
import panchanga as p
import panchanga_ext as x

SEC = 1.0 / 86400
MIN = 60 * SEC
IST = 5.5
CEST = 2.0
DELHI = (28.63576, 77.22445)
CHENNAI = (13.08778, 80.27833)
TRONDHEIM = (63.43049, 10.39506)
TROMSO = (69.6489, 18.95508)
PLACES = {"Delhi": (DELHI, IST), "Chennai": (CHENNAI, IST), "Trondheim": (TRONDHEIM, CEST)}
U, H = "upperLimbRefracted", "hinduGeometric"
TEXT = _vec.read_spec("panchanga.md")
MAX_DEV = [0.0]
M = {n: i for i, n in enumerate(x.MASA_NAMES)}
SV = {n: i for i, n in enumerate(x.SAMVATSARA_NAMES)}


def ymd(s):
    return tuple(int(v) for v in s.split("-"))


def jd_of(s, off=0.0):
    """'YYYY-MM-DD hh:mm[:ss]' local (off hours east of UT) -> JD UT."""
    date, time = s.split()
    y, m, d = ymd(date)
    parts = [float(v) for v in time.split(":")]
    hh = parts[0] + parts[1] / 60 + (parts[2] / 3600 if len(parts) > 2 else 0.0)
    return swe.julday(y, m, d, hh - off, swe.GREG_CAL)


def local(jd, off):
    """JD UT -> (date 'YYYY-MM-DD', 'hh:mm' floored) in the zone."""
    y, m, d, h = swe.revjul(jd + off / 24.0, swe.GREG_CAL)
    tot = int(h * 60 + 1e-9)
    return "%04d-%02d-%02d" % (y, m, d), "%02d:%02d" % (tot // 60, tot % 60)


def next_date(date, k=1):
    y, m, d = ymd(date)
    yy, mm, dd, _h = swe.revjul(swe.julday(y, m, d, 12.0) + k)
    return "%04d-%02d-%02d" % (yy, mm, dd)


def day(place, date, definition=H, **settings):
    (lat, lon) = place
    y, m, d = ymd(date)
    return x.day_panchanga_ext(y, m, d, lat, lon, definition, settings or None)


def close_jd(c, label, got, exp, tol=1.0 * SEC):
    if got is not None and tol <= 1.0 * SEC:
        MAX_DEV[0] = max(MAX_DEV[0], abs(got - exp))
    c.close(label, got, exp, tol)


# --------------------------------------------------------------------------- §17.4 masa / vara / paksha


# place, date, vara, udaya tithi (1..30), (amanta, adhika), (purnimanta, adhika)
T17_4 = [
    ("Delhi", "2024-10-31", 4, 29, ("Ashwina", 0), ("Kartika", 0)),
    ("Delhi", "2024-11-01", 5, 30, ("Ashwina", 0), ("Kartika", 0)),
    ("Delhi", "2025-01-14", 2, 16, ("Pausha", 0), ("Magha", 0)),
    ("Delhi", "2025-01-15", 3, 17, ("Pausha", 0), ("Magha", 0)),
    ("Delhi", "2025-02-27", 4, 29, ("Magha", 0), ("Phalguna", 0)),
    ("Delhi", "2025-04-29", 2, 2, ("Vaishakha", 0), ("Vaishakha", 0)),
    ("Delhi", "2025-10-20", 1, 29, ("Ashwina", 0), ("Kartika", 0)),
    ("Delhi", "2025-10-21", 2, 30, ("Ashwina", 0), ("Kartika", 0)),
    ("Delhi", "2025-12-19", 5, 30, ("Margashirsha", 0), ("Pausha", 0)),
    ("Delhi", "2026-04-20", 1, 3, ("Vaishakha", 0), ("Vaishakha", 0)),
    ("Delhi", "2026-05-10", 0, 23, ("Vaishakha", 0), ("Jyeshtha", 0)),
    ("Delhi", "2026-06-05", 5, 20, ("Jyeshtha", 1), ("Jyeshtha", 1)),
    ("Delhi", "2026-06-15", 1, 30, ("Jyeshtha", 1), ("Jyeshtha", 1)),
    ("Delhi", "2026-06-20", 6, 6, ("Jyeshtha", 0), ("Jyeshtha", 0)),
    ("Delhi", "2026-07-05", 0, 20, ("Jyeshtha", 0), ("Ashadha", 0)),
    ("Chennai", "2025-01-14", 2, 16, ("Pausha", 0), ("Magha", 0)),
    ("Trondheim", "2025-06-21", 6, 25, ("Jyeshtha", 0), ("Ashadha", 0)),
]


def test_17_4_masa_vara_paksha():
    c = _vec.Checker("§17.4 masa/vara/paksha (U and H)")
    for place, date, vara, tithi, (am, aa), (pm, pa) in T17_4:
        for definition in (U, H):
            d = day(PLACES[place][0], date, definition)
            lab = "%s %s %s" % (place, date, definition[:5])
            c.eq(lab + " vara", d["vara"], vara)
            c.eq(lab + " paksha", d["paksha"], 0 if tithi <= 15 else 1)
            c.eq(lab + " amanta", (d["masa"]["amanta"], d["masa"]["amanta_adhika"]), (M[am], bool(aa)))
            c.eq(lab + " purnimanta", (d["masa"]["purnimanta"], d["masa"]["purnimanta_adhika"]), (M[pm], bool(pa)))
            c.eq(lab + " kshaya_follows", d["masa"]["kshaya_follows"], False)
    c.done()


def test_17_4_polar_tromso():
    c = _vec.Checker("§17.4 Tromso polar")
    d = day(TROMSO, "2025-06-21")
    c.eq("polar", d["polar"], True)
    c.eq("date", d["date"], "2025-06-21")
    for k in x.KEYS:
        if k not in ("date", "polar"):
            c.eq(k + " null", d[k], None)
    c.eq("key order", list(d), x.KEYS)
    c.done()


# --------------------------------------------------------------------------- §17.6 masa / adhika / kshaya


# instant inside the month (IST), NM start (IST), next NM (IST), name, adhika, kshayaFollows
T17_6 = [
    ("2023-08-01 12:00", "2023-07-18 00:01:50", "2023-08-16 15:08:11", "Shravana", True, False),
    ("2026-06-01 12:00", "2026-05-17 01:31:03", "2026-06-15 08:24:10", "Jyeshtha", True, False),
    ("2029-03-25 12:00", "2029-03-15 09:49:16", "2029-04-14 03:10:11", "Chaitra", True, False),
    ("1963-12-01 12:00", "1963-11-16 12:20:16", "1963-12-16 07:36:15", "Kartika", False, True),
    ("1983-02-01 12:00", "1983-01-14 10:37:47", "1983-02-13 06:01:49", "Pausha", False, True),
    ("1926-03-20 12:00", "1926-03-14 08:50:00", "1926-04-12 18:26:14", "Phalguna", False, False),
    ("1926-04-20 12:00", "1926-04-12 18:26:14", None, "Chaitra", False, False),
]


def test_17_6_masa_cases():
    c = _vec.Checker("§17.6 masa cases")
    for inst, nm1, nm2, name, adh, ksh in T17_6:
        A = x.amanta_month(jd_of(inst, IST))
        c.eq(inst + " name", A["name"], M[name])
        c.eq(inst + " adhika", A["adhika"], adh)
        c.eq(inst + " kshayaFollows", A["kshayaFollows"], ksh)
        close_jd(c, inst + " nm1", A["start"], jd_of(nm1, IST))
        if nm2:
            close_jd(c, inst + " nm2", A["end"], jd_of(nm2, IST))
    # 1926 edge: lambda_S at the two new moons (§17.6 row), Meena sankranti 33 min after NM1
    A = x.amanta_month(jd_of("1926-03-20 12:00", IST))
    c.close("1926 lamS(nm1)", p.f_sun(A["start"]), 329.97695, 2e-5)
    c.close("1926 lamS(nm2)", p.f_sun(A["end"]), 359.03934, 2e-5)
    c.close("1926 Meena sankranti", p.transition_after(p.f_sun, 330.0, A["start"]),
            jd_of("1926-03-14 09:23:17", IST), 1.0 * SEC)
    # sankrantis quoted (minute) in the §17.6 rows
    for target, start, when in ((60.0, "2026-05-17 01:31", "2026-06-15 12:53"),
                                (0.0, "2029-03-15 09:49", "2029-04-14 03:54"),
                                (210.0, "1963-11-16 12:20", "1963-11-16 16:09"),
                                (240.0, "1963-11-16 12:20", "1963-12-16 06:46"),
                                (270.0, "1983-01-14 10:37", "1983-01-14 14:20"),
                                (300.0, "1983-01-14 10:37", "1983-02-13 03:20")):
        got = p.transition_after(p.f_sun, target, jd_of(start, IST))
        c.close("sankranti %g %s" % (target, when), got, jd_of(when, IST) + 0.5 * MIN, 0.5 * MIN + SEC)
    c.done()


def test_17_6_purnimanta_and_day_level():
    c = _vec.Checker("§17.6 purnimanta / §12.4 day level")
    rows = [  # date (Delhi, H and U), amanta (name, adhika), purnimanta (name, adhika)
        ("2029-03-10", ("Phalguna", False), ("Chaitra", False)),
        ("2029-03-20", ("Chaitra", True), ("Chaitra", True)),
        ("2029-04-20", ("Chaitra", False), ("Chaitra", False)),
        ("2026-06-15", ("Jyeshtha", True), ("Jyeshtha", True)),  # NM at 08:23 after sunrise (§12.4)
        ("2026-06-16", ("Jyeshtha", False), ("Jyeshtha", False)),
    ]
    for date, (am, aa), (pm, pa) in rows:
        for definition in (U, H):
            d = day(DELHI, date, definition)
            c.eq(date + " amanta", (d["masa"]["amanta"], d["masa"]["amanta_adhika"]), (M[am], aa))
            c.eq(date + " purnimanta", (d["masa"]["purnimanta"], d["masa"]["purnimanta_adhika"]), (M[pm], pa))
    d = day(DELHI, "2026-06-15")
    close_jd(c, "2026-06-15 amanta_end", d["masa"]["amanta_end_jd"], jd_of("2026-06-15 08:24:10", IST))
    close_jd(c, "2026-06-15 amanta_start", d["masa"]["amanta_start_jd"], jd_of("2026-05-17 01:31:03", IST))
    c.done()


def _scan_months(y0, y1):
    A = x.amanta_month(swe.julday(y0, 1, 1, 0.0))
    out = []
    end = swe.julday(y1 + 1, 1, 1, 0.0)
    while A["start"] < end:
        out.append(A)
        A = x.amanta_month(A["end"] + x.NEXT_MONTH_EPS)
    return out


def test_17_6_adhika_list_and_counts():
    c = _vec.Checker("§17.6 adhika 2000-2100, counts 1900-2100")
    months = _scan_months(1900, 2100)
    sect = TEXT[TEXT.index("All adhika months 2000–2100"):TEXT.index("Kshaya-masa years 1900–2100")]
    exp = re.findall(r"(\d{4}-\d{2}-\d{2})\s+([A-Z][a-z]+)", sect)
    got = [(local(A["start"], IST)[0], x.MASA_NAMES[A["name"]]) for A in months
           if A["adhika"] and 2000 <= int(local(A["start"], IST)[0][:4]) <= 2100]
    c.eq("adhika list 2000-2100 (%d entries)" % len(exp), got, exp)
    in_range = [A for A in months if 1900 <= int(local(A["start"], IST)[0][:4]) <= 2100]
    c.eq("adhika count 1900-2100", sum(1 for A in in_range if A["adhika"]), 76)
    c.eq("kshaya years 1900-2100", sorted({local(A["start"], IST)[0][:4] for A in in_range if A["kshayaFollows"]}),
         ["1963", "1983"])
    # continuity: consecutive months share the new moon (no gaps, no duplicates)
    gaps = [i for i in range(1, len(months)) if abs(months[i]["start"] - months[i - 1]["end"]) > 1e-6]
    c.eq("month chain continuous", gaps, [])
    c.done()


# --------------------------------------------------------------------------- §13.1 / §13.3 years at DRIK dates


# date (Delhi), shaka, VS, Kartikadi VS (None = not given), Kali (None = not given)
T13_1 = [
    ("2024-10-31", 1946, 2081, 2080, None),
    ("2025-04-29", 1947, 2082, None, 5126),
    ("2025-10-20", 1947, 2082, 2081, None),
    ("2026-04-20", 1948, 2083, 2082, None),
    ("2027-04-20", 1949, 2084, None, None),
    ("2028-04-20", 1950, 2085, None, None),
    ("2029-03-10", 1950, 2085, 2085, None),
    ("2029-03-20", 1951, 2086, 2085, None),
]
SOUTH = {1946: "Krodhi", 1947: "Vishvavasu", 1948: "Parabhava", 1949: "Plavanga", 1950: "Kilaka", 1951: "Saumya"}
KARTIKADI = {2080: "Rakshasa", 2081: "Nala", 2082: "Pingala", 2083: "Kalayukta", 2084: "Siddharthi", 2085: "Raudra"}


def test_13_1_year_numbers():
    c = _vec.Checker("§13.1/§13.3 years at DRIK dates")
    for date, shaka, vs, vsk, kali in T13_1:
        for definition in (U, H):
            yr = day(DELHI, date, definition)["year"]
            c.eq(date + " shaka", yr["shaka"], shaka)
            c.eq(date + " vikram", yr["vikram"], vs)
            c.eq(date + " south", x.SAMVATSARA_NAMES[yr["samvatsara_south"]], SOUTH[shaka])
            c.eq(date + " kali", yr["kali"], shaka + 3179)
            if vsk is not None:
                c.eq(date + " kartikadi", yr["vikram_kartikadi"], vsk)
                c.eq(date + " kartikadi name", x.SAMVATSARA_NAMES[yr["samvatsara_kartikadi"]], KARTIKADI[vsk])
            if kali is not None:
                c.eq(date + " kali value", yr["kali"], kali)
    # Kartikadi names 2083 / 2084 (§13.3): inside Kartika 2026 / 2027
    for date, vsk in (("2026-11-20", 2083), ("2027-11-20", 2084)):
        yr = day(DELHI, date)["year"]
        c.eq(date + " kartikadi", yr["vikram_kartikadi"], vsk)
        c.eq(date + " kartikadi name", x.SAMVATSARA_NAMES[yr["samvatsara_kartikadi"]], KARTIKADI[vsk])
    # year start = start of Adhika Chaitra 2029 (startsAtAdhikaChaitra = true)
    close_jd(c, "2029 year start", day(DELHI, "2029-03-20")["year"]["year_start_jd"],
             jd_of("2029-03-15 09:49:16", IST))
    c.done()


# --------------------------------------------------------------------------- §17.7 samvatsara table


def _first_word(cell):
    return re.sub(r"\*", "", cell).split()[0]


def test_17_7_samvatsara_table():
    c = _vec.Checker("§17.7 years/samvatsara (parsed)")
    rows = _vec.md_table_after(TEXT, "### 17.7 Years and samvatsara")
    c.eq("row count", len(rows), 23)
    for r in rows:
        G = int(r[0])
        ms = x.mesha_sankranti(G)
        close_jd(c, "%d Mesha sankranti" % G, ms, jd_of(r[1], IST))
        yr = day(DELHI, "%d-05-01" % G)["year"]
        c.eq("%d shaka" % G, yr["shaka"], int(r[2]))
        c.eq("%d south" % G, x.SAMVATSARA_NAMES[yr["samvatsara_south"]], r[3])
        c.eq("%d VS" % G, yr["vikram"], int(r[4]))
        c.eq("%d north" % G, x.SAMVATSARA_NAMES[yr["samvatsara_north"]], _first_word(r[5]))
        c.eq("%d fixedOffset" % G, x.SAMVATSARA_NAMES[(int(r[4]) + 9) % 60], _first_word(r[6]))
        # every model year-change instant in the span column (IST, rounded to the minute)
        stamps = re.findall(r"\d{4}-\d{2}-\d{2} \d{2}:\d{2}", r[7])
        n_ms = int(x.jovian_signs(ms) // 1)
        # The listed minutes are TRUNCATED, not rounded as the §17 intro says: model - listed lies in [-0.5, 56.3] s
        # for all 25 instants (sawtooth). Accept model - listed in [-1 s, 61 s).
        for s in stamps:
            t = jd_of(s, IST)
            n = round(x.jovian_signs(t))
            c.close("%d jovian change %s" % (G, s), x.jovian_year_change(n), t + 30 * SEC, 31 * SEC)
        # the last instant of the cell = end of the Jovian year running at Mesha sankranti (G)
        c.close("%d jovian end" % G, x.jovian_year_change(n_ms + 1), jd_of(stamps[-1], IST) + 30 * SEC, 31 * SEC)
        # DRIK year-change instants: model is 2h08-3h21 late; contract tolerance +-4 h (§13.4)
        for hh, mm, ap, mon, dd, yy in re.findall(r"upto (\d\d):(\d\d) (AM|PM), (\w{3}) (\d\d), (\d{4})", r[8]):
            h24 = int(hh) % 12 + (12 if ap == "PM" else 0)
            mo = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"].index(mon) + 1
            t = jd_of("%s-%02d-%s %02d:%s" % (yy, mo, dd, h24, mm), IST)
            n = round(x.jovian_signs(t))
            c.close("%d DRIK jovian %s-%s" % (G, mon, dd), x.jovian_year_change(n), t, 4.0 / 24)
    c.done()


# --------------------------------------------------------------------------- §17.5 sankranti / solar month


def test_17_5_sankranti_solar_month():
    c = _vec.Checker("§17.5 sankranti (parsed)")
    rows = _vec.md_table_after(TEXT, "### 17.5 Sankranti instants")
    c.eq("row count", len(rows), 36)
    for r in rows:
        lam = int(r[1].split()[0])
        t = jd_of(r[3])  # SE UT
        date = local(t, IST)[0]
        lab = "%s %d" % (r[0], lam)
        # Hindu day (Delhi, H) containing the sankranti: civil date D, or D-1 if before D's sunrise
        d = day(DELHI, date)
        if t < d["sunrise_jd"]:
            d = day(DELHI, next_date(date, -1))
        sm = d["solar_month"]
        close_jd(c, lab + " sankranti_today", sm["sankranti_today_jd"], t)
        close_jd(c, lab + " next_sankranti", sm["next_sankranti_jd"], t)
        c.eq(lab + " sun_sign before", sm["sun_sign"], (lam // 30 - 1) % 12)
        # three days later: the solar month began at the sankranti
        d3 = day(DELHI, next_date(date, 3))["solar_month"]
        close_jd(c, lab + " sankranti (+3 d)", d3["sankranti_jd"], t)
        c.eq(lab + " sun_sign (+3 d)", d3["sun_sign"], lam // 30)
        c.eq(lab + " no sankranti (+3 d)", d3["sankranti_today_jd"], None)
    c.done()


# --------------------------------------------------------------------------- §17.8 Rahu / Yama / Gulika / Abhijit


def _span(cell):
    m = re.search(r"(\d\d:\d\d:\d\d)–(\d\d:\d\d:\d\d)", cell)
    return m.groups() if m else None


def test_17_8_kalams_abhijit():
    c = _vec.Checker("§17.8 kalams/abhijit U+H (parsed)")
    rows = _vec.md_table_after(TEXT, "### 17.8 Rahu kalam")
    c.eq("row count", len(rows), 17)
    for r in rows:
        place, date = r[0].split()[0], r[0].split()[1]
        (lat_lon, off) = PLACES[place]
        for definition, cols in ((U, (1, 2, 3, 4)), (H, (6, 7, 8, 9))):
            if _span(r[cols[0]]) is None:
                continue
            d = day(lat_lon, date, definition)
            show = day(lat_lon, date, definition, wednesday="show")
            for key, col in zip(("rahu_kalam", "yamaganda", "gulika_kalam", "abhijit"), cols):
                sp = _span(r[col])
                lab = "%s %s %s %s" % (place, date, definition[:5], key)
                if key == "abhijit" and "DEFAULT output none" in r[col]:
                    c.eq(lab + " default none", d["abhijit"], None)
                    iv = show["abhijit"]
                else:
                    iv = d[key]
                close_jd(c, lab + " start", iv["start_jd"], jd_of(date + " " + sp[0], off))
                close_jd(c, lab + " end", iv["end_jd"], jd_of(date + " " + sp[1], off))
    c.done()


# --------------------------------------------------------------------------- §17.9 hora / choghadiya


HORA_U = ("1 Mars 07:15–08:07 · 2 Sun 08:07–09:00 · 3 Venus 09:00–09:52 · 4 Mercury 09:52–10:45 · "
          "5 Moon 10:45–11:37 · 6 Saturn 11:37–12:30 · 7 Jupiter 12:30–13:22 · 8 Mars 13:22–14:15 · "
          "9 Sun 14:15–15:07 · 10 Venus 15:07–16:00 · 11 Mercury 16:00–16:52 · 12 Moon 16:52–17:45 · "
          "13 Saturn 17:45–18:52 · 14 Jupiter 18:52–20:00 · 15 Mars 20:00–21:07 · 16 Sun 21:07–22:15 · "
          "17 Venus 22:15–23:22 · 18 Mercury 23:22–00:30 · 19 Moon 00:30–01:37 · 20 Saturn 01:37–02:45 · "
          "21 Jupiter 02:45–03:52 · 22 Mars 03:52–05:00 · 23 Sun 05:00–06:07 · 24 Venus 06:07–07:14")
CHOG_DAY = ("Rog 07:15–08:33, Udveg 08:33–09:52, Chal 09:52–11:11, Labh 11:11–12:30, Amrit 12:30–13:49, "
            "Kaal 13:49–15:07, Shubh 15:07–16:26, Rog 16:26–17:45")
CHOG_NIGHT = ("Kaal 17:45–19:26, Labh 19:26–21:07, Udveg 21:07–22:49, Shubh 22:49–00:30, Amrit 00:30–02:11, "
              "Chal 02:11–03:52, Rog 03:52–05:33, Kaal 05:33–07:14")
CODE = {"Sun": "Su", "Moon": "Mo", "Mars": "Ma", "Mercury": "Me", "Jupiter": "Ju", "Venus": "Ve", "Saturn": "Sa"}
# §15.5 quality, hand-worked for 2025-01-14: DRIK-CH prints the names (Roga, Udvega, Chara, Labha, Amrita, Kala,
# Shubha, Roga / Kala, Labha, Udvega, Shubha, Amrita, Chara, Roga, Kala), and Drik labels each name (Roga Evil, Udvega
# Bad, Chara Neutral, Labha Gain, Amrita Best, Kala Loss, Shubha Good: DRIK-CH2); §15.5 reads Best, Good, Gain as
# favourable, Neutral as neutral, and Bad, Evil, Loss as unfavourable.
CHOG_LABELS = {"day": "Evil Bad Neutral Gain Best Loss Good Evil", "night": "Loss Gain Bad Good Best Neutral Evil Loss"}
DRIK_LABEL_QUALITY = {"Best": "favourable", "Good": "favourable", "Gain": "favourable", "Neutral": "neutral",
                      "Bad": "unfavourable", "Evil": "unfavourable", "Loss": "unfavourable"}


def test_17_9_hora_choghadiya():
    c = _vec.Checker("§17.9 hora/choghadiya Delhi 2025-01-14")
    d = day(DELHI, "2025-01-14", U)
    items = re.findall(r"(\d+) (\w+) (\d\d:\d\d)–(\d\d:\d\d)", HORA_U)
    c.eq("hora count", (len(items), len(d["horas"])), (24, 24))
    for (i, lord, a, b), h in zip(items, d["horas"]):
        c.eq("hora %s lord" % i, h["lord"], CODE[lord])
        c.eq("hora %s start" % i, local(h["start_jd"], IST)[1], a)
        c.eq("hora %s end" % i, local(h["end_jd"], IST)[1], b)
    c.eq("hora 25 = Wednesday lord", x.CHALDEAN[(x.CHALDEAN.index("Ma") + 24) % 7], x.WEEKDAY_LORD[3])
    for part, txt in (("day", CHOG_DAY), ("night", CHOG_NIGHT)):
        items = re.findall(r"(\w+) (\d\d:\d\d)–(\d\d:\d\d)", txt)
        labels = CHOG_LABELS[part].split()
        c.eq("%s count" % part, (len(items), len(labels), len(d["choghadiya"][part])), (8, 8, 8))
        for j, ((name, a, b), label, e) in enumerate(zip(items, labels, d["choghadiya"][part])):
            c.eq("%s %d keys" % (part, j), list(e), ["lord", "quality", "start_jd", "end_jd"])
            c.eq("%s %d name" % (part, j), x.CHOGHADIYA_NAMES[e["lord"]], name)
            c.eq("%s %d quality" % (part, j), e["quality"], DRIK_LABEL_QUALITY[label])
            c.eq("%s %d start" % (part, j), local(e["start_jd"], IST)[1], a)
            c.eq("%s %d end" % (part, j), local(e["end_jd"], IST)[1], b)
    dh = day(DELHI, "2025-01-14", H)
    for (lord, a, b), h in zip((("Ma", "07:19", "08:11"), ("Su", "08:11", "09:02"), ("Ve", "09:02", "09:54")),
                               dh["horas"]):
        c.eq("H hora " + lord, (h["lord"], local(h["start_jd"], IST)[1], local(h["end_jd"], IST)[1]), (lord, a, b))
    # §15.5 first parts for all weekdays (formula table)
    first_day = ["Udveg", "Amrit", "Rog", "Labh", "Shubh", "Chal", "Kaal"]
    first_night = ["Shubh", "Chal", "Kaal", "Udveg", "Amrit", "Rog", "Labh"]
    for v in range(7):
        ch = x.choghadiya(0.0, 0.5, 1.0, v)
        c.eq("chog first day v%d" % v, x.CHOGHADIYA_NAMES[ch["day"][0]["lord"]], first_day[v])
        c.eq("chog first night v%d" % v, x.CHOGHADIYA_NAMES[ch["night"][0]["lord"]], first_night[v])
        hs = x.horas(0.0, 0.5, 1.0, v)
        c.eq("hora 1 = vara lord v%d" % v, hs[0]["lord"], x.WEEKDAY_LORD[v])
        c.eq("hora 25 = next vara lord v%d" % v, x.CHALDEAN[(x.CHALDEAN.index(hs[23]["lord"]) + 1) % 7],
             x.WEEKDAY_LORD[(v + 1) % 7])
    # contiguity: hora i end == hora i+1 start, first = sr0, 12th end = ss0, last end = sr1
    hs = d["horas"]
    c.eq("hora contiguous", all(hs[i]["end_jd"] == hs[i + 1]["start_jd"] for i in range(23)), True)
    c.close("hora 12 end = sunset", hs[11]["end_jd"], d["sunset_jd"], 1e-9)
    c.close("hora 24 end = next sunrise", hs[23]["end_jd"], d["next_sunrise_jd"], 1e-9)
    c.done()


def test_choghadiya_quality_drik_ch2():
    """§15.5 the day record's choghadiya quality against every DRIK-CH2 page (E6B-X CHOG-DEL-*): each part's lord and
    quality as the page labels it, under the page's sunrise convention (U)."""
    c = _vec.Checker("§15.5 choghadiya quality vs DRIK-CH2")
    with open(os.path.join(_vec.ROOT, "test", "fixtures", "external", "E6b.json"), encoding="utf-8") as f:
        vecs = [v for v in json.load(f)["vectors"] if v["kind"] == "dayPanchanga.choghadiya"]
    c.eq("DRIK-CH2 pages", len(vecs), 6)
    for v in vecs:
        c.eq(v["id"] + " settings", v["input"]["settings"], [{"core.sunrise.definition": U}])
        d = day((v["input"]["place"]["lat"], v["input"]["place"]["lon"]), v["input"]["date"], U)
        c.eq(v["id"] + " vara", d["vara"], v["expected"]["vara"])
        for part in ("day", "night"):
            got = [(e["lord"], e["quality"]) for e in d["choghadiya"][part]]
            want = [(e["lord"], DRIK_LABEL_QUALITY[e["drikLabel"].split("-")[1].strip()]) for e in v["expected"][part]]
            c.eq("%s %s lord/quality" % (v["id"], part), got, want)
    c.done()


# --------------------------------------------------------------------------- §17.10 ayana / ritu


T17_10 = [  # date, sidereal ayana, tropical ayana, lunar ritu, tropical solar ritu
    ("2025-01-14", "Dakshinayana", "Uttarayana", "Hemanta", "Shishira"),
    ("2024-10-31", "Dakshinayana", "Dakshinayana", "Sharad", "Hemanta"),
    ("2025-04-29", "Uttarayana", "Uttarayana", "Vasanta", "Grishma"),
]


def test_17_10_ayana_ritu():
    c = _vec.Checker("§17.10 ayana/ritu")
    for date, sa, ta, lr, tr in T17_10:
        for definition in (U, H):
            d = day(DELHI, date, definition)
            c.eq(date + " sidereal ayana", x.AYANA_NAMES[d["ayana"]], sa)
            c.eq(date + " lunar ritu", x.RITU_NAMES[d["ritu"]], lr)
            dt = day(DELHI, date, definition, ayana="tropical", ritu="solarTropical")
            c.eq(date + " tropical ayana", x.AYANA_NAMES[dt["ayana"]], ta)
            c.eq(date + " tropical ritu", x.RITU_NAMES[dt["ritu"]], tr)
    # §14.2 solar column table (sidereal sign -> ritu)
    exp = ["Vasanta", "Grishma", "Grishma", "Varsha", "Varsha", "Sharad", "Sharad", "Hemanta", "Hemanta",
           "Shishira", "Shishira", "Vasanta"]
    for s in range(12):
        c.eq("solar ritu sign %d" % s, x.RITU_NAMES[x.ritu_solar(30.0 * s + 15)], exp[s])
    for name, r in (("Chaitra", "Vasanta"), ("Jyeshtha", "Grishma"), ("Shravana", "Varsha"), ("Ashwina", "Sharad"),
                    ("Margashirsha", "Hemanta"), ("Phalguna", "Shishira")):
        c.eq("lunar ritu " + name, x.RITU_NAMES[x.ritu_lunar(M[name])], r)
    c.done()


# --------------------------------------------------------------------------- dump entry point / civil date


def test_dump_civil_date_and_keys():
    c = _vec.Checker("panchanga-ext dump: civil date, keys")
    lat, lon = DELHI
    for when, date in (("2025-01-14 23:59:00", "2025-01-14"), ("2025-01-15 00:01:00", "2025-01-15"),
                       ("2025-01-15 06:00:00", "2025-01-15")):  # before sunrise: still the CIVIL date
        case = {"id": "t", "jd_ut": jd_of(when, IST), "lat": lat, "lon": lon, "alt": 0.0, "tz_offset_hours": IST}
        d = x.panchanga_ext(case)
        c.eq(when + " date", d["date"], date)
        c.eq(when + " keys", list(d), x.KEYS)
    d = x.panchanga_ext({"jd_ut": jd_of("2025-01-14 12:00:00", IST), "lat": lat, "lon": lon, "tz_offset_hours": IST})
    close_jd(c, "sunrise", d["sunrise_jd"], jd_of("2025-01-14 07:19:12", IST))
    close_jd(c, "sunset", d["sunset_jd"], jd_of("2025-01-14 17:41:19", IST))
    close_jd(c, "next sunrise", d["next_sunrise_jd"], jd_of("2025-01-15 07:19:06", IST))
    c.eq("vara", d["vara"], 2)
    c.eq("masa keys", sorted(d["masa"]), sorted(["amanta", "amanta_adhika", "kshaya_follows", "purnimanta",
                                                  "purnimanta_adhika", "amanta_start_jd", "amanta_end_jd"]))
    c.eq("year keys", sorted(d["year"]), sorted(["year_start_jd", "shaka", "vikram", "vikram_kartikadi", "kali",
                                                  "samvatsara_south", "samvatsara_north", "samvatsara_kartikadi",
                                                  "jovian_running"]))
    # Makara sankranti 2025 falls in this Hindu day (08:55:42 IST, after the 07:19 H sunrise)
    close_jd(c, "sankranti today", d["solar_month"]["sankranti_today_jd"], jd_of("2025-01-14 03:25:42"))
    c.eq("sun sign at sunrise", d["solar_month"]["sun_sign"], 8)
    # western zone, negative offset: 2025-01-14 20:00 at UTC-5 is 2025-01-15 01:00 UT
    d = x.panchanga_ext({"jd_ut": jd_of("2025-01-15 01:00:00"), "lat": 40.7, "lon": -74.0, "tz_offset_hours": -5.0})
    c.eq("UTC-5 date", d["date"], "2025-01-14")
    c.done()


def test_zz_report_max_deviation():
    print("worst deviation of +-1 s instants: %.3f s" % (MAX_DEV[0] * 86400))
