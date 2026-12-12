"""Day panchanga extension (N-version oracle): dump key "panchanga-ext".

Written ONLY from docs/spec/panchanga.md (§7, §10-§16), docs/spec/astro-core.md §4/§6 and the contract section
"Extension: panchanga-ext" of docs/ARCHITECTURE.md. Builds on the oracle's own panchanga.py / sunwin.py
(element functions, §9.1 root finder, canonical sunrise search).

Entry point: panchanga_ext(case) -> dump object (see ARCHITECTURE.md for every key, unit and index convention).

The day is the civil date of case.jd_ut in the case's zone (tz_offset_hours), and every day-level value is taken
at sr0 = sunriseOnCivilDate(date) (panchanga.md §7, §12.4, §13.1, §14.2). All settings are the spec DEFAULTS:
sunrise hinduGeometric, masa both, year.startsAtAdhikaChaitra true, samvatsara.north jovianAtMeshaSankranti,
ritu lunar, ayana sidereal, hora unequal, abhijit.wednesday none, choghadiya enabled, except the dump_settings.calc
leaves listed in VARIANTS.

Calendar ayanamsa (plan E6a; panchanga.md §2.5, §8, §8.1-§8.3, §14.3; written from the spec text and
test/fixtures/external/E6a.json only): every ayanamsa-dependent value of the day record (masa, year, ayana, ritu,
the solar month and the element lists) is evaluated under calSettings (p.cal_settings), and so is every calendar
function a birth record calls. `birth_panchanga` is the §8 record with its §8.1 echoes and notes, the §8.2 topocentric
dual and the §8.3 dasha paksha; `day_record` is the E6a subset of the §16.1 day record (echoes, element lists, note)
on an ordinary day, and on a day that is not ordinary the §16.1 record from the oracle's own §15 twin
(panchanga_periods.py) with the values at sunrise (panchanga.md §7, §16.1 "Assembly", §16.2; Wave 2A engine pass,
2026-12-09). The "panchanga-ext" dump keeps its `polar` form (every day-level value null on such a day).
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
# §15.5: lord -> (choghadiya name, quality). The oracle's one choghadiya table (panchanga_periods.py uses it too);
# the quality column is DRIK-CH2's labels: Best, Good, Gain favourable; Neutral; Evil, Loss, Bad unfavourable.
CHOGHADIYA = {
    "Su": ("Udveg", "unfavourable"),
    "Mo": ("Amrit", "favourable"),
    "Ma": ("Rog", "unfavourable"),
    "Me": ("Labh", "favourable"),
    "Ju": ("Shubh", "favourable"),
    "Ve": ("Chal", "neutral"),
    "Sa": ("Kaal", "unfavourable"),
}
CHOGHADIYA_NAMES = {lord: nq[0] for lord, nq in CHOGHADIYA.items()}  # §15.5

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


# panchanga.md Review log R2: the bracket of MeshaSankranti(G) around MeshaSankranti(G + 1), in days
MS_BRACKET = (379.0, 351.0)


def north_samvatsara(G):
    """panchanga.md §13.4 jovianIdx(MeshaSankranti(G)), with Review log R2 when March 1 of G precedes the usable
    ephemeris (astro-core §1.3): MeshaSankranti(G) is then not computed. It lies in [MS(G+1) - 379 d, MS(G+1) - 351 d],
    clipped at March 1 of G; if the bracket reaches before March 1, MS(G+1) itself is also possible. The name is
    returned only if jovianIdx is the same at every possible instant (jovianIdx is monotone in floor(jovianSigns)),
    else DATE_OUT_OF_RANGE."""
    march1 = swe.julday(G, 3, 1, 0.0, swe.GREG_CAL)
    if march1 >= p.JD_MIN_USABLE:
        return jovian_idx(mesha_sankranti(G))
    nxt = mesha_sankranti(G + 1)
    lo, hi = nxt - MS_BRACKET[0], nxt - MS_BRACKET[1]
    signs = set()
    if hi >= march1:
        signs.update(range(int(math.floor(jovian_signs(max(lo, march1)))), int(math.floor(jovian_signs(hi))) + 1))
    if lo < march1:
        signs.add(int(math.floor(jovian_signs(nxt))))
    names = {(n + 26) % 60 for n in signs}
    if len(names) != 1:
        raise p.EphemerisError("DATE_OUT_OF_RANGE: north saṃvatsara of %d is ambiguous (Review log R2)" % G)
    return names.pop()


def years(sr0, G, amanta):
    """panchanga.md §13.1, §13.3, §13.4 at sr0. G = Gregorian year of the panchanga civil date."""
    ys = year_start(G)
    shaka = G - 78 if sr0 >= ys else G - 79
    vs = shaka + 135
    # §13.1 Kartikadi: +135 from amanta Kartika to the next year start, else +134 (month name >= Kartika within the
    # Chaitradi year; an adhika Kartika counts as Kartika).
    vs_k = shaka + 135 if amanta["name"] >= 7 else shaka + 134
    north = north_samvatsara(shaka + 78)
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


def _chog(lord, a, b):
    """§15.5 one choghadiya span: its lord, the quality of that lord (CHOGHADIYA), and [a, b)."""
    return {"lord": lord, "quality": CHOGHADIYA[lord][1], "start_jd": a, "end_jd": b}


def choghadiya(sr0, ss0, sr1, vara):
    D = ss0 - sr0
    N = sr1 - ss0
    day = [_chog(WEEKDAY_LORD[(vara + 5 * j) % 7], sr0 + j * D / 8, sr0 + (j + 1) * D / 8) for j in range(8)]
    night = [_chog(WEEKDAY_LORD[(vara + 4 + 4 * j) % 7], ss0 + j * N / 8, ss0 + (j + 1) * N / 8) for j in range(8)]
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


def day_panchanga_ext(year, month, day, lat, lon, definition=p.DEFAULT_SUNRISE, settings=None, shift=0, calc=None):
    """The "panchanga-ext" record of a civil day. calc = flat settings patch ({dotted path: value}, p.settings); every
    ayanamsa-dependent value is evaluated under calSettings(calc) (panchanga.md §2.5.3). `settings` (short keys
    wednesday / hora / ayana / ritu) overrides the matching calc values (kept for the earlier callers)."""
    cs = p.settings(calc)
    s = {"wednesday": "none", "hora": "unequal", "ayana": cs["panchanga.ayana.system"],
         "ritu": cs["panchanga.ritu.system"]}
    if settings:
        s.update(settings)
    with p.basis(p.cal_settings(cs)):
        return _day_panchanga_ext(year, month, day, lat, lon, definition, s, shift)


def _day_panchanga_ext(year, month, day, lat, lon, definition, s, shift):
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
    out["ritu"] = ritu_of(sr0, A, s["ritu"])
    out["solar_month"] = solar_month(sr0, sr1)
    out.update(kalams(sr0, ss0, vara))
    out["abhijit"] = abhijit(sr0, ss0, vara, s["wednesday"])
    out["horas"] = horas(sr0, ss0, sr1, vara, s["hora"])
    out["choghadiya"] = choghadiya(sr0, ss0, sr1, vara)
    return out


def ritu_of(t, amanta, system):
    """panchanga.md §14.2 / §14.3 under the current basis: lunar from the amanta month, solarSidereal from the
    sidereal Sun, solarTropical from the tropical Sun."""
    if system == "lunar":
        return ritu_lunar(amanta["name"])
    return ritu_solar(p.f_sun(t) if system == "solarSidereal" else tropical_sun(t))


# panchanga-ext implements the basis leaves of panchanga.py plus the ayana / ritu systems (§14.3)
EXT_PATHS = p.BASIS_PATHS + p.SYSTEM_PATHS
VARIANTS = {"panchanga-ext": list(EXT_PATHS)}


def panchanga_ext(case, definition=p.DEFAULT_SUNRISE):
    """ARCHITECTURE dump entry point (key "panchanga-ext"); honours the VARIANTS leaves of dump_settings.calc."""
    y, m, d = civil_date(case["jd_ut"], case["tz_offset_hours"])
    shift = p.date_line_shift(case["tz_offset_hours"], case["lon"])  # astro-core §6.2 Review log 10
    return day_panchanga_ext(y, m, d, case["lat"], case["lon"], definition, shift=shift, calc=p.dump_calc(EXT_PATHS))


# ---------------------------------------------------------------------------------------------------- E6a records

# panchanga.md §4: Vimshottari lord of nakshatra idx = LORDS[idx mod 9] (Ashwini -> Ketu; BPHS 46.12)
NAKSHATRA_LORDS = ["Ke", "Ve", "Su", "Mo", "Ma", "Ra", "Ju", "Sa", "Me"]
AYANA_KEYS = ["uttarayana", "dakshinayana"]  # §14.1, index as AYANA_NAMES
BASIS = {"nakshatra": "chart", "yoga": "calendar", "moonSign": "chart", "sunSign": "chart"}  # §2.5.4 (constant)

# §2.5.5 message items, in order (item 4 is the §2.5.6 text). Item 1 has a birth wording (two sentences: the second
# names the Yogī and Avayogī, §2.5.2) and a day wording.
# {cal} / {chart} are the §2.5.5 table's display names of calA / chartA.
NOTE_SENTENCES = {
    1: "The calendar elements (lunar month, year, saṃvatsara, saṃkrāntis, sidereal ayana and ṛtu, and the yoga) use "
       "{cal}; the nakṣatra, pāda and the Sun and Moon signs use the chart's {chart}. The Yogī and Avayogī also use "
       "the chart's {chart}, so they can differ from those of the yoga shown.",
    "1day": "This day's nakṣatra, yoga, Sun and Moon signs, saṃkrānti, lunar month, year, saṃvatsara, sidereal ayana "
            "and ṛtu use {cal}, not the chart's {chart}.",
    2: "The calendar follows the chart ayanāṃśa {chart} (setting \"Same as the chart\").",
    3: "The Rāṣṭrīya Pañcāṅga and Drik Panchang use Lahiri, so the lunar month, year and saṃvatsara can differ from "
       "theirs.",
    4: "Here the Sūrya Siddhānta ayanāṃśa is an approximation: modern positions with the Sūrya Siddhānta zero point "
       "(499 CE), not the Sūrya Siddhānta's own calendar.",
}

# §2.5.5 table: the Settings display name of every ayanamsa mode (the chart-ayanamsa list labels, astro-core §2.4.2)
AYANAMSA_DISPLAY_NAMES = {
    "LAHIRI": "Lahiri", "LAHIRI_ICRC": "Lahiri (ICRC)", "LAHIRI_1940": "Lahiri (1940)",
    "LAHIRI_VP285": "Lahiri (VP285)", "TRUE_CITRA": "True Citrā", "KRISHNAMURTI": "Krishnamurti",
    "KRISHNAMURTI_VP291": "Krishnamurti (VP291)", "RAMAN": "Raman", "YUKTESHWAR": "Yukteshwar",
    "TRUE_PUSHYA": "True Puṣya", "TRUE_REVATI": "True Revatī", "SURYASIDDHANTA": "Sūrya Siddhānta",
    "SS_CITRA": "Sūrya Siddhānta (Citrā)", "FAGAN_BRADLEY": "Fagan-Bradley (Western sidereal)",
    "USHA_SHASHI": "Usha-Shashi", "USER": "User-defined",
}


def calendar_note(s, record="birth"):
    """panchanga.md §2.5.5 PANCHANGA_CALENDAR_AYANAMSA (severity info) for flat settings s, or None. `record` is
    'birth' or 'day' (the two wordings of sentence 1)."""
    cal, chart, setting = p.cal_a(s), p.chart_a(s), s["panchanga.calendarAyanamsa"]
    if not (cal != chart or cal != "LAHIRI"):
        return None
    sentences = []
    if cal != chart:
        sentences.append(1)
    if setting == "chart" and cal != "LAHIRI":
        sentences.append(2)
    if cal != "LAHIRI":
        sentences.append(3)
    if cal == "SURYASIDDHANTA":
        sentences.append(4)
    names = {"cal": AYANAMSA_DISPLAY_NAMES[cal], "chart": AYANAMSA_DISPLAY_NAMES[chart]}
    text = [NOTE_SENTENCES["1day" if (i == 1 and record == "day") else i].format(**names) for i in sentences]
    return {"code": "PANCHANGA_CALENDAR_AYANAMSA", "severity": "info", "source": "panchanga §2.5",
            "data": {"calendar": cal, "chart": chart, "setting": setting}, "sentences": sentences,
            "message": " ".join(text)}


def _span(f, S, idx, t):
    """[start, end) of element idx running at t (panchanga.md §8, §9.1), under the current basis."""
    return p.transition_before(f, idx * S, t), p.transition_after(f, (idx + 1) * S, t)


def masa_near_boundary(A, seconds=60.0):
    """panchanga.md §12.2: True iff a saṃkrānti lies within `seconds` of either new moon of amanta month A (current
    basis)."""
    for nm in (A["start"], A["end"]):
        r = p.sign_index(p.f_sun(nm))
        before = p.transition_before(p.f_sun, 30.0 * r, nm)
        after = p.transition_after(p.f_sun, 30.0 * (r + 1), nm)
        if min(nm - before, after - nm) * 86400 < seconds:
            return True
    return False


def _years_record(y):
    return {"shaka": y["shaka"], "vsChaitradi": y["vikram"], "vsKartikadi": y["vikram_kartikadi"], "kali": y["kali"],
            "samvatsaraSouth": y["samvatsara_south"], "samvatsaraNorth": y["samvatsara_north"],
            "samvatsaraKartikadi": y["samvatsara_kartikadi"], "jovianRunning": y["jovian_running"],
            "yearStart": y["year_start_jd"]}


# panchanga.md §7 (engine cohesion pass, 2026-12-09): the birth chart's SUNRISE_POLAR, in the form of the chart's other
# polar notes (jaimini-misc §8.7, §9.4, strength §B3.0): what is not computed, then the cause. <L> uses the names of the
# §15.0.2 table (Wave 2A engine pass, 2026-12-09: "the kṣaya/vṛddhi tags", "Choghaḍiyā").
BIRTH_POLAR_WARNING = {
    "code": "SUNRISE_POLAR", "severity": "warning",
    "message": "The vāra, the values at sunrise, the kṣaya/vṛddhi tags, the kālas, horās, Choghaḍiyā and Abhijit are "
               "not computed: this Vedic day has no sunrise at this place.",
    "source": "panchanga §7; astro-core §6.2", "data": {"missing": "sunrise"}}


def birth_panchanga(jd_ut, lat, lon, tz_offset_hours, calc=None, elevation_m=0.0, definition=p.DEFAULT_SUNRISE):
    """panchanga.md §8 (with §2.5.3 bases), §8.1 echoes and notes, §8.2 topocentric dual, §8.3 pakshaForDashas.

    calc: flat settings patch (p.settings). Indices are 0-based; instants are JD UT."""
    s = p.settings(calc)
    shift = p.date_line_shift(tz_offset_hours, lon)
    sr0 = p.sunrise_before(jd_ut, lat, lon, definition)
    ss0, sr1 = p.day_bounds(sr0, lat, lon, definition)
    out = {"calendarAyanamsa": p.cal_a(s), "basis": dict(BASIS),
           "ayanaSystem": s["panchanga.ayana.system"], "rituSystem": s["panchanga.ritu.system"],
           "sun": {"sunrise": sr0, "sunset": ss0, "nextSunrise": sr1},
           "vara": None if sr0 is None else p.weekday(sr0, lon, shift),
           # astro-core §6.2: undefined (null) without the day's sunrise and sunset (polar)
           "dayNight": None if (sr0 is None or ss0 is None) else ("day" if sr0 <= jd_ut < ss0 else "night")}

    with p.basis(p.chart_geo(s)):  # chart basis (geocentric): tithi, karana, nakshatra, pada, Moon and Sun signs
        ls, lm = p.sun_moon(jd_ut)
        E = p.elong(ls, lm)
        ti, ki, ni = p.tithi_index(E), p.karana_index(E), p.nakshatra_index(lm)
        t0, t1 = _span(p.f_elong, 12.0, ti, jd_ut)
        k0, k1 = _span(p.f_elong, 6.0, ki, jd_ut)
        n0, n1 = _span(p.f_moon, 40 / 3, ni, jd_ut)
    out["tithi"] = {"index": ti, "start": t0, "end": t1, "paksha": "shukla" if ti < 15 else "krishna",
                    "numberInPaksha": ti % 15 + 1, "elapsedFraction": (E - ti * 12.0) / 12.0}
    out["karana"] = {"index": ki, "start": k0, "end": k1, "elapsedFraction": (E - ki * 6.0) / 6.0}
    out["nakshatra"] = {"index": ni, "start": n0, "end": n1, "pada": p.pada_in_nak(lm), "lord": NAKSHATRA_LORDS[ni % 9],
                        "elapsedFraction": (lm - ni * 40 / 3) / (40 / 3)}
    out["moonSign"] = p.sign_index(lm)
    out["sunSign"] = p.sign_index(ls)
    out["paksha"] = p.paksha_of(E)

    with p.basis(p.cal_settings(s)):  # calendar basis: yoga, masa, year, ayana, ritu
        cs_, cm_ = p.sun_moon(jd_ut)
        Y = p.yoga_angle(cs_, cm_)
        yi = p.yoga_index(Y)
        y0, y1 = _span(p.f_yoga, 40 / 3, yi, jd_ut)
        A = amanta_month(jd_ut)
        P = purnimanta_month(jd_ut, A)
        yrs = years(jd_ut, civil_date(jd_ut, tz_offset_hours)[0], A)
        ay = ayana(jd_ut, s["panchanga.ayana.system"])
        ri = ritu_of(jd_ut, A, s["panchanga.ritu.system"])
        near = masa_near_boundary(A)
    out["yoga"] = {"index": yi, "start": y0, "end": y1, "elapsedFraction": (Y - yi * 40 / 3) / (40 / 3)}
    out["masa"] = {"amanta": {"name": A["name"], "adhika": A["adhika"], "kshayaFollows": A["kshayaFollows"],
                              "start": A["start"], "end": A["end"]},
                   "purnimanta": {"name": P["name"], "adhika": P["adhika"]}}
    out["year"] = _years_record(yrs)
    out["ayana"] = AYANA_KEYS[ay]
    out["ritu"] = RITU_NAMES[ri]

    topo = p.topocentric_dual(jd_ut, lat, lon, elevation_m, s)  # §8.2
    out["topocentric"] = topo
    out["pakshaForDashas"] = topo["paksha"] if topo is not None else out["paksha"]  # §8.3

    geo = {"nakshatra": ni, "pada": out["nakshatra"]["pada"], "moonSign": out["moonSign"], "tithi": ti,
           "karana": ki, "yoga": yi, "paksha": out["paksha"]}
    warnings = []  # §2.5.5 / §8.2 order
    if sr0 is None:  # §7: the birth lies in no Vedic day (only the sunrise is missing, astro-core §6.4.3)
        warnings.append(dict(BIRTH_POLAR_WARNING, data=dict(BIRTH_POLAR_WARNING["data"])))
    if near:
        warnings.append({"code": "MASA_NEAR_BOUNDARY"})
    note = calendar_note(s)
    if note is not None:
        warnings.append(note)
    tw = p.topocentric_warning(geo, topo, s["panchanga.karana.fixedOrder"])
    if tw is not None:
        warnings.append(tw)
    out["warnings"] = warnings
    return out


def day_record(year, month, day, lat, lon, calc=None, definition=p.DEFAULT_SUNRISE, shift=0, clock=None):
    """E6a subset of the panchanga.md §16.1 DayPanchanga: the §2.5.4 / §14.3 echoes, the calendar-basis element lists
    and signs at sunrise (§2.5.3), masa / paksha / year / ayana / ritu, the solar month, and the §2.5.5 note as the
    last warning. `ext` is the panchanga-ext record of the same day.

    A day that is not ordinary (sr0, ss0 or sr1 NONE, or not in that order) is the §16.1 record assembled from the §15
    divisions (§7, §16.1 "Assembly", §16.2; Wave 2A engine pass, 2026-12-09): the oracle's §16.1 twin
    (panchanga_periods.day_record on `clock`, default local mean time, §15.0.5), with the values at sunrise of §9.3,
    §12, §13 and §14 when sr0 exists, its one SUNRISE_POLAR (§15.0.2), then the §2.5.5 note."""
    s = p.settings(calc)
    ext = day_panchanga_ext(year, month, day, lat, lon, definition, shift=shift, calc=calc)
    rec = {"calendarAyanamsa": p.cal_a(s), "ayanamsaMode": p.chart_a(s),
           "ayanaSystem": s["panchanga.ayana.system"], "rituSystem": s["panchanga.ritu.system"], "ext": ext}
    warnings = []
    if ext["polar"]:
        import panchanga_periods as pp  # imported here: panchanga_periods imports this module
        full = pp.day_record(year, month, day, lat, lon, k=shift,
                             s=pp.settings(dict(calc or {}, **{"core.sunrise.definition": definition})), clock=clock)
        rec.update(full)
        sr0 = full["sun"]["sunrise"]
        if sr0 is not None:
            rec.update(_values_at_sunrise(sr0, year, s, full["tithi"][0]["paksha"]))
        warnings.extend(w for w in full["warnings"] if w["code"] == "SUNRISE_POLAR")
    else:
        sr0, sr1 = ext["sunrise_jd"], ext["next_sunrise_jd"]
        with p.basis(p.cal_settings(s)):
            for el in ("tithi", "nakshatra", "yoga", "karana", "moonRashi"):
                rec[el] = p.day_elements(el, sr0, sr1)
            ls, lm = p.sun_moon(sr0)
        rec["udayaTithi"], rec["udayaNakshatra"], rec["udayaYoga"] = (
            rec["tithi"][0]["idx"], rec["nakshatra"][0]["idx"], rec["yoga"][0]["idx"])
        rec["moonSignAtSunrise"] = p.sign_index(lm)
        rec["sunSignAtSunrise"] = p.sign_index(ls)
        sm = ext["solar_month"]
        rec["sunRashi"] = {"index": sm["sun_sign"], "sankrantiToday": sm["sankranti_today_jd"]}
        mz = ext["masa"]
        rec["masa"] = {"amanta": {"name": mz["amanta"], "adhika": mz["amanta_adhika"],
                                  "kshayaFollows": mz["kshaya_follows"]},
                       "purnimanta": {"name": mz["purnimanta"], "adhika": mz["purnimanta_adhika"]}}
        rec["paksha"] = "shukla" if ext["paksha"] == 0 else "krishna"
        rec["year"] = _years_record(ext["year"])
        rec["ayana"] = AYANA_KEYS[ext["ayana"]]
        rec["ritu"] = RITU_NAMES[ext["ritu"]]
    note = calendar_note(s, "day")
    if note is not None:
        warnings.append(note)  # §2.5.5: the last entry of the day's warnings
    rec["warnings"] = warnings
    return rec


def _values_at_sunrise(sr0, year, s, paksha):
    """panchanga.md §9.3 (signs), §12.4, §13.1, §14.2: the values at sunrise sr0 on the calendar basis (§2.5.3), in the
    E6a record's form; `paksha` is that of the udaya tithi."""
    with p.basis(p.cal_settings(s)):
        ls, lm = p.sun_moon(sr0)
        A = amanta_month(sr0)
        P = purnimanta_month(sr0, A)
        yrs = years(sr0, year, A)
        ay = ayana(sr0, s["panchanga.ayana.system"])
        ri = ritu_of(sr0, A, s["panchanga.ritu.system"])
    return {"moonSignAtSunrise": p.sign_index(lm), "sunSignAtSunrise": p.sign_index(ls),
            "masa": {"amanta": {"name": A["name"], "adhika": A["adhika"], "kshayaFollows": A["kshayaFollows"]},
                     "purnimanta": {"name": P["name"], "adhika": P["adhika"]}},
            "paksha": paksha, "year": _years_record(yrs), "ayana": AYANA_KEYS[ay], "ritu": RITU_NAMES[ri]}


def sankranti(k, t, calc=None):
    """Instant the sidereal Sun reaches 30k under calSettings(calc), first after t (panchanga.md §10, §2.5.3)."""
    with p.basis(p.cal_settings(p.settings(calc))):
        return p.transition_after(p.f_sun, 30.0 * k, t)


# ---------------------------------------------------------------------------------------------------- birth dump key

# panchanga.md §8.4 "panchanga-birth-ext" (registered in py/dump_registry.py). The leaves it
# implements: the basis leaves, the ayana / ritu systems, and the karana order (it names karanas in the §8.2 message).
BIRTH_EXT_PATHS = p.BASIS_PATHS + p.SYSTEM_PATHS + ["panchanga.karana.fixedOrder"]
VARIANTS["panchanga-birth-ext"] = list(BIRTH_EXT_PATHS)
BIRTH_NOTE_CODES = ("PANCHANGA_CALENDAR_AYANAMSA", "PANCHANGA_TOPOCENTRIC_DIFFERS")  # §2.5.5, §8.2, in this order


def birth_ext_record(b):
    """The panchanga.md §8.4 "panchanga-birth-ext" record of a birth_panchanga() result."""
    am, pm, y, t = b["masa"]["amanta"], b["masa"]["purnimanta"], b["year"], b["topocentric"]
    return {
        "calendar_ayanamsa": b["calendarAyanamsa"],
        "basis": {"nakshatra": b["basis"]["nakshatra"], "yoga": b["basis"]["yoga"],
                  "moon_sign": b["basis"]["moonSign"], "sun_sign": b["basis"]["sunSign"]},
        "ayana_system": b["ayanaSystem"],
        "ritu_system": b["rituSystem"],
        "nakshatra": {"index": b["nakshatra"]["index"], "pada": b["nakshatra"]["pada"]},
        "yoga": {"index": b["yoga"]["index"], "start_jd": b["yoga"]["start"], "end_jd": b["yoga"]["end"]},
        "moon_sign": b["moonSign"],
        "sun_sign": b["sunSign"],
        "paksha": b["paksha"],
        "masa": {"amanta": am["name"], "amanta_adhika": am["adhika"], "kshaya_follows": am["kshayaFollows"],
                 "amanta_start_jd": am["start"], "amanta_end_jd": am["end"],
                 "purnimanta": pm["name"], "purnimanta_adhika": pm["adhika"]},
        "year": {"shaka": y["shaka"], "vs_chaitradi": y["vsChaitradi"], "vs_kartikadi": y["vsKartikadi"],
                 "kali": y["kali"], "samvatsara_south": y["samvatsaraSouth"],
                 "samvatsara_north": y["samvatsaraNorth"], "samvatsara_kartikadi": y["samvatsaraKartikadi"],
                 "jovian_running": y["jovianRunning"]},
        "ayana": b["ayana"],
        "ritu": b["ritu"],
        "topocentric": None if t is None else {
            "nakshatra": t["nakshatra"], "pada": t["pada"], "moon_sign": t["moonSign"], "tithi": t["tithi"],
            "karana": t["karana"], "yoga": t["yoga"], "paksha": t["paksha"]},
        "paksha_for_dashas": b["pakshaForDashas"],
        "notes": [{"code": w["code"], "severity": w["severity"], "source": w["source"], "message": w["message"],
                   "data": w["data"]} for w in b["warnings"] if w["code"] in BIRTH_NOTE_CODES],
    }


def panchanga_birth_ext(case, definition=p.DEFAULT_SUNRISE):
    """Dump entry point (key "panchanga-birth-ext"); honours the VARIANTS leaves of
    dump_settings.calc. The case chart is at the case's fixed offset; its observer is (lat, lon, alt)."""
    b = birth_panchanga(case["jd_ut"], case["lat"], case["lon"], case["tz_offset_hours"],
                        calc=p.dump_calc(BIRTH_EXT_PATHS), elevation_m=case.get("alt", 0.0) or 0.0,
                        definition=definition)
    return birth_ext_record(b)


if __name__ == "__main__":
    import json
    import sys

    print(json.dumps({"panchanga-ext": panchanga_ext(json.load(sys.stdin))}, indent=1))
