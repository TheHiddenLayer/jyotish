"""External generator of the E4b territory vectors: astro-core §4.4 LM-10 (E4b-LM10-*, E4b-R3-*, E4b-R8-*).

Committed 2026-12-08 so that the independent side of these vectors can be rebuilt from the repository (fix of the
review finding "the independent side of the ruling-3 vectors is not reproducible"). It reads no repository code: the
resolver below is written from the spec text (LM-3 … LM-10, §4.3, ZR-5) and computes in exact rational arithmetic.

Inputs (nothing else is read):
1. zdump -v lines of TZ-MAIN 2026f, frozen in data/e4b-zdump-1840-1925.txt (macOS /usr/share/zoneinfo, tzdata.zi
   "# version 2026f-rearguard", `zdump (tzcode) 2022g`, `zdump -v -c 1840,1925 <zone>`) for Europe/London,
   Europe/Dublin, Europe/Paris, Europe/Berlin, Europe/Isle_of_Man and Europe/Zurich. The lines the rules rest on:
     Europe/London  Wed Dec  1 00:01:15 1847 UT = Wed Dec  1 00:01:15 1847 GMT isdst=0 gmtoff=0
     Europe/Dublin  Thu Jan  1 00:25:21 -2147481748 UT = Thu Jan  1 00:00:00 -2147481748 LMT isdst=0 gmtoff=-1521
     Europe/Dublin  Mon Aug  2 00:25:21 1880 UT = Mon Aug  2 00:00:00 1880 DMT isdst=0 gmtoff=-1521
     Europe/Dublin  Sun May 21 02:25:21 1916 UT = Sun May 21 03:00:00 1916 IST isdst=1 gmtoff=2079
     Europe/Dublin  Sun Oct  1 02:25:21 1916 UT = Sun Oct  1 02:25:21 1916 GMT isdst=0 gmtoff=0
     Europe/Paris   Sun Mar 15 23:50:39 1891 UT = Mon Mar 16 00:00:00 1891 PMT isdst=0 gmtoff=561
     Europe/Paris   Fri Mar 10 23:50:39 1911 UT = Fri Mar 10 23:50:39 1911 WET isdst=0 gmtoff=0
     Europe/Berlin  Fri Mar 31 23:06:32 1893 UT = Sat Apr  1 00:06:32 1893 CET isdst=0 gmtoff=3600
     Europe/Berlin  CEST (gmtoff=7200) 1916-04-30T22:00Z … 1916-09-30T23:00Z, 1917-04-16T01:00Z … 1917-09-17T01:00Z,
                    1918-04-15T01:00Z … 1918-09-16T01:00Z
   `python -I oracle/tools/e4b_territory.py zdump` prints the same listing from the machine's zdump (to refresh or to
   compare; oracle/tests/test_timeinput_e4b_territory.py compares it when zdump is installed).
2. GeoNames cities15000 rows (geonameid, name, lat, lon, country, admin1, zone), the places' coordinates (`PLACES`):
     2973783 Strasbourg 48.58392 7.74553 FR 44 Europe/Paris      2994160 Metz 49.11911 6.17269 FR 44 Europe/Paris
     3024297 Colmar 48.08078 7.35584 FR 44 Europe/Paris          2990999 Nancy 48.68439 6.18496 FR 44 Europe/Paris
     2661604 Basel 47.55839 7.57327 CH BS Europe/Zurich         2842647 Saarbrücken 49.23262 7.00982 DE 09 Europe/Berlin
     2655984 Belfast 54.59682 -5.92541 GB NIR Europe/London      2644411 Lisburn 54.52337 -6.03527 GB NIR Europe/London
     2643736 Derry 54.9981 -7.30934 GB NIR Europe/London         2656396 Bangor 54.66079 -5.66802 GB NIR Europe/London
     2961123 Tralee 52.27042 -9.70264 IE M Europe/Dublin         2965140 Cork 51.89797 -8.47061 IE M Europe/Dublin
     2964574 Dublin 53.33306 -6.24889 IE L Europe/Dublin         3042237 Douglas 54.15 -4.48333 IM 9782170 Europe/Isle_of_Man
     2641581 Newry 54.17841 -6.33739 GB NIR Europe/London         2964180 Galway 53.27245 -9.05095 IE C Europe/Dublin
   and three points that are not GN rows: Holyhead (53.31, −4.63) and Stranraer (54.90, −5.03), town centres to 0.01°
   (not in cities15000; Ireland's ring is more than 35 km from either), and the border point (48.75, 6.47), 1.79 km
   west of the border line L, in the 3 km band.
3. Statutes and dates (astro-core §4.4 LM-6, LM-9, LM-10): IE-1880, Statutes (Definition of Time) Act 1880 (Dublin mean
   time the legal time of Ireland from 1880-08-02); RG-1893, Reich law of 12 March 1893 (mean solar time of 15° E,
   "with 1 April 1893"); FRANKFURT-1871 (1871-05-10); FR-1891, law of 14 March 1891 (PMT from 1891-03-16); the
   Armistice instant TZ-EU uses for Brussels ("1918 Nov 11 11:00u"). The legal time begins at 00:00 of the
   birthplace's own mean time (4 × λ minutes east, LM-4) on the statutory date, in both territories: tzdb's reading of
   "LMT 1893 Apr" for Europe/Berlin (TZ-MAIN) and of "LMT 1880 Aug 2" for Europe/Belfast (TZ-BZ: `Zone Europe/Belfast
   -0:23:40 - LMT 1880 Aug 2`); orchestrator ruling R8 (2026-12-08) for Ireland, LM-9 item 9 (fix of 2026-12-08) for
   Alsace-Moselle. `IRELAND_FROM_SINGLE = True` gives the earlier rule for Ireland (one instant, 00:25:21Z, Dublin's
   mean midnight) that the vectors used before R8. R8 holds at every Irish birthplace (fix of 2026-12-08), also under
   Europe/Dublin and its link Eire (TZ-MAIN `backward`: `Link Europe/Dublin Eire`): inside Ireland's ring the zone's
   LMT line (gmtoff -1521, the LMT era of LM-3 step 5) goes on until the birthplace's start, and its DMT line (IE-1880,
   a legal mean time of LM-6) is in force from it (`Clock.info`).
4. The border line L of Alsace-Moselle (data/alsace-moselle-border.json, OSM-derived) and Ireland's ring (LM-10 table).

History: consolidated from the scratch generators gen_e4b.py (fix rounds 1–6: zdump parsing, the readings of a wall
time on a piecewise-constant clock, F(), the territory geometry), gen_r3.py (owner ruling 3: the resolver) and
gen_r3_fix.py (fix of 2026-12-08: Alsace-Moselle's per-birthplace start, a gap offering only the sides 0.5 min or more
from the applied offset), with R8 added. Later fixes of 2026-12-08: Europe/Dublin's start (above; E4b-LM6-03, -04,
E4b-LM7-02, E4b-R8-06 … -11), the gap at the birthplace's mean midnight itself (E4b-R8-04, -05), and LM-10 `<D>` only
when all of the zone's readings have the clause's name (E4b-R8-12). The 3 km band's notes (LM-10 "Note", the `border`
rows, and "Unresolved results", `<Bd>`, `<Cd>` and rule 2's band case; fix rounds 1–4, unchanged by any ruling) are built
too, ported from gen_e4b.py on 2026-12-08, so E4b-LM10-05, -06 and -22 rebuild with the rest.

Usage (python -I):
  oracle/tools/e4b_territory.py check [E4b.json]             rebuild every territory vector, compare, list mismatches
  oracle/tools/e4b_territory.py write <in.json> <out.json>   regenerate them (changed ones keep 'beforeRuling8')
  oracle/tools/e4b_territory.py zdump                        the zdump listing of input 1, from this machine
"""

import datetime
import json
import math
import os
import re
import subprocess
import sys
from fractions import Fraction as F

HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(HERE, "data")
ROOT = os.path.normpath(os.path.join(HERE, "..", ".."))
FIXTURE = os.path.join(ROOT, "test", "fixtures", "external", "E4b.json")
ZDUMP_FILE = os.path.join(DATA, "e4b-zdump-1840-1925.txt")
ZONES = ("Europe/London", "Europe/Dublin", "Europe/Paris", "Europe/Berlin", "Europe/Isle_of_Man", "Europe/Zurich")

# Before orchestrator ruling R8 (2026-12-08) Ireland's legal time began at one instant for the island; set True to
# rebuild the vectors as they were then (the consolidation check of this file).
IRELAND_FROM_SINGLE = False

# ======================================================================================================================
# Input 1: zdump -v lines
# ======================================================================================================================
MON = {m: i + 1 for i, m in enumerate("Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split())}
EPOCH = datetime.datetime(1970, 1, 1)
LINE = re.compile(r"^(\S+)\s+\w{3} (\w{3})\s+(\d+) (\d\d):(\d\d):(\d\d) (-?\d+) UT = .* (\S+) isdst=(\d) gmtoff=(-?\d+)$")


def ms_of(dt):
    return int((dt - EPOCH).total_seconds()) * 1000


def zdump_live():
    """The listing of input 1 from this machine's zdump (None when zdump is not installed)."""
    out = []
    for z in ZONES:
        try:
            r = subprocess.run(["zdump", "-v", "-c", "1840,1925", z], capture_output=True, text=True, check=True)
        except (OSError, subprocess.CalledProcessError):
            return None
        out += [ln for ln in r.stdout.splitlines() if "failed" not in ln and " 2147485547 UT" not in ln]
    return out


def zdump_frozen():
    with open(ZDUMP_FILE, encoding="utf-8") as f:
        return [ln.rstrip("\n") for ln in f if not ln.startswith("#") and ln.strip()]


def parse(lines):
    """{zone: [(UTC ms of the line's start, gmtoff s, abbr)]}, the first line at -1e20 (zdump's year -2147481748)."""
    out = {}
    for ln in lines:
        m = LINE.match(ln)
        if not m:
            continue
        zone, mo, d, h, mi, s, y, abbr, _dst, g = m.groups()
        if int(y) < 1600:
            t = -10**20
        elif int(y) > 2100:
            continue
        else:
            t = ms_of(datetime.datetime(int(y), MON[mo], int(d), int(h), int(mi), int(s)))
        out.setdefault(zone, []).append((t, int(g), abbr))
    for L in out.values():
        L.sort(key=lambda x: x[0])
    return out


TR = parse(zdump_frozen())


def tr(zone):
    return TR[zone]


def zline(zone, t):
    best = None
    for x in tr(zone):
        if x[0] <= t:
            best = x
        else:
            break
    return best


def wall_ms(s):
    return ms_of(datetime.datetime.fromisoformat(s))


def iso(ms):
    r = (F(ms) + F(1, 2)).__floor__()
    return (EPOCH + datetime.timedelta(milliseconds=r)).isoformat(timespec="milliseconds") + "Z"


def blmt(lon, zo):
    """LM-4: 4λ + 1440k, k = floor((off − 4λ)/1440 + 1/2)."""
    b = 4 * F(lon)
    k = ((zo - b) / 1440 + F(1, 2)).__floor__()
    return b + 1440 * k


def num(x):
    x = F(x)
    return int(x) if x.denominator == 1 else float(x)


def Fm(m):
    """§4.3 / LM-8 F(): sign, two-digit hours and minutes, ':ss' when the rounded second is not zero (two-digit hours
    since 2026-12-09: the chart header's form)."""
    m = F(m)
    sec = (abs(m) * 60 + F(1, 2)).__floor__()
    sg = "−" if m < 0 else "+"
    h, r = divmod(sec, 3600)
    mi, se = divmod(r, 60)
    return f"{sg}{h:02d}:{mi:02d}" + (f":{se:02d}" if se else "")


# ======================================================================================================================
# Input 2: places (GeoNames cities15000 rows; see the module docstring)
# ======================================================================================================================
PLACES = {  # name: (lat, lon as a decimal string, the zone GN gives)
    "Strasbourg": (48.58392, "7.74553", "Europe/Paris"),
    "Metz": (49.11911, "6.17269", "Europe/Paris"),
    "Colmar": (48.08078, "7.35584", "Europe/Paris"),
    "Nancy": (48.68439, "6.18496", "Europe/Paris"),
    "Basel": (47.55839, "7.57327", "Europe/Zurich"),
    "Saarbrücken": (49.23262, "7.00982", "Europe/Berlin"),
    "Belfast": (54.59682, "-5.92541", "Europe/London"),
    "Lisburn": (54.52337, "-6.03527", "Europe/London"),
    "Derry": (54.9981, "-7.30934", "Europe/London"),
    "Bangor": (54.66079, "-5.66802", "Europe/London"),
    "Tralee": (52.27042, "-9.70264", "Europe/Dublin"),
    "Cork": (51.89797, "-8.47061", "Europe/Dublin"),
    "Dublin": (53.33306, "-6.24889", "Europe/Dublin"),
    "Newry": (54.17841, "-6.33739", "Europe/London"),
    "Galway": (53.27245, "-9.05095", "Europe/Dublin"),
    "Douglas": (54.15, "-4.48333", "Europe/Isle_of_Man"),
    "Holyhead": (53.31, "-4.63", "Europe/London"),
    "Stranraer": (54.90, "-5.03", "Europe/London"),
    "Border point": (48.75, "6.47", "Europe/Paris"),
}


def place(name, tz=None):
    lat, lon, z = PLACES[name]
    return {"name": name, "lat": float(lat), "lon": float(lon), "tz": tz or z}


def B(name):
    return 4 * F(PLACES[name][1])


# ======================================================================================================================
# Input 4: geometry (LM-10)
# ======================================================================================================================
with open(os.path.join(DATA, "alsace-moselle-border.json"), encoding="utf-8") as _f:
    _G = json.load(_f)
AL_LINE = _G["L"]
AL_RING = _G["L"] + _G["closure"]
IE_RING = [[-11, 51.2], [-5.7, 51.2], [-5.7, 53.9], [-5.3, 54.2], [-5.35, 54.8], [-5.9, 55.15], [-6.3, 55.45], [-11, 55.45]]


def _inside(ring, lon, lat):
    c = False
    for k in range(len(ring)):
        x1, y1 = ring[k - 1]
        x2, y2 = ring[k]
        if (y1 > lat) != (y2 > lat) and lon < x1 + (lat - y1) * (x2 - x1) / (y2 - y1):
            c = not c
    return c


def _dist(line, lon, lat):
    kx = math.cos(math.radians(lat)) * 6371.0088 * math.pi / 180
    ky = 6371.0088 * math.pi / 180
    best = 1e18
    for k in range(len(line) - 1):
        ax, ay = (line[k][0] - lon) * kx, (line[k][1] - lat) * ky
        dx, dy = (line[k + 1][0] - line[k][0]) * kx, (line[k + 1][1] - line[k][1]) * ky
        dd = dx * dx + dy * dy
        t = 0 if dd == 0 else max(0, min(1, -(ax * dx + ay * dy) / dd))
        best = min(best, math.hypot(ax + t * dx, ay + t * dy))
    return best


def position(terr, name):
    lat, lon = float(PLACES[name][0]), float(PLACES[name][1])
    if terr == "ALSACE-MOSELLE":
        if _dist(AL_LINE, lon, lat) < 3:
            return "border"
        return "inside" if _inside(AL_RING, lon, lat) else None
    return "inside" if _inside(IE_RING, lon, lat) else None


# ======================================================================================================================
# Input 3: the territories (LM-10 table) and their texts
# ======================================================================================================================
AL_SENT = ("Alsace-Moselle was part of the German Empire from 1871-05-10 to 1918-11-11, and from 1893-04-01 its legal time "
           "was German time (Reich law of 12 March 1893; summer time 1916–1918)")
AL_PRE = ("Alsace-Moselle was part of the German Empire from 1871-05-10 to 1918-11-11: Paris Mean Time, the legal time of "
          "France from 1891-03-16 (law of 14 March 1891), did not apply there, and German legal time began only on 1893-04-01.")
IE_SENT = ("Ireland's legal time from 1880-08-02 to 1916-10-01 was Dublin Mean Time (Statutes (Definition of Time) Act "
           "1880; summer time from 1916-05-21)")
IE_PRE = ("Until 1880-08-02 Irish places kept local mean time (tzdb: Europe/Dublin, backzone Europe/Belfast), then Dublin "
          "Mean Time, the legal time of Ireland from that day (Statutes (Definition of Time) Act 1880); the zone's Greenwich "
          "Mean Time (Great Britain's time from 1847-12-01) was not kept there.")
PMT_NA = "; Paris Mean Time, the legal time of France and Algeria (law of 14 March 1891), did not apply there"
NAME = {"ALSACE-MOSELLE": "Alsace-Moselle", "IRELAND": "Ireland"}
SENT = {"ALSACE-MOSELLE": AL_SENT, "IRELAND": IE_SENT}
PRE = {"ALSACE-MOSELLE": AL_PRE, "IRELAND": IE_PRE}
TNAME = {"ALSACE-MOSELLE": "German time", "IRELAND": "Dublin time"}
ZNAME = {"ALSACE-MOSELLE": "France's time", "IRELAND": "Great Britain's time"}


def hz_msg(tz, main):  # ZR-2's info for a backzone name before 1970 (Europe/Belfast)
    return (f"Before 1970 the runtime's tz data (tzdata <runtime process.versions.tz>, ICU) gives {tz} the history of {main}. "
            f"IANA's backzone file keeps a separate, less reliable history for {tz}; check the time standard on the birth record.")


AL_FROM, AL_UNTIL = ms_of(datetime.datetime(1871, 5, 10)), ms_of(datetime.datetime(1918, 11, 11, 11))  # FRANKFURT-1871, Armistice
IE_FROM, IE_UNTIL = ms_of(datetime.datetime(1847, 12, 1, 0, 1, 15)), ms_of(datetime.datetime(1916, 10, 1, 2, 25, 21))  # zdump London, Dublin
PMT_START_MS = ms_of(datetime.datetime(1891, 3, 15, 23, 50, 39))  # zdump Europe/Paris (FR-1891)
PMT_END_MS = ms_of(datetime.datetime(1911, 3, 10, 23, 50, 39))
MID_1893 = ms_of(datetime.datetime(1893, 4, 1))  # RG-1893: "with 1 April 1893"
MID_1880 = ms_of(datetime.datetime(1880, 8, 2))  # IE-1880: 1880-08-02
IE_LEGAL_SINGLE = ms_of(datetime.datetime(1880, 8, 2, 0, 25, 21))  # before R8: 00:00 Dublin mean time for the island
# The legal time's start at the birthplace of the vector being built (set_place): 00:00 of the statutory date at the
# birthplace's own mean time, 00:00Z − 4λ (LM-4 with k = 0, far from the date line).
AL_LEGAL = None
IE_LEGAL = None


def set_place(name):
    global AL_LEGAL, IE_LEGAL
    lon = F(PLACES[name][1])
    AL_LEGAL = MID_1893 - 4 * lon * 60000
    IE_LEGAL = IE_LEGAL_SINGLE if IRELAND_FROM_SINGLE else MID_1880 - 4 * lon * 60000


# TZ-MAIN 2026f `backward`: Link Europe/London GB, GB-Eire, Europe/Belfast (TZ-BZ keeps its own), Europe/Isle_of_Man
LONDON_FAMILY = {"europe/london", "gb", "gb-eire", "europe/belfast", "europe/isle_of_man"}
# TZ-MAIN 2026f `backward`: Link Europe/Dublin Eire
DUBLIN_FAMILY = {"europe/dublin", "eire"}
LEGAL_ROWS = {  # LM-6 (`LEGAL`) and LM-8 item 3: id, name, territory, start, end, act
    "PMT": ("FR-1891", "Paris Mean Time", "France and Algeria", "1891-03-16", "1911-03-11", "law of 14 March 1891"),
    "DMT": ("IE-1880", "Dublin Mean Time", "Ireland", "1880-08-02", "1916-10-01", "Statutes (Definition of Time) Act 1880"),
}
DAY = 86400000


def g_at(terr_id, u):
    """LM-10 g(u): German, 60 + max(0, Berlin − 60) (RG-1893, zdump Europe/Berlin); Ireland, Europe/Dublin's gmtoff."""
    if terr_id == "ALSACE-MOSELLE":
        return None if u < AL_LEGAL or u >= AL_UNTIL else 60 + max(0, F(zline("Europe/Berlin", u)[1], 60) - 60)
    return None if u < IE_LEGAL or u >= IE_UNTIL else F(zline("Europe/Dublin", u)[1], 60)


def hit_at(terr_id, name, u):
    lo, hi = (AL_FROM, AL_UNTIL) if terr_id == "ALSACE-MOSELLE" else (IE_FROM, IE_UNTIL)
    return position(terr_id, name) if lo <= u < hi else None


def terr_of(tz):
    if tz.lower() in LONDON_FAMILY:
        return "IRELAND"
    if tz.lower() == "europe/paris":
        return "ALSACE-MOSELLE"
    return None


# ======================================================================================================================
# Readings of a wall time on a piecewise-constant clock (fix round 4)
# ======================================================================================================================
def intervals_zone(z):
    L = tr(z)
    return [(x[0], L[k + 1][0] if k + 1 < len(L) else 10**20, F(x[1], 60)) for k, x in enumerate(L)]


def intervals_terr(terr_id):
    """LM-10 g on [legal start, until) for Alsace-Moselle; Ireland's from its legal start on (fix round 6: Dublin's clock
    is read past Until, GMT with GB-Eire rules after it)."""
    src, lo, hi, f = (("Europe/Berlin", AL_LEGAL, AL_UNTIL, lambda x: 60 + max(0, x - 60)) if terr_id == "ALSACE-MOSELLE"
                      else ("Europe/Dublin", IE_LEGAL, 10**20, lambda x: x))
    return [(max(a, lo), min(e, hi), f(x)) for (a, e, x) in intervals_zone(src) if max(a, lo) < min(e, hi)]


def readings(iv, w):
    """('one', x) | ('twice', x1, x2), x1 > x2 | ('none', xb, xa, T): w in the gap [T + xb, T + xa) | None (outside)."""
    sols = sorted({x for (a, e, x) in iv if a <= w - x * 60000 < e}, reverse=True)
    assert len(sols) <= 2, sols
    if len(sols) == 2:
        return ("twice", sols[0], sols[1])
    if len(sols) == 1:
        return ("one", sols[0])
    hits = [(e, xb, xa) for (a, e, xb), (a2, e2, xa) in zip(iv, iv[1:]) if e == a2 and xa > xb and e + xb * 60000 <= w < e + xa * 60000]
    assert len(hits) <= 1, hits
    return ("none", hits[0][1], hits[0][2], hits[0][0]) if hits else None


def reading_clock(ms):
    ms = F(ms)
    assert ms.denominator == 1, ms
    return (EPOCH + datetime.timedelta(milliseconds=int(ms))).isoformat(timespec="seconds")


def jump(T, xb, xa):
    a, b = reading_clock(T + xb * 60000), reading_clock(T + xa * 60000)
    return (a[11:], b[11:]) if a[:10] == b[:10] else (a.replace("T", " "), b.replace("T", " "))


def X_of(G):
    return [G[1]] if G[0] == "one" else [G[1], G[2]]


def X_text(xs):
    return " or ".join(Fm(x) for x in xs)


def offered(G, o):
    """LM-10 X(o), X_H(o) (fix of 2026-12-08): the readings 0.5 min or more from o; for a gap, its sides so."""
    xs = [G[1], G[2]] if G[0] == "none" else X_of(G)
    return [x for x in xs if abs(o - x) >= F(1, 2)]


def matched_twice(G, o):
    if G[0] != "twice":
        return None
    a, b = abs(o - G[1]) < F(1, 2), abs(o - G[2]) < F(1, 2)
    if a == b:
        return None
    return ("first", "second") if a else ("second", "first")


def rdata(key, G):
    if G is None or G[0] == "one":
        return {f"{key}OffsetMinutes": None if G is None else G[1]}
    return {f"{key}OffsetMinutes": None, f"{key}Reading": G[0], f"{key}BeforeMinutes": G[1], f"{key}AfterMinutes": G[2]}


def note_hit(terr_id, name, u, w):
    """LM-10 "The territory of a note" (fix round 6)."""
    pos = hit_at(terr_id, name, u)
    if pos is not None or terr_id != "IRELAND" or u < IE_UNTIL:
        return pos
    G = readings(intervals_terr(terr_id), w)
    if G is None or G[0] == "none":
        return None
    return hit_at(terr_id, name, next((w - x * 60000 for x in X_of(G) if IE_FROM <= w - x * 60000 < IE_UNTIL), u))


def G_text(terr_id, G):
    if G[0] == "one":
        return f"{Fm(G[1])} at this local time"
    if G[0] == "twice":
        return f"this local time occurred twice in {TNAME[terr_id]}, at {Fm(G[1])} and then at {Fm(G[2])}"
    return "this local time did not occur in {} (its clocks jumped from {} to {})".format(TNAME[terr_id], *jump(G[3], G[1], G[2]))


# ======================================================================================================================
# The birthplace clock (LM-5) and the zone's own reading f0
# ======================================================================================================================
class Clock:
    """LM-5 f(u) at a birthplace under a policy; legal=False gives f0, the zone's own reading (before ruling 3)."""

    def __init__(self, name, tz, policy, legal=True):
        self.name, self.tz, self.policy, self.legal = name, tz, policy, legal
        self.lon = F(PLACES[name][1])
        self.terr = terr_of(tz)
        self.dublin = tz.lower() in DUBLIN_FAMILY
        self.zone = "Europe/Dublin" if self.dublin else {"IRELAND": "Europe/London", "ALSACE-MOSELLE": "Europe/Paris", None: tz}[self.terr]

    def hit(self, u):
        return None if self.terr is None else hit_at(self.terr, self.name, u)

    def info(self, u):
        """(offset, kind, abbr, zo): kind legal | lmt (birthplace mean time) | zoneLmt (LMT era kept) | zone."""
        zl = zline(self.zone, u)
        zo = F(zl[1], 60)
        inside = self.hit(u) == "inside"
        if self.dublin:
            # Europe/Dublin (R8 at every Irish birthplace): its LMT line, the LMT era (LM-3 step 5), until the DMT line's
            # start, which inside Ireland is the birthplace's own (IE_LEGAL) and elsewhere zdump's 00:25:21Z. The LMT and
            # DMT lines have the same gmtoff (-1521), so between 00:25:21Z and a later start (west of Dublin's meridian)
            # zdump's DMT line is still the LMT era here, and between an earlier start (east) and 00:25:21Z its LMT line
            # is already DMT
            dmt_from = IE_LEGAL if position("IRELAND", self.name) == "inside" else IE_LEGAL_SINGLE
            if u < dmt_from:
                assert zl[1] == -1521, (self.zone, zl)
                return (blmt(self.lon, zo), "lmt", "LMT", zo) if self.policy == "birthplaceLongitude" else (zo, "zoneLmt", "LMT", zo)
            return (zo, "zone", "DMT" if zl[2] == "LMT" else zl[2], zo)
        if self.terr is None:
            assert zl[2] != "LMT", (self.zone, zl)
            return (zo, "zone", zl[2], zo)
        if self.terr == "IRELAND":
            legal_from, until = IE_LEGAL, IE_UNTIL
            lmt_end = IE_LEGAL if inside else IE_FROM  # LM-3 step 6 inside; London's LMT line ends 1847-12-01
            abbr = "LMT" if u < IE_FROM else "GMT"
        else:
            legal_from, until = AL_LEGAL, AL_UNTIL
            lmt_end = PMT_END_MS if inside else PMT_START_MS  # PMT excluded inside (LM-10), legal outside (LM-6)
            abbr = "LMT" if u < PMT_START_MS else "PMT"
        if self.legal and inside and legal_from <= u < until:
            return (g_at(self.terr, u), "legal", abbr if u < lmt_end else zl[2], zo)
        if u < lmt_end:
            return (blmt(self.lon, zo), "lmt", abbr, zo) if self.policy == "birthplaceLongitude" else (zo, "zoneLmt", abbr, zo)
        return (zo, "zone", zl[2], zo)

    def f(self, u):
        return self.info(u)[0]

    def intervals(self, w):
        lo, hi = w - 3 * DAY, w + 3 * DAY
        pts = {lo, hi}
        zs = {"IRELAND": ["Europe/London", "Europe/Dublin"], "ALSACE-MOSELLE": ["Europe/Paris", "Europe/Berlin"], None: [self.zone]}[self.terr]
        for z in zs:
            pts |= {t for (t, *_r) in tr(z) if lo < t < hi}
        pts |= {t for t in (IE_FROM, IE_LEGAL, IE_UNTIL, AL_FROM, AL_LEGAL, AL_UNTIL, PMT_START_MS, PMT_END_MS) if lo < t < hi}
        pts = sorted(pts)
        iv = []
        for a, e in zip(pts, pts[1:]):
            x = self.f(a)
            if iv and iv[-1][2] == x:
                iv[-1] = (iv[-1][0], e, x)
            else:
                iv.append((a, e, x))
        return iv

    def readings(self, w):
        return readings(self.intervals(w), w)


def clock_at(T, x):  # §4.3 clock reading of T at offset x: rounded to the ms, written to the second
    return (EPOCH + datetime.timedelta(milliseconds=int((F(T) + x * 60000 + F(1, 2)).__floor__()))).isoformat(timespec="milliseconds")[:19]


def jump2(T, xb, xa):
    a, b = clock_at(T, xb), clock_at(T, xa)
    return (a[11:], b[11:]) if a[:10] == b[:10] else (a.replace("T", " "), b.replace("T", " "))


def zone_readings(zone, w):  # the zone's own clocks (§4.2 on off(z, .), no LM-5 substitution)
    lo, hi = w - 3 * DAY, w + 3 * DAY
    iv = [(max(a, lo), min(e, hi), x) for (a, e, x) in intervals_zone(zone) if max(a, lo) < min(e, hi)]
    return readings(iv, w)


def offer_act2(xs, cands, entry=""):  # LM-10 <Ch> / ZR-2 <Act> with F6-2 for resolved results and the entry prefix
    cs = [next((c for c in cands if abs(c - x) < F(1, 2)), None) for x in xs]
    if xs and all(c is not None for c in cs):
        return f"choose {X_text(cs)}."
    if any(c is not None for c in cs):
        return " or ".join(f"choose {Fm(c)}" if c is not None else f"enter {entry}{Fm(x)} as a fixed offset" for x, c in zip(xs, cs)) + "."
    return f"enter {entry}{X_text(xs)} as a fixed offset."


def zone_offer(f0, terr, w, o, cands):
    """LM-10 "Applied legal time" <Ho>: the zone's own readings H of w on f0, offered (X_H(o); unresolved: all), by clock."""
    H = f0.readings(w)
    if H is None:
        return "", None
    xs = X_of(H) if H[0] != "none" else [H[1], H[2]]
    if o is not None:
        xs = offered(H, o)

    def lmt_of(x):
        u = (H[3] - 1 if x == H[1] else H[3]) if H[0] == "none" else w - x * 60000
        return f0.info(u)[1] == "lmt"

    groups = []
    for x in xs:
        lm = lmt_of(x)
        if groups and groups[-1][0] == lm:
            groups[-1][1].append(x)
        else:
            groups.append((lm, [x]))
    m = None if o is None else matched_twice(H, o)
    # <D> describes H itself: only when all of H's readings (both sides of a gap) have one name (fix of 2026-12-08)
    one_name = len({lmt_of(x) for x in ([H[1], H[2]] if H[0] != "one" else [H[1]])}) == 1
    parts = []
    for n, (lm, gx) in enumerate(groups):
        name = "local mean time" if lm else ZNAME[terr]
        if len(groups) != 1 or H[0] == "one" or not one_name:
            desc = ""
        elif H[0] == "twice":
            desc = f" (which read this local time twice, at {Fm(H[1])} and then at {Fm(H[2])})"
        else:
            desc = " (on which this local time did not occur: its clocks jumped from {} to {})".format(*jump2(H[3], H[1], H[2]))
        meant = "" if m is None else f" and meant the {m[1]}"
        act = offer_act2(gx, cands, "the birthplace's " if lm else "")[:-1]
        parts.append(f"{'If the birth record' if n == 0 else 'if it'} used {name}{desc}{meant}, {act}")
    return ("; ".join(parts) + ".") if parts else "", H


def utc_text(ms):  # <utc> of §4.3 and LM-10 "Junctions": utcIso truncated to the ms toward zero (§4.1)
    t = int(F(ms))
    return (EPOCH + datetime.timedelta(milliseconds=t)).isoformat(timespec="milliseconds") + "Z"


def excluded_in_force(terr, r):
    return terr == "ALSACE-MOSELLE" and r["abbr"] == "PMT"


def _nums(d):
    return {k: (num(x) if isinstance(x, F) else x) for k, x in d.items()}


def applied_data(terr, pos, o, G, b, r, H):
    return {"territory": terr, "position": pos, "offsetMinutes": None if o is None else num(o), **_nums(rdata("legal", G)),
            "birthplaceLmtMinutes": num(b), "excludedLegalId": "FR-1891" if excluded_in_force(terr, r) else None,
            "legalApplied": True, **_nums(rdata("zone", H))}


def resolved_note(r, o, others, terr, tz, w, b, f0):
    G = readings(intervals_terr(terr), w)
    if r["kind"] == "legal":  # LM-10 "Applied legal time"
        mt = None if G is None else matched_twice(G, o)
        used = (f"{Fm(o)} was used, {TNAME[terr]}" if G is None or G[0] == "one"
                else f"{G_text(terr, G)}; {Fm(o)} was used" + ("" if mt is None else f", the {mt[0]} of the two"))
        text, H = zone_offer(f0, terr, w, o, others)
        return ("TIME_TERRITORY_LEGAL_TIME", f"{SENT[terr]}: {used}." + (f" {text}" if text else ""), applied_data(terr, r["hit"], o, G, b, r, H), "info")
    pos = r["note"]
    if pos is None:
        return None
    excl = excluded_in_force(terr, r)
    data = {"territory": terr, "position": pos, "offsetMinutes": num(o), **_nums(rdata("legal", G)),
            "birthplaceLmtMinutes": num(b), "excludedLegalId": "FR-1891" if pos == "inside" and excl else None, "legalApplied": False}
    birthplace = r["kind"] == "lmt"
    used = ("the birthplace's mean time" + (PMT_NA if pos == "inside" and excl else "")) if birthplace else f"the offset {tz} gives ({ZNAME[terr]})"
    Bd, Cd = band_texts(terr, pos)
    if G is not None:
        xs = offered(G, o)
        if not xs:
            return None
        mt = matched_twice(G, o)
        which = "" if mt is None else f": the {mt[0]} of the two"
        meant = "" if mt is None else f" and meant the {mt[1]}"
        return ("TIME_TERRITORY_LEGAL_TIME", f"{Bd}{SENT[terr]}: {G_text(terr, G)}. {Fm(o)} was used, {used}{which}. If {Cd}the birth record used {TNAME[terr]}{meant}, {offer_act2(xs, others)}", data, "warning")
    pre = PRE[terr]
    territory_lmt = terr == "IRELAND" and r["abbr"] == "GMT" and r["kind"] in ("lmt", "zoneLmt")
    if territory_lmt:
        if birthplace:
            return ("TIME_TERRITORY_LEGAL_TIME", pre, data, "info")
        if abs(o - b) < F(1, 2):
            return None
        return ("TIME_TERRITORY_LEGAL_TIME", f"{pre} {Fm(o)} was used, the offset {tz} gives ({ZNAME[terr]}). If the birth record used local mean time, {offer_act2([b], others, 'the birthplace' + chr(39) + 's ')}", data, "warning")
    if excl and pos == "inside":
        return ("TIME_TERRITORY_LEGAL_TIME", pre, data, "info")
    if excl and pos == "border" and abs(o - b) >= F(1, 2):  # the band, the excluded row in force: the mean time offered
        return ("TIME_TERRITORY_LEGAL_TIME", f"{Bd}{pre} If {Cd}the birth record used local mean time, {offer_act2([b], others, 'the birthplace' + chr(39) + 's ')}", data, "warning")
    return None


def band_texts(terr, pos):
    """LM-10 <Bd> and <Cd>: the 3 km band's sentence and condition (position `border`), both empty inside."""
    if pos != "border":
        return "", ""
    return f"The birthplace is within 3 km of the border of {NAME[terr]}. ", f"the birthplace was in {NAME[terr]} and "


def unresolved_note(recs, cands, terr, w, b, f0):
    applied = next((r for r in recs if r["kind"] == "legal"), None)
    G = readings(intervals_terr(terr), w)
    if applied is not None:  # rule 0
        text, H = zone_offer(f0, terr, w, None, cands)
        return ("TIME_TERRITORY_LEGAL_TIME", SENT[terr] + ("" if G is None else f": {G_text(terr, G)}") + "." + (f" {text}" if text else ""),
                applied_data(terr, applied["hit"], None, G, b, applied, H), "info")
    hits = [r for r in recs if r["note"] is not None]
    if not hits:
        return None
    first = hits[0]
    pos = first["note"]
    Bd, Cd = band_texts(terr, pos)
    excl_inside = any(r["note"] == "inside" and excluded_in_force(terr, r) for r in hits)
    data = {"territory": terr, "position": pos, "offsetMinutes": None, **_nums(rdata("legal", G)),
            "birthplaceLmtMinutes": num(b), "excludedLegalId": "FR-1891" if excl_inside else None, "legalApplied": False}
    if G is not None:
        xs = X_of(G) if G[0] != "none" else [G[1], G[2]]
        return ("TIME_TERRITORY_LEGAL_TIME", f"{Bd}{SENT[terr]}: {G_text(terr, G)}. If {Cd}the birth record used {TNAME[terr]}, {offer_act2(xs, cands)}", data, "warning")
    pre = PRE[terr]
    # rule 2: the resolved note with o = c would offer b (a pre-legal line under zoneLmt, GMT kept; or the band with the
    # excluded row in force)
    for r in hits:
        zone_lmt = terr == "IRELAND" and r["abbr"] == "GMT" and r["kind"] == "zoneLmt"
        band = r["note"] == "border" and excluded_in_force(terr, r)
        if (zone_lmt or band) and abs(r["c"] - b) >= F(1, 2):
            return ("TIME_TERRITORY_LEGAL_TIME", f"{Bd}{pre} If {Cd}the birth record used local mean time, {offer_act2([b], cands, 'the birthplace' + chr(39) + 's ')}", data, "warning")
    for r in hits:  # rule 3
        if (terr == "IRELAND" and r["abbr"] == "GMT" and r["kind"] == "lmt") or (excluded_in_force(terr, r) and r["note"] == "inside"):
            return ("TIME_TERRITORY_LEGAL_TIME", pre, data, "info")
    return None


def ceil_ms(x):
    x = F(x)
    return -((-x.numerator) // x.denominator)


def resolve(v, choice=None):
    """The expected record of one resolveTime vector (choice: an offsetChoice, or None)."""
    i = v["input"]
    p = i["place"]
    name, tz = p["name"], p["tz"]
    set_place(name)
    policy = (i.get("settings") or {}).get("core.time.lmtPolicy", "birthplaceLongitude")
    f = Clock(name, tz, policy)
    f0 = Clock(name, tz, policy, legal=False)
    terr = f.terr
    w = wall_ms(i["dateTime"])
    b = B(name)
    R = f.readings(w)
    gap = None
    if R[0] == "one":
        cands = [R[1]]
    elif R[0] == "twice":
        cands = [R[1], R[2]]
    else:
        cands = [R[1], R[2]]
        gap = R
    cands = sorted(cands, reverse=True)

    def side(c):
        if gap is None:
            return w - c * 60000
        return gap[3] - 1 if c == gap[1] else gap[3]

    def rec(c):
        u = side(c)
        _o, kind, abbr, zo = f.info(u)
        return {"c": c, "u": u, "kind": kind, "abbr": abbr, "zo": zo, "hit": f.hit(u), "note": None if terr is None else note_hit(terr, name, u, w)}

    recs = [rec(c) for c in cands]
    status = "ok" if len(cands) == 1 else ("nonexistent" if gap else "ambiguous")
    date = i["dateTime"][:10]
    codes, msg, data, sev = [], {}, {}, {}
    out = {"status": status if choice is None else "ok"}
    chosen = None
    if status == "ok":
        chosen = cands[0]
    elif choice is not None:
        chosen = next(c for c in cands if abs(c - F(choice)) < F(1, 10**6))
    utc0 = w - (chosen if chosen is not None else cands[0]) * 60000
    if tz in ("Europe/Belfast", "Europe/Isle_of_Man") and utc0 < 0:  # ZR-2 (ZR-T1: backzone names of Europe/London)
        codes.append("TIME_HISTORICAL_ZONE")
        msg["TIME_HISTORICAL_ZONE"] = hz_msg(tz, "Europe/London")
        data["TIME_HISTORICAL_ZONE"] = {"zone": tz, "mainDataZone": "Europe/London", "source": "runtime-icu", "tzdataVersion": "<runtime process.versions.tz>"}
        sev["TIME_HISTORICAL_ZONE"] = "info"
    if status != "ok":
        own = zone_readings(f.zone, w)

        def same(a, bb):
            return abs(a - bb) <= F(1, 10**9)

        if status == "ambiguous":
            own_are = own is not None and own[0] == "twice" and same(own[1], cands[0]) and same(own[2], cands[1])
        else:
            own_are = own is not None and own[0] == "none" and same(own[1], gap[1]) and same(own[2], gap[2])
        junction = any(r["hit"] == "inside" for r in recs) and not own_are

        def R_of(r):
            if r["kind"] == "legal":
                return TNAME[terr]
            if r["kind"] == "lmt":
                return "the birthplace's mean time"
            return f"the offset {tz} gives"

        if own is None or own[0] == "one":
            Zc = "did not change then" if status == "nonexistent" else "showed it once"
        elif own[0] == "twice":
            Zc = f"showed it twice, at {Fm(own[1])} and then at {Fm(own[2])}"
        else:
            Zc = "jumped from {} to {}".format(*jump2(own[3], own[1], own[2]))

        def K():
            ks = []
            for r in sorted(recs, key=lambda r: r["u"]):
                if r["hit"] is None:
                    return ""
                g = g_at(terr, r["u"])
                ks.append(("local mean time", Fm(b)) if g is None else (TNAME[terr], Fm(g)))
            (d1, k1), (d2, k2) = ks
            if (d1, k1) == (d2, k2):
                return f", and in {NAME[terr]} the clocks stayed on {d1} ({k1})"
            return f", and in {NAME[terr]} the clocks went from {d1} ({k1}) to {d2} ({k2})"

        code = "TIME_NONEXISTENT" if status == "nonexistent" else "TIME_AMBIGUOUS"
        if status == "nonexistent":
            A, Bj = jump2(gap[3], gap[1], gap[2])
            rb = next(r for r in recs if r["c"] == gap[1])
            ra = next(r for r in recs if r["c"] == gap[2])
            m = (f"This local time did not occur on {date} under the readings applied here ({R_of(rb)} {Fm(gap[1])} until {A}, then {R_of(ra)} {Fm(gap[2])} from {Bj}); the clocks of {tz} {Zc}{K()}."
                 if junction else f"This local time did not occur in {tz} on {date} (clocks jumped from {A} to {Bj})")
            # §4.3: the transition is the first integer ms of the new offset (the legal start 00:00Z − 4λ is fractional)
            T = gap[3] if F(gap[3]).denominator == 1 else ceil_ms(gap[3])
            out["gap"] = {"offsetBefore": num(gap[1]), "offsetAfter": num(gap[2]), "transitionUtcIso": iso(T),
                          "wallBeforeExact": iso(gap[3] + gap[1] * 60000)[:-1],
                          "wallBefore": clock_at(gap[3], gap[1]), "wallAfter": clock_at(gap[3], gap[2])}
        else:
            m = (f"This local time occurred twice on {date} under the readings applied here: " + ", or ".join(f"{Fm(r['c'])} ({utc_text(w - r['c'] * 60000)}), {R_of(r)}" for r in recs) + f"; the clocks of {tz} {Zc}{K()}."
                 if junction else f"This local time occurred twice in {tz} on {date}: " + " or ".join(f"{Fm(c)} ({utc_text(w - c * 60000)})" for c in cands))
            out["gap"] = None
        codes.append(code)
        msg[code] = m
        sev[code] = "warning"
        out["candidates"] = [{"offsetMinutes": num(c), "utcIso": iso(w - c * 60000)} for c in cands]
    if chosen is None:
        out.update({"offsetMinutes": None, "meanTime": None})
        tn = None if terr is None else unresolved_note(recs, cands, terr, w, b, f0)
        if tn is not None:
            codes.append("TIME_TERRITORY_LEGAL_TIME")
            msg[tn[0]], data[tn[0]], sev[tn[0]] = tn[1], tn[2], tn[3]
    else:
        r = next(r for r in recs if r["c"] == chosen)
        o = chosen
        others = [c for c in cands if c != o]
        src = {"legal": "territoryLegal", "lmt": "birthplaceLmt", "zoneLmt": "iana-zoneLmt" if status == "ok" else "iana-choice",
               "zone": "iana" if status == "ok" else "iana-choice"}[r["kind"]]
        out.update({"offsetMinutes": num(o), "utcIso": iso(w - o * 60000), "offsetSource": src, "lmtEra": r["kind"] in ("lmt", "zoneLmt")})
        mt = None
        if r["kind"] != "legal" and r["abbr"] == "PMT":
            mt = {"abbr": "PMT", "zoneOffsetMinutes": num(r["zo"]), "birthplaceLmtMinutes": num(b),
                  "applied": "birthplaceLmt" if r["kind"] == "lmt" else "zone", "legalId": None if r["hit"] == "inside" else "FR-1891"}
        out["meanTime"] = mt
        if r["kind"] == "lmt":
            codes.append("TIME_LMT_BIRTHPLACE")
            msg["TIME_LMT_BIRTHPLACE"] = f"Local Mean Time of birthplace used ({Fm(o)}) instead of the zone's {r['abbr']} ({Fm(r['zo'])})"
            data["TIME_LMT_BIRTHPLACE"] = {"offsetMinutes": num(o), "zoneLmtMinutes": num(r["zo"]), "zoneAbbr": r["abbr"]}
            sev["TIME_LMT_BIRTHPLACE"] = "info"
        elif r["kind"] == "zoneLmt":
            codes.append("TIME_LMT_ZONE")
            if r["abbr"] == "GMT" and r["hit"] == "inside":
                t = f"Zone GMT {Fm(o)} used (the offset {tz} gives, not the birthplace's mean time)"
            elif r["abbr"] == "LMT":
                t = f"Zone Local Mean Time {Fm(o)} used (reference city of {tz}, not the birthplace)"
            else:
                t = f"Zone {r['abbr']} {Fm(o)} used (a city's mean time kept by {tz}, not the birthplace's)"
            msg["TIME_LMT_ZONE"] = t
            data["TIME_LMT_ZONE"] = {"offsetMinutes": num(o), "zoneAbbr": r["abbr"]}
            sev["TIME_LMT_ZONE"] = "info"
        if r["kind"] == "zone" and r["abbr"] in LEGAL_ROWS and r["hit"] != "inside":
            lid, lname, lterr, ls, le, lact = LEGAL_ROWS[r["abbr"]]
            out["meanTime"] = {"abbr": r["abbr"], "zoneOffsetMinutes": num(r["zo"]), "birthplaceLmtMinutes": num(b), "applied": "zone", "legalId": lid}
            codes.append("TIME_LEGAL_MEAN_TIME")
            sev["TIME_LEGAL_MEAN_TIME"] = "info"
            msg["TIME_LEGAL_MEAN_TIME"] = f"{lname} ({r['abbr']} {Fm(r['zo'])}) used: the legal time of {lterr} from {ls} to {le} ({lact}). Birthplace mean time would be {Fm(b)}."
            data["TIME_LEGAL_MEAN_TIME"] = {"legalId": lid, "abbr": r["abbr"], "offsetMinutes": num(r["zo"]), "birthplaceLmtMinutes": num(b)}
        tn = None if terr is None else resolved_note(r, o, others, terr, tz, w, b, f0)
        if tn is not None:
            codes.append("TIME_TERRITORY_LEGAL_TIME")
            msg[tn[0]], data[tn[0]], sev[tn[0]] = tn[1], tn[2], tn[3]
    out.update({"warningCodes": codes, "message": msg, "data": data, "severity": sev})
    return out, cands


def norm(x):
    return json.loads(json.dumps(x))


def expected_of(v):
    """(expected, choices) of a vector: the unresolved record and, for a gap or overlap, one record per candidate."""
    out, cands = resolve(v)
    choices = None
    if out["status"] != "ok":
        choices = []
        for c in cands:
            e, _ = resolve(v, choice=c)
            e.pop("candidates", None)
            e.pop("gap", None)
            choices.append({"offsetChoice": num(c), "expected": e})
    return norm(out), None if choices is None else norm(choices)


# ======================================================================================================================
# The vectors: id, place, zone entered, wall time, settings, rule (E4b-LM10-05, -06 and -22 in the 3 km band included)
# ======================================================================================================================
VECTORS = [
    ("E4b-LM10-01", "Strasbourg", "Europe/Paris", "1900-06-01T12:00:00", None),
    ("E4b-LM10-02", "Metz", "Europe/Paris", "1892-06-01T12:00:00", None),
    ("E4b-LM10-03", "Strasbourg", "Europe/Paris", "1912-06-01T12:00:00", None),
    ("E4b-LM10-04", "Strasbourg", "Europe/Paris", "1916-07-01T12:00:00", None),
    ("E4b-LM10-05", "Border point", "Europe/Paris", "1900-06-01T12:00:00", None),
    ("E4b-LM10-06", "Border point", "Europe/Paris", "1892-06-01T12:00:00", None),
    ("E4b-LM10-07", "Belfast", "Europe/London", "1900-06-01T12:00:00", None),
    ("E4b-LM10-08", "Lisburn", "GB", "1900-06-01T12:00:00", None),
    ("E4b-LM10-09", "Belfast", "Europe/Belfast", "1900-06-01T12:00:00", None),
    ("E4b-LM10-10", "Belfast", "Europe/London", "1870-06-01T12:00:00", None),
    ("E4b-LM10-11", "Derry", "Europe/London", "1875-06-01T12:00:00", None),
    ("E4b-LM10-12", "Belfast", "Europe/London", "1847-11-30T23:50:00", None),
    ("E4b-LM10-13", "Belfast", "Europe/Belfast", "1870-06-01T12:00:00", None),
    ("E4b-LM10-14", "Belfast", "Europe/London", "1870-06-01T12:00:00", {"core.time.lmtPolicy": "zoneLmt"}),
    ("E4b-LM10-15", "Belfast", "Europe/London", "1880-08-02T00:10:00", None),
    ("E4b-LM10-16", "Strasbourg", "Europe/Paris", "1911-03-11T00:10:00", None),
    ("E4b-LM10-17", "Strasbourg", "Europe/Paris", "1916-06-14T23:30:00", None),
    ("E4b-LM10-18", "Strasbourg", "Europe/Paris", "1916-10-01T23:30:00", None),
    ("E4b-LM10-19", "Tralee", "Europe/London", "1880-08-01T23:50:00", None),
    ("E4b-LM10-20", "Tralee", "Europe/London", "1880-08-02T00:20:00", None),
    ("E4b-LM10-21", "Belfast", "Europe/London", "1916-10-01T02:30:00", None),
    ("E4b-LM10-22", "Border point", "Europe/Paris", "1891-03-16T00:08:00", None),
    ("E4b-LM10-23", "Belfast", "Europe/London", "1847-12-01T00:00:30", {"core.time.lmtPolicy": "zoneLmt"}),
    ("E4b-LM10-24", "Strasbourg", "Europe/Paris", "1911-03-10T23:55:00", None),
    ("E4b-LM10-25", "Belfast", "Europe/London", "1916-05-21T02:30:00", None),
    ("E4b-LM10-26", "Strasbourg", "Europe/Paris", "1916-04-30T23:30:00", None),
    ("E4b-LM10-27", "Strasbourg", "Europe/Paris", "1893-03-31T23:50:00", None),
    ("E4b-LM10-28", "Strasbourg", "Europe/Paris", "1916-10-01T00:30:00", None),
    ("E4b-LM10-29", "Strasbourg", "Europe/Paris", "1917-09-17T02:30:00", None),
    ("E4b-LM10-30", "Belfast", "Europe/London", "1916-10-01T02:40:00", None),
    ("E4b-LM10-31", "Belfast", "Europe/London", "1916-10-01T03:00:00", None),
    ("E4b-R3-01", "Belfast", "Europe/London", "1900-06-01T12:00:00", None),
    ("E4b-R3-02", "Derry", "Europe/London", "1890-06-01T12:00:00", None),
    ("E4b-R3-03", "Cork", "Europe/London", "1905-06-01T12:00:00", None),
    ("E4b-R3-04", "Cork", "Europe/Dublin", "1905-06-01T12:00:00", None),
    ("E4b-R3-05", "Dublin", "GB-Eire", "1912-06-01T12:00:00", None),
    ("E4b-R3-06", "Belfast", "Europe/Belfast", "1912-06-01T12:00:00", None),
    ("E4b-R3-07", "Belfast", "Europe/London", "1916-09-30T12:00:00", None),
    ("E4b-R3-08", "Belfast", "Europe/London", "1916-10-02T12:00:00", None),
    ("E4b-R3-09", "Belfast", "Europe/London", "1900-06-01T12:00:00", {"core.time.lmtPolicy": "zoneLmt"}),
    ("E4b-R3-10", "Belfast", "Europe/London", "1880-08-02T00:00:30", None),
    ("E4b-R3-11", "Belfast", "Europe/London", "1916-05-21T02:30:00", None),
    ("E4b-R3-12", "Strasbourg", "Europe/Paris", "1900-06-01T12:00:00", None),
    ("E4b-R3-13", "Metz", "Europe/Paris", "1917-07-01T12:00:00", None),
    ("E4b-R3-14", "Colmar", "Europe/Paris", "1893-03-31T12:00:00", None),
    ("E4b-R3-15", "Colmar", "Europe/Paris", "1893-04-01T12:00:00", None),
    ("E4b-R3-16", "Colmar", "Europe/Paris", "1893-03-31T23:45:00", None),
    ("E4b-R3-17", "Strasbourg", "Europe/Paris", "1911-03-11T00:10:00", None),
    ("E4b-R3-18", "Strasbourg", "Europe/Paris", "1918-11-11T11:30:00", None),
    ("E4b-R3-19", "Holyhead", "Europe/London", "1900-06-01T12:00:00", None),
    ("E4b-R3-20", "Stranraer", "Europe/London", "1900-06-01T12:00:00", None),
    ("E4b-R3-21", "Douglas", "Europe/Isle_of_Man", "1900-06-01T12:00:00", None),
    ("E4b-R3-22", "Nancy", "Europe/Paris", "1900-06-01T12:00:00", None),
    ("E4b-R3-23", "Basel", "Europe/Zurich", "1900-06-01T12:00:00", None),
    ("E4b-R3-24", "Saarbrücken", "Europe/Berlin", "1900-06-01T12:00:00", None),
    ("E4b-R3-25", "Bangor", "Europe/London", "1900-06-01T12:00:00", None),
    ("E4b-R3-26", "Colmar", "Europe/Paris", "1893-04-01T00:15:00", None),
    ("E4b-R3-27", "Metz", "Europe/Paris", "1917-03-24T23:30:00", None),
    # Europe/Dublin's own vectors (fix of 2026-12-08: R8 at every Irish birthplace, also under Europe/Dublin): LM-6
    # DMT (unchanged), LM-5 the LMT era before 1880 (unchanged), LM-7 the gap at the end of the LMT era (moved by R8)
    ("E4b-LM6-03", "Cork", "Europe/Dublin", "1900-06-01T12:00:00", None),
    ("E4b-LM6-04", "Cork", "Europe/Dublin", "1870-06-01T12:00:00", None),
    ("E4b-LM7-02", "Cork", "Europe/Dublin", "1880-08-01T23:55:00", None),
]
# Orchestrator ruling R8 (2026-12-08): Ireland's legal time begins at 00:00 of the birthplace's mean time on 1880-08-02.
# Each: id, place, zone entered, wall time, settings, the vector's rule (in full), its sources.
RULE_R8 = 'astro-core §4.4 LM-10 "Applied legal time" (orchestrator ruling R8, 2026-12-08): '
RULE_R8_DUBLIN = ('astro-core §4.4 LM-10 "Every Irish birthplace" (orchestrator ruling R8 at every Irish birthplace, fix of '
                  '2026-12-08), LM-3 step 3, LM-5, §4.3: ')
SRC_R8 = ["TZ-MAIN", "TZ-BZ", "GN", "IE-1880"]
SRC_DUBLIN = ["TZ-MAIN", "GN", "IE-1880"]
R8_VECTORS = [
    ("E4b-R8-01", "Belfast", "Europe/London", "1880-08-01T23:59:00", None,
     RULE_R8 + "Ireland 1880-08-02 at Belfast (5.92541° W): DMT begins at 00:00 of Belfast's mean time "
     "(00:23:42.0984Z, first ms .099), and DMT is behind it, so the wall times 1880-08-01 23:58:21.099 … 23:59:59.999 "
     "occurred twice", SRC_R8),
    ("E4b-R8-02", "Derry", "Europe/London", "1880-08-02T00:02:00", None,
     RULE_R8 + "Ireland 1880-08-02 at Derry (7.30934° W): DMT begins at 00:00 of Derry's mean time (00:29:14.2416Z, "
     "first ms .242), and DMT is ahead of it, so the wall times 1880-08-02 00:00:00 … 00:03:53.241 did not occur", SRC_R8),
    ("E4b-R8-03", "Belfast", "Europe/London", "1880-08-02T00:10:00", {"core.time.lmtPolicy": "zoneLmt"},
     RULE_R8 + "Ireland 1880-08-02 at Belfast under zoneLmt: the law's start is the same instant under either policy; "
     "before it the zone's GMT is kept, so the change GMT to DMT repeats the wall times 1880-08-01 23:58:21.099 … "
     "1880-08-02 00:23:42.098", SRC_R8),
    ("E4b-R8-04", "Belfast", "Europe/London", "1880-08-02T00:00:00", None,
     RULE_R8 + "Ireland 1880-08-02 at Belfast, 00:00:00 itself: read once, on DMT (00:25:21Z, after Belfast's start "
     "00:23:42.0984Z). The zone's own reading (Belfast's mean time, then GMT from that same instant) skips from "
     "00:00:00 to 00:23:42, and 00:00:00 is the first wall time of that gap, so both of its sides are offered (fix of "
     "2026-12-08: with the start fractional, the first wall time was not found in the gap and nothing was offered)",
     SRC_R8),
    ("E4b-R8-05", "Derry", "Europe/London", "1880-08-02T00:00:00", None,
     RULE_R8 + "Ireland 1880-08-02 at Derry, 00:00:00 itself: the first wall time of Derry's gap (00:00:00 … "
     "00:03:53.241), so nonexistent, and the zone's own reading (Derry's mean time, then GMT) is offered on both sides "
     "(fix of 2026-12-08, as E4b-R8-04)", SRC_R8),
    ("E4b-R8-06", "Tralee", "Europe/Dublin", "1880-08-01T23:50:00", None,
     RULE_R8_DUBLIN + "Tralee (9.70264° W) under Europe/Dublin: the zone's LMT line goes on until 00:00 of Tralee's "
     "mean time on 1880-08-02 (00:38:48.6336Z), so 23:50 on 08-01 is read once, on Tralee's mean time, as under "
     "Europe/London (E4b-LM10-19). Before: a gap 23:46:32 … 00:00:00 at Dublin's mean midnight, 00:25:21Z", SRC_DUBLIN),
    ("E4b-R8-07", "Tralee", "Europe/Dublin", "1880-08-02T00:00:00", None,
     RULE_R8_DUBLIN + "Tralee under Europe/Dublin, 00:00:00: DMT (IE-1880) begins at Tralee's mean midnight and is "
     "ahead of Tralee's mean time, so the wall times 00:00:00 … 00:13:27.633 did not occur; the §4.3 message, as at "
     "the end of any zone's LMT era (no LM-10 territory)", SRC_DUBLIN),
    ("E4b-R8-08", "Tralee", "Europe/Dublin", "1880-08-02T00:05:00", None,
     RULE_R8_DUBLIN + "Tralee under Europe/Dublin, 00:05, in the same gap (E4b-R8-07). Before: read once on DMT, "
     "00:30:21Z", SRC_DUBLIN),
    ("E4b-R8-09", "Cork", "Europe/Dublin", "1880-08-01T23:50:00", None,
     RULE_R8_DUBLIN + "Cork (8.47061° W) under Europe/Dublin: the LMT era lasts until Cork's mean midnight "
     "(00:33:52.9464Z), so 23:50 on 08-01 is read on Cork's mean time", SRC_DUBLIN),
    ("E4b-R8-10", "Cork", "Europe/Dublin", "1880-08-02T00:00:00", None,
     RULE_R8_DUBLIN + "Cork under Europe/Dublin, 00:00:00: the first wall time of the gap 00:00:00 … 00:08:31.946 "
     "(DMT ahead of Cork's mean time)", SRC_DUBLIN),
    ("E4b-R8-11", "Cork", "Europe/Dublin", "1880-08-02T00:05:00", None,
     RULE_R8_DUBLIN + "Cork under Europe/Dublin, 00:05, in the same gap (E4b-R8-10)", SRC_DUBLIN),
    ("E4b-R8-12", "Newry", "Europe/London", "1880-08-02T00:00:10", None,
     'astro-core §4.4 LM-10 "Applied legal time" <D> (fix of 2026-12-08): Newry (6.33739° W), whose mean time '
     "(−0:25:20.974) is within 0.5 min of DMT: 00:00:10 is read once, on DMT. The zone's own reading skips from Newry's "
     "mean time to GMT at Newry's start, and only its GMT side is offered; the clause says no more, as Great Britain's "
     "GMT read 00:00:10 (at 00:00:10Z) and the jump was the zone reading's, not Great Britain's clocks'", SRC_R8),
    ("E4b-R8-13", "Dublin", "Eire", "1880-08-01T23:59:50", None,
     RULE_R8_DUBLIN + "Dublin (6.24889° W, GN; east of Dunsink's −0:25:21) under the link Eire: DMT begins at the "
     "birthplace's mean midnight (00:24:59.7336Z) and is behind its mean time, so the wall times 1880-08-01 23:59:38.734 "
     "… 23:59:59.999 occurred twice. Before: the overlap was 1880-08-02 00:00:00 … 00:00:21.266, at 00:25:21Z, and "
     "23:59:50 on 08-01 was read once", SRC_DUBLIN),
    ("E4b-R8-14", "Tralee", "Europe/Dublin", "1880-08-02T00:05:00", {"core.time.lmtPolicy": "zoneLmt"},
     RULE_R8_DUBLIN + "Tralee under Europe/Dublin and zoneLmt, 00:05: the zone's LMT line, −0:25:21, until Tralee's "
     "start (00:30:21Z is before it), so the zone's Local Mean Time with no gap (the same offset as DMT)", SRC_DUBLIN),
]


def input_of(name, tz, wall, settings):
    i = {"timeMode": "zone", "dateTime": wall, "place": place(name, tz)}
    if settings:
        i["settings"] = settings
    return i


def built():
    """{id: {"input", "expected", "choices"}} of every vector this generator builds."""
    out = {}
    for vid, name, tz, wall, settings, *_rest in VECTORS + R8_VECTORS:
        v = {"input": input_of(name, tz, wall, settings)}
        e, ch = expected_of(v)
        out[vid] = {"input": v["input"], "expected": e, "choices": ch}
    return out


# ======================================================================================================================
# Comparison with the fixture (restricted to the keys and codes each fixture vector lists, as every pass wrote them)
# ======================================================================================================================
def same(a, b, tol=1e-9):
    if isinstance(a, float) or isinstance(b, float):
        return isinstance(a, (int, float)) and isinstance(b, (int, float)) and not isinstance(a, bool) and not isinstance(b, bool) and abs(a - b) <= tol
    if isinstance(a, dict) and isinstance(b, dict):
        return a.keys() == b.keys() and all(same(a[k], b[k]) for k in a)
    if isinstance(a, list) and isinstance(b, list):
        return len(a) == len(b) and all(same(x, y) for x, y in zip(a, b))
    return a == b


def restrict(e, old):
    """e cut to the keys old lists, and in message/data/severity to the codes old lists."""
    out = {k: e.get(k) for k in old}
    for k in ("message", "data", "severity"):
        if isinstance(out.get(k), dict) and isinstance(old.get(k), dict):
            out[k] = {c: out[k].get(c) for c in old[k]}
    return out


def differences(fixture_vector, b):
    """Field paths where the fixture vector differs from the built one (restricted), [] when it matches."""
    bad = []
    fv = fixture_vector
    if not same(fv["input"], b["input"]):
        bad.append("input")
    for k, x in fv["expected"].items():
        if not same(restrict(b["expected"], fv["expected"])[k], x):
            bad.append("expected." + k)
    if not same(fv["expected"]["warningCodes"], b["expected"]["warningCodes"]):
        bad.append("expected.warningCodes")
    fc, bc = fv.get("choices") or [], b["choices"] or []
    if not fc:  # vectors written before the choices were recorded (E4b-LM10-23) list none
        pass
    elif len(fc) != len(bc):
        bad.append("choices (count)")
    else:
        for n, (x, y) in enumerate(zip(fc, bc)):
            if not same(x["offsetChoice"], y["offsetChoice"]):
                bad.append(f"choices[{n}].offsetChoice")
            for k, val in x["expected"].items():
                if not same(restrict(y["expected"], x["expected"])[k], val):
                    bad.append(f"choices[{n}].expected.{k}")
    return sorted(set(bad))


def check(fixture_path=FIXTURE):
    """{id: [differing fields]} for every vector that differs, plus ids missing on either side."""
    with open(fixture_path, encoding="utf-8") as f:
        fx = {v["id"]: v for v in json.load(f)["vectors"]}
    mine = built()
    out = {}
    for vid, b in mine.items():
        if vid not in fx:
            out[vid] = ["missing from the fixture"]
            continue
        d = differences(fx[vid], b)
        if d:
            out[vid] = d
    for vid in fx:
        if (vid.startswith("E4b-LM10-") or vid.startswith("E4b-R3-") or vid.startswith("E4b-R8-")) and vid not in mine:
            out[vid] = ["not built by this generator"]
    return out


# ======================================================================================================================
# write: regenerate the territory vectors of a fixture (a changed vector keeps the old values in 'beforeRuling8')
# ======================================================================================================================
HOW_R8 = (" Orchestrator ruling R8 (2026-12-08; oracle/tools/e4b_territory.py): Ireland's legal time begins at 00:00 of the"
          " birthplace's mean time on 1880-08-02 (1880-08-02T00:00Z - 4 x lon; TZ-BZ Europe/Belfast `LMT 1880 Aug 2`), as"
          " Alsace-Moselle's does on 1893-04-01; before, 00:25:21Z (Dublin's mean midnight) for the island.")
HOW_R8_DUBLIN = (" R8 at every Irish birthplace (fix of 2026-12-08; oracle/tools/e4b_territory.py): inside Ireland's ring"
                 " Europe/Dublin's LMT line ends and its DMT line (IE-1880) begins at 00:00 of 1880-08-02 at the"
                 " birthplace's mean time (1880-08-02T00:00Z - 4 x lon), as Ireland's legal time does under"
                 " Europe/London; before, at zdump's first DMT line, 00:25:21Z.")
RULE_CHANGED = {  # the rule texts of the vectors R8 changes (the old text is kept in 'beforeRuling8')
    "E4b-LM10-19": RULE_R8 + "Ireland 1880-08-02 at Tralee (9.70264° W): DMT begins at 00:00 of Tralee's mean time "
                   "(00:38:48.634Z), so 1880-08-01 23:50 is read once, on the birthplace's mean time (the pre-legal info)",
    "E4b-R3-10": RULE_R8 + "Ireland 1880-08-02 at Belfast: 00:00:30 is after Belfast's mean midnight (00:23:42.0984Z) "
                 "and is read once, on DMT; the zone's own reading (the birthplace's mean time, then GMT from the same "
                 "instant) is a gap, offered on both sides",
    "E4b-LM7-02": RULE_R8_DUBLIN + "Cork (8.47061° W) under Europe/Dublin, 1880-08-01 23:55: the LMT era lasts until "
                  "Cork's mean midnight (00:33:52.9464Z), so the wall time is read once, on Cork's mean time; the gap "
                  "at the end of the LMT era is now 1880-08-02 00:00:00 … 00:08:31.946 (E4b-R8-10)",
}
HOW_CHANGED = {  # the 'how' of a vector whose old text no longer holds (the old text is kept in 'beforeRuling8')
    "E4b-LM7-02": "T = the first instant of DMT at the birthplace: inside Ireland 00:00 of 1880-08-02 at the "
                  "birthplace's mean time, 1880-08-02T00:00Z - 4 x lon (R8 at every Irish birthplace); elsewhere "
                  "zdump's first DMT line. Before T the default policy applies the birthplace LMT 4 x lon; from T the "
                  "legal zone offset. Exact arithmetic; generated by oracle/tools/e4b_territory.py.",
}
COMMENT_R8 = (" 'beforeRuling8' records what the vectors gave before orchestrator ruling R8 (2026-12-08: Ireland's legal"
              " time begins at 00:00 of the birthplace's mean time on 1880-08-02, as Alsace-Moselle's does on 1893-04-01;"
              " only the fields that changed; none asserted). The territory vectors (E4b-LM10-*, E4b-R3-*, E4b-R8-*; the"
              " 3 km band's E4b-LM10-05, -06, -22 too) are rebuilt by oracle/tools/e4b_territory.py from frozen zdump -v"
              " lines, GeoNames rows and the statutes, and compared by oracle/tests/test_timeinput_e4b_territory.py.")
COMMENT_R8_DUBLIN = (" The generator also rebuilds the Europe/Dublin vectors E4b-LM6-03, E4b-LM6-04 and E4b-LM7-02 (R8 at every"
                     " Irish birthplace, fix of 2026-12-08: inside Ireland Europe/Dublin's DMT begins at the birthplace's"
                     " own mean midnight; E4b-LM7-02's 'beforeRuling8' records the gap at 00:25:21Z it replaced).")


def _diff(old, new):
    d = {}
    for k in sorted(set(old) | set(new)):
        if same(old.get(k), new.get(k)):
            continue
        if isinstance(old.get(k), dict) and isinstance(new.get(k), dict) and k in ("message", "data", "severity"):
            d[k] = {c: old[k].get(c) for c in sorted(set(old[k]) | set(new[k])) if not same(old[k].get(c), new[k].get(c))}
        else:
            d[k] = old.get(k)
    return d


def tz_of(v):
    return v["input"]["place"]["tz"]


def write(src, dst):
    with open(src, encoding="utf-8") as f:
        fx = json.load(f)
    mine = built()
    by_id = {v["id"]: v for v in fx["vectors"]}
    changed = []
    for vid, b in mine.items():
        v = by_id.get(vid)
        if v is None:
            continue
        if not differences(v, b):
            continue
        old = v["expected"]
        status_ok = b["expected"]["status"] == "ok"
        keep = set(old) | ({"offsetSource", "lmtEra", "utcIso"} if status_ok else {"candidates", "gap"})
        keep -= {"candidates", "gap"} if status_ok else {"utcIso", "offsetSource", "lmtEra"}
        exp = {k: b["expected"][k] for k in b["expected"] if k in keep or k in ("status", "offsetMinutes", "warningCodes", "message", "data", "severity", "meanTime")}
        before = _diff(old, exp)
        had = bool(v.get("choices"))
        if had and not same(v["choices"], b["choices"] or []):
            before["choices"] = v["choices"]
        if vid in RULE_CHANGED:
            before["rule"] = v["rule"]
            v["rule"] = RULE_CHANGED[vid]
        if vid in HOW_CHANGED:
            before["how"] = v["how"]
            v["how"] = HOW_CHANGED[vid]
        else:
            v["how"] = v["how"] + (HOW_R8_DUBLIN if tz_of(v).lower() in DUBLIN_FAMILY else HOW_R8)
        v["beforeRuling8"] = before
        v["expected"] = exp
        if b["choices"] and (had or b["expected"]["status"] != old["status"]):
            v["choices"] = b["choices"]
        elif not b["choices"]:
            v.pop("choices", None)
        changed.append(vid)
    for vid, text in RULE_CHANGED.items():  # a corrected rule text of a vector R8 changed earlier
        v = by_id.get(vid)
        if v is not None and "beforeRuling8" in v and v["rule"] != text:
            v["rule"] = text
    for vid, name, tz, wall, settings, rule, source in R8_VECTORS:
        b = mine[vid]
        v = {"id": vid, "rule": rule, "kind": "resolveTime", "input": b["input"], "expected": b["expected"]}
        if b["choices"]:
            v["choices"] = b["choices"]
        v["tolerance"] = {"offsetMinutes": 1e-9, "utcMs": 1}
        v["source"] = source
        v["how"] = ("Place: GeoNames cities15000 (module docstring of oracle/tools/e4b_territory.py)."
                    + (HOW_R8_DUBLIN if tz.lower() in DUBLIN_FAMILY else HOW_R8))
        if vid in by_id:
            by_id[vid].update(v)
            if not b["choices"]:
                by_id[vid].pop("choices", None)
        else:
            fx["vectors"].append(v)
    if COMMENT_R8 not in fx["$comment"]:
        fx["$comment"] += COMMENT_R8
    if COMMENT_R8_DUBLIN not in fx["$comment"]:
        fx["$comment"] += COMMENT_R8_DUBLIN
    with open(dst, "w", encoding="utf-8") as f:
        json.dump(fx, f, ensure_ascii=False, indent=1)
        f.write("\n")
    return changed


def main(argv):
    if len(argv) >= 2 and argv[1] == "zdump":
        live = zdump_live()
        if live is None:
            print("zdump is not installed", file=sys.stderr)
            return 1
        print("\n".join(live))
        return 0
    if len(argv) >= 2 and argv[1] == "check":
        bad = check(argv[2] if len(argv) > 2 else FIXTURE)
        for vid, d in sorted(bad.items()):
            print(vid, d)
        print("territory vectors: %d built, %d differ" % (len(VECTORS) + len(R8_VECTORS), len(bad)))
        return 1 if bad else 0
    if len(argv) == 4 and argv[1] == "write":
        print("changed:", ", ".join(write(argv[2], argv[3])))
        return 0
    print(__doc__)
    return 2


if __name__ == "__main__":
    sys.exit(main(sys.argv))
