"""Day panchanga extension (N-version oracle): dump key "panchanga-ext".

Written ONLY from docs/spec/panchanga.md (§7, §10-§16), docs/spec/astro-core.md §4/§6 and the contract section
"Extension: panchanga-ext" of docs/ARCHITECTURE.md. Builds on the oracle's own panchanga.py / sunwin.py
(element functions, §9.1 root finder, canonical sunrise search).

Entry point: panchanga_ext(case) -> dump object (see ARCHITECTURE.md for every key, unit and index convention).

The day is the civil date of case.jd_ut in the case's zone (tz_offset_hours), and every day-level value is taken
at sr0 = sunriseOnCivilDate(date) (panchanga.md §7, §12.4, §13.1, §14.2). All settings are the spec DEFAULTS:
sunrise hinduGeometric, masa both, year.startsAtAdhikaChaitra true, samvatsara.north jovianAtMeshaSankranti,
ritu lunar, ayana sidereal, hora unequal, abhijit.wednesday none, choghadiya enabled.
"""

import math

import swisseph as swe

import panchanga as p

# ---------------------------------------------------------------------------------------------------- constants

# panchanga.md §15.4 CHALDEAN order (SS 12.31), as dump planet codes
CHALDEAN = ["Sa", "Ju", "Ma", "Su", "Ve", "Me", "Mo"]
# panchanga.md §15.5 / §7: index = vara (0 = Sunday)
WEEKDAY_LORD = ["Su", "Mo", "Ma", "Me", "Ju", "Ve", "Sa"]

# panchanga.md §15.1: vara -> (Rahu kalam part, Yamaganda part, Gulika kalam part), parts 1-based of D/8
KALAM_PARTS = {
    0: (8, 5, 7),  # Sunday
    1: (2, 4, 6),  # Monday
    2: (7, 3, 5),  # Tuesday
    3: (5, 2, 4),  # Wednesday
    4: (6, 1, 3),  # Thursday
    5: (4, 7, 2),  # Friday
    6: (3, 6, 1),  # Saturday
}

MASA_NAMES = ["Chaitra", "Vaishakha", "Jyeshtha", "Ashadha", "Shravana", "Bhadrapada", "Ashwina", "Kartika",
              "Margashirsha", "Pausha", "Magha", "Phalguna"]  # §12.1
SAMVATSARA_NAMES = [
    "Prabhava", "Vibhava", "Shukla", "Pramoda", "Prajapati", "Angirasa", "Shrimukha", "Bhava", "Yuva", "Dhatri",
    "Ishvara", "Bahudhanya", "Pramathi", "Vikrama", "Vrisha", "Chitrabhanu", "Svabhanu", "Tarana", "Parthiva",
    "Vyaya", "Sarvajit", "Sarvadhari", "Virodhi", "Vikriti", "Khara", "Nandana", "Vijaya", "Jaya", "Manmatha",
    "Durmukhi", "Hevilambi", "Vilambi", "Vikari", "Sharvari", "Plava", "Shubhakrit", "Shobhakrit", "Krodhi",
    "Vishvavasu", "Parabhava", "Plavanga", "Kilaka", "Saumya", "Sadharana", "Virodhikrit", "Paridhavi", "Pramadicha",
    "Ananda", "Rakshasa", "Nala", "Pingala", "Kalayukta", "Siddharthi", "Raudra", "Durmati", "Dundubhi",
    "Rudhirodgari", "Raktakshi", "Krodhana", "Akshaya"]  # §13.2
RITU_NAMES = ["Vasanta", "Grishma", "Varsha", "Sharad", "Hemanta", "Shishira"]  # §14.2
AYANA_NAMES = ["Uttarayana", "Dakshinayana"]  # §14.1
PAKSHA_NAMES = ["Shukla", "Krishna"]  # §3 / §11
CHOGHADIYA_NAMES = {"Su": "Udveg", "Mo": "Amrit", "Ma": "Rog", "Me": "Labh", "Ju": "Shubh", "Ve": "Chal",
                    "Sa": "Kaal"}  # §15.5

# panchanga.md §13.4 Jovian (Barhaspatya) model
KALI_EPOCH_UT = 588465.5 - 75.7683 / 360
CIVIL_DAYS_MY = 1577917828
JUP_REVS_MY = 364212

# Epsilon used by §12.3 to step into the next amanta month
NEXT_MONTH_EPS = 1e-6


# ---------------------------------------------------------------------------------------------------- civil date

def civil_date(jd_ut, tz_offset_hours):
    """ARCHITECTURE panchanga-ext: JDN = floor(jd_ut + tz_offset_hours/24 + 0.5) -> proleptic Gregorian (Y, M, D)."""
    jdn = int(math.floor(jd_ut + tz_offset_hours / 24.0 + 0.5))
    y, m, d, _h = swe.revjul(float(jdn), swe.GREG_CAL)
    return int(y), int(m), int(d)


# ---------------------------------------------------------------------------------------------------- masa (§12)

def amanta_month(t):
    """panchanga.md §12.2 amantaMonth(t)."""
    nm1 = p.transition_before(p.f_elong, 0.0, t)
    nm2 = p.transition_after(p.f_elong, 0.0, t)
    r1 = int(math.floor(p.f_sun(nm1) / 30))
    r2 = int(math.floor(p.f_sun(nm2) / 30))
    r1 = min(r1, 11)
    r2 = min(r2, 11)
    sankrantis = (r2 - r1) % 12
    return {"name": (r1 + 1) % 12, "adhika": sankrantis == 0, "kshayaFollows": sankrantis == 2,
            "start": nm1, "end": nm2}


def purnimanta_month(t, A=None):
    """panchanga.md §12.3 purnimantaMonth(t)."""
    if A is None:
        A = amanta_month(t)
    if A["adhika"]:
        return {"name": A["name"], "adhika": True}
    if p.f_elong(t) < 180:
        return {"name": A["name"], "adhika": False}
    N = amanta_month(A["end"] + NEXT_MONTH_EPS)
    return {"name": N["name"], "adhika": False}


# ---------------------------------------------------------------------------------------------------- years (§13)

def year_start(G):
    """panchanga.md §13.1: start (nm1) of the first amanta month named Chaitra (adhika included, DEFAULT
    startsAtAdhikaChaitra = true) in Gregorian year G. Search starts with the amanta month containing
    julday(G, 2, 15, 0h UT) (ARCHITECTURE panchanga-ext)."""
    A = amanta_month(swe.julday(G, 2, 15, 0.0, swe.GREG_CAL))
    for _ in range(4):
        if A["name"] == 0:
            return A["start"]
        A = amanta_month(A["end"] + NEXT_MONTH_EPS)
    raise RuntimeError("no Chaitra month found in Gregorian year %d (kshaya Chaitra?)" % G)


def jovian_signs(t):
    """panchanga.md §13.4 jovianSigns(t), evaluated left to right."""
    return (t - KALI_EPOCH_UT) * JUP_REVS_MY * 12 / CIVIL_DAYS_MY


def jovian_idx(t):
    return (int(math.floor(jovian_signs(t))) + 26) % 60


def jovian_year_change(n):
    return KALI_EPOCH_UT + n * CIVIL_DAYS_MY / (12 * JUP_REVS_MY)


def mesha_sankranti(G):
    """Instant lambda_S = 0 in (spring of) Gregorian year G: transitionAfter(lambda_S, 0, julday(G, 3, 1, 0h UT))."""
    return p.transition_after(p.f_sun, 0.0, swe.julday(G, 3, 1, 0.0, swe.GREG_CAL))


def years(sr0, G, amanta):
    """panchanga.md §13.1, §13.3, §13.4 at sr0. G = Gregorian year of the panchanga civil date."""
    ys = year_start(G)
    shaka = G - 78 if sr0 >= ys else G - 79
    vs = shaka + 135
    # §13.1 Kartikadi: +135 from amanta Kartika to the next year start, else +134 (month name >= Kartika within the
    # Chaitradi year; an adhika Kartika counts as Kartika).
    vs_k = shaka + 135 if amanta["name"] >= 7 else shaka + 134
    north = jovian_idx(mesha_sankranti(shaka + 78))
    return {
        "year_start_jd": ys,
        "shaka": shaka,
        "vikram": vs,
        "vikram_kartikadi": vs_k,
        "kali": shaka + 3179,
        "samvatsara_south": (shaka + 11) % 60,
        "samvatsara_north": north,
        "samvatsara_kartikadi": (vs_k + 8) % 60,
        "jovian_running": jovian_idx(sr0),
    }


# ---------------------------------------------------------------------------------------------------- ayana / ritu

def tropical_sun(t):
    p._init_ephemeris()
    xx, ret = swe.calc_ut(t, swe.SUN, swe.FLG_SWIEPH | swe.FLG_SPEED)
    if ret < 0 or (ret & swe.FLG_SWIEPH) == 0:
        raise p.EphemerisError("Swiss Ephemeris file not used")
    return p.norm(xx[0])


def ayana_of(lam_s):
    """panchanga.md §14.1: 0 = Uttarayana (lambda in [270,360) u [0,90)), 1 = Dakshinayana ([90,270))."""
    return 1 if 90.0 <= lam_s < 270.0 else 0


def ayana(t, system="sidereal"):
    return ayana_of(p.f_sun(t) if system == "sidereal" else tropical_sun(t))


def ritu_lunar(amanta_name):
    """panchanga.md §14.2 lunar (DEFAULT): adhika takes its name's ritu."""
    return amanta_name // 2


def ritu_solar(lam_s):
    """panchanga.md §14.2 solar column: Shishira = Makara + Kumbha, Vasanta = Meena + Mesha, ..."""
    sign = min(int(math.floor(lam_s / 30)), 11)
    return ((sign + 1) % 12) // 2


# ---------------------------------------------------------------------------------------------------- periods (§15)

def _iv(a, b):
    return {"start_jd": a, "end_jd": b}


def kalams(sr0, ss0, vara):
    D = ss0 - sr0
    out = {}
    for key, part in zip(("rahu_kalam", "yamaganda", "gulika_kalam"), KALAM_PARTS[vara]):
        out[key] = _iv(sr0 + (part - 1) * D / 8, sr0 + part * D / 8)
    return out


def abhijit(sr0, ss0, vara, wednesday="none"):
    if vara == 3 and wednesday == "none":
        return None
    D = ss0 - sr0
    return _iv(sr0 + 7 * D / 15, sr0 + 8 * D / 15)


def horas(sr0, ss0, sr1, vara, system="unequal"):
    D = ss0 - sr0
    N = sr1 - ss0
    k0 = CHALDEAN.index(WEEKDAY_LORD[vara])
    out = []
    for i in range(24):
        lord = CHALDEAN[(k0 + i) % 7]
        if system == "equal60":
            a, b = sr0 + i / 24.0, sr0 + (i + 1) / 24.0
        elif i < 12:
            a, b = sr0 + i * D / 12, sr0 + (i + 1) * D / 12
        else:
            a, b = ss0 + (i - 12) * N / 12, ss0 + (i - 11) * N / 12
        out.append({"lord": lord, "start_jd": a, "end_jd": b})
    return out


def choghadiya(sr0, ss0, sr1, vara):
    D = ss0 - sr0
    N = sr1 - ss0
    day = [{"lord": WEEKDAY_LORD[(vara + 5 * j) % 7], "start_jd": sr0 + j * D / 8, "end_jd": sr0 + (j + 1) * D / 8}
           for j in range(8)]
    night = [{"lord": WEEKDAY_LORD[(vara + 4 + 4 * j) % 7], "start_jd": ss0 + j * N / 8,
              "end_jd": ss0 + (j + 1) * N / 8} for j in range(8)]
    return {"day": day, "night": night}


# ---------------------------------------------------------------------------------------------------- solar month

def solar_month(sr0, sr1):
    """panchanga.md §10: sidereal Sun sign at sr0, the sankranti that began it, the next one, and the sankranti
    inside [sr0, sr1) if any."""
    lam = p.f_sun(sr0)
    r = min(int(math.floor(lam / 30)), 11)
    start = p.transition_before(p.f_sun, 30.0 * r, sr0)
    end = p.transition_after(p.f_sun, 30.0 * (r + 1), sr0)
    return {"sun_sign": r, "sankranti_jd": start, "next_sankranti_jd": end,
            "sankranti_today_jd": end if end < sr1 else None}


# ---------------------------------------------------------------------------------------------------- day record

KEYS = ["date", "polar", "sunrise_jd", "sunset_jd", "next_sunrise_jd", "vara", "paksha", "masa", "year", "ayana",
        "ritu", "solar_month", "rahu_kalam", "yamaganda", "gulika_kalam", "abhijit", "horas", "choghadiya"]


def day_panchanga_ext(year, month, day, lat, lon, definition=p.DEFAULT_SUNRISE, settings=None, shift=0):
    s = {"wednesday": "none", "hora": "unequal", "ayana": "sidereal", "ritu": "lunar"}
    if settings:
        s.update(settings)
    out = {k: None for k in KEYS}
    out["date"] = "%04d-%02d-%02d" % (year, month, day)
    sr0 = p.sunrise_on_civil_date(year, month, day, lat, lon, definition, shift)
    ss0, sr1 = p.day_bounds(sr0, lat, lon, definition)
    out["sunrise_jd"], out["sunset_jd"], out["next_sunrise_jd"] = sr0, ss0, sr1
    if sr0 is None or ss0 is None or sr1 is None or not (sr0 < ss0 < sr1):
        out["polar"] = True
        return out
    out["polar"] = False
    vara = p.weekday(sr0, lon, shift)
    out["vara"] = vara
    out["paksha"] = 0 if p.f_elong(sr0) < 180 else 1
    A = amanta_month(sr0)
    P = purnimanta_month(sr0, A)
    out["masa"] = {"amanta": A["name"], "amanta_adhika": A["adhika"], "kshaya_follows": A["kshayaFollows"],
                   "purnimanta": P["name"], "purnimanta_adhika": P["adhika"],
                   "amanta_start_jd": A["start"], "amanta_end_jd": A["end"]}
    out["year"] = years(sr0, year, A)
    out["ayana"] = ayana(sr0, s["ayana"])
    if s["ritu"] == "lunar":
        out["ritu"] = ritu_lunar(A["name"])
    else:
        out["ritu"] = ritu_solar(p.f_sun(sr0) if s["ritu"] == "solarSidereal" else tropical_sun(sr0))
    out["solar_month"] = solar_month(sr0, sr1)
    out.update(kalams(sr0, ss0, vara))
    out["abhijit"] = abhijit(sr0, ss0, vara, s["wednesday"])
    out["horas"] = horas(sr0, ss0, sr1, vara, s["hora"])
    out["choghadiya"] = choghadiya(sr0, ss0, sr1, vara)
    return out


def panchanga_ext(case, definition=p.DEFAULT_SUNRISE):
    """ARCHITECTURE dump entry point (key "panchanga-ext")."""
    y, m, d = civil_date(case["jd_ut"], case["tz_offset_hours"])
    shift = p.date_line_shift(case["tz_offset_hours"], case["lon"])  # astro-core §6.2 Review log 10
    return day_panchanga_ext(y, m, d, case["lat"], case["lon"], definition, shift=shift)


if __name__ == "__main__":
    import json
    import sys

    print(json.dumps({"panchanga-ext": panchanga_ext(json.load(sys.stdin))}, indent=1))
