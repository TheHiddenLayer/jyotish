"""Independent reference implementation of the nakshatra dashas (N-version oracle).

Written ONLY from docs/spec/dashas.md, docs/spec/astro-core.md and the
"Cross-check canonical dump" section of docs/ARCHITECTURE.md.  It deliberately
imports no other oracle module so that it stays independent.

Implemented (spec DEFAULT settings unless a keyword argument overrides them):
  * Vimshottari  (dashas.md §2)  - vimshottari(case) gives the 2-level dump list,
                                   vimshottari_levels(case, depth) any depth 1..6,
                                   vimshottari_running(case, jd, depth) lazy path lookup.
  * Yogini       (dashas.md §3)  - yogini(case, levels=3)
  * Ashtottari   (dashas.md §4)  - ashtottari(case, levels=3), ashtottari_applicable(...)

All instants are Julian Days in UT (dashas.md §0.2 "Time base").
"""

import math
import os

import swisseph as swe

# ---------------------------------------------------------------------------
# Ephemeris access (astro-core §1.1-§1.3, §2.1-§2.3, §3.2)
# ---------------------------------------------------------------------------

_HERE = os.path.dirname(os.path.abspath(__file__))
EPHE_PATH = os.path.normpath(os.path.join(_HERE, "..", "..", "resources", "ephe"))

# astro-core §1.2: SEFLG_SWIEPH | SEFLG_SPEED | SEFLG_SIDEREAL
FLAGS_SID = swe.FLG_SWIEPH | swe.FLG_SPEED | swe.FLG_SIDEREAL

# astro-core §1.3: usable JD_UT range of the shipped SE files
JD_MIN_USABLE = 2378496.548
JD_MAX_USABLE = 2597641.493


class EphemerisError(Exception):
    """astro-core §1.3: never fall back to Moshier silently."""


def _init_ephemeris():
    # astro-core §1.1: set path and sidereal mode before every chart computation.
    # Default ayanamsa = LAHIRI (astro-core §2.3), t0/ayan_t0 = 0 (predefined mode).
    swe.set_ephe_path(EPHE_PATH)
    swe.set_sid_mode(swe.SIDM_LAHIRI, 0, 0)


def _check_range(jd_ut):
    # astro-core §1.3: every SE call must lie inside the usable file range.
    if not (JD_MIN_USABLE <= jd_ut <= JD_MAX_USABLE):
        raise EphemerisError("JD_UT %r outside usable SE range" % jd_ut)


def sidereal_body(jd_ut, body):
    """Sidereal (lon, lat, speed) of an SE body; astro-core §1.2, §1.3, §2.1."""
    _init_ephemeris()
    _check_range(jd_ut)
    xx, retflag = swe.calc_ut(jd_ut, body, FLAGS_SID)
    if retflag < 0:
        raise EphemerisError("calc_ut failed")
    if (retflag & swe.FLG_SWIEPH) == 0:
        raise EphemerisError("Swiss Ephemeris file not used (flag %d)" % retflag)
    return norm(xx[0]), xx[1], xx[3]


def moon_longitude(jd_ut):
    """Sidereal apparent geocentric Moon longitude, astro-core §2.1 (dashas.md intro)."""
    return sidereal_body(jd_ut, swe.MOON)[0]


def ascendant_longitude(jd_ut, lat, lon):
    """Sidereal Lagna, astro-core §1.2 houses_ex(..., SEFLG_SIDEREAL).

    The Ascendant does not depend on the house system; 'E' (equal) is used so the
    call cannot fail at high latitude.
    """
    _init_ephemeris()
    _check_range(jd_ut)
    _cusps, ascmc = swe.houses_ex(jd_ut, lat, lon, b"E", swe.FLG_SIDEREAL)
    return norm(ascmc[0])


# ---------------------------------------------------------------------------
# Numeric conventions (dashas.md §0.2, astro-core §1.4)
# ---------------------------------------------------------------------------

def norm(x):
    """astro-core §1.4: map any real to [0, 360) with the r >= 360 guard."""
    r = math.fmod(x, 360.0)
    if r < 0:
        r = r + 360.0
    if r >= 360.0:
        r = r - 360.0
    return r


def signed_diff(a, b):
    """astro-core §1.4: signedDiff(a, b) in [-180, 180)."""
    return norm(a - b + 180.0) - 180.0


def sign_index(lon):
    """astro-core §1.4: boundary belongs to the later sign."""
    return int(math.floor(norm(lon) / 30.0))


def nakshatra_frac(lon):
    """dashas.md §0.2: exact-first nakshatra index and elapsed fraction (no epsilon).

    q = norm(lon) * 27 / 360 (multiply FIRST), nak = floor(q), frac = q - nak.
    """
    q = norm(lon) * 27 / 360
    nak = int(math.floor(q))
    if nak > 26:  # defensive, per spec
        nak = 26
    frac = q - nak
    return nak, frac


# ---------------------------------------------------------------------------
# Year length (dashas.md §1.2) and generation horizon (§1.5)
# ---------------------------------------------------------------------------

YEAR_DAYS = {
    "sidereal": 365.256363004,  # DEFAULT
    "julian": 365.25,
    "gregorian": 365.2425,
    "tropical": 365.24219,
    "savana": 360.0,
}
DEFAULT_YEAR_LENGTH = "sidereal"
DEFAULT_MAX_AGE_YEARS = 120


def year_days(year_length=DEFAULT_YEAR_LENGTH, custom_year_days=365.256363004):
    """dashas.md §1.2 (trueSolarSidereal is not implemented by this oracle)."""
    if year_length == "custom":
        return float(custom_year_days)
    if year_length not in YEAR_DAYS:
        raise ValueError("unsupported year length %r" % year_length)
    return YEAR_DAYS[year_length]


# ---------------------------------------------------------------------------
# Common machinery (dashas.md §1.1 proportional subdivision)
# ---------------------------------------------------------------------------

def subdivide(p_start, p_end, order, years, total, first_key):
    """dashas.md §1.1: children of one period.

    Boundary i = parentStart + D * cum / total with an integer cumulative sum;
    last child's end is exactly parent end.  Returns [(key, start, end), ...].
    """
    n = len(order)
    k0 = order.index(first_key)
    D = p_end - p_start
    cum = 0
    out = []
    for i in range(n):
        r = order[(k0 + i) % n]
        s = p_start + D * cum / total
        cum += years[r]
        e = p_end if i == n - 1 else p_start + D * cum / total
        out.append((r, s, e))
    return out


def subdivide_equal(p_start, p_end, order, first_key):
    """dashas.md §3 yogini.subdivision = "equal": boundaries parentStart + D*i/8."""
    n = len(order)
    k0 = order.index(first_key)
    D = p_end - p_start
    out = []
    for i in range(n):
        r = order[(k0 + i) % n]
        s = p_start + D * i / n
        e = p_end if i == n - 1 else p_start + D * (i + 1) / n
        out.append((r, s, e))
    return out


def _mahadashas(jd_birth, first, elapsed, order, years, yd, max_age_years):
    """dashas.md §1.4 + §1.5 + §2.2: MD list from the nominal start of the first MD.

    t = jdBirth - (elapsed * years) * yd   (V-23(e): evaluate left to right)
    Generate until a period's end offset in years from birth >= maxAge (§1.5, Review log C1: the stop test
    is on the running years sum start_y + sum(years), start_y = -(elapsed * years[first]), never on the
    float JD sum).
    """
    t = jd_birth - elapsed * years[first] * yd
    ty = -(elapsed * years[first])
    k0 = order.index(first)
    mds = []
    i = 0
    while True:
        lord = order[(k0 + i) % len(order)]
        end = t + years[lord] * yd
        mds.append((lord, t, end))
        t = end
        ty = ty + years[lord]
        i += 1
        if ty >= max_age_years:
            break
    return mds


def _tree(key, start, end, depth, child_fn):
    """Recursive period tree; child_fn(key, start, end) -> [(key, s, e)]."""
    node = {"lord": key, "start_jd": start, "end_jd": end}
    if depth > 1:
        node["sub"] = [_tree(k, s, e, depth - 1, child_fn) for (k, s, e) in child_fn(key, start, end)]
    return node


# ---------------------------------------------------------------------------
# Moon-ingress time method (dashas.md §1.3, balanceMethod = "time"; NOT default)
# ---------------------------------------------------------------------------

def _moon_cross(target, t0):
    """dashas.md §1.3: Newton on signedDiff(lambda_MO(t), target) / speed, |dt| < 1e-10 d."""
    # NOTE: 1e-10 d is below the float64 resolution of a JD near 2.4e6 (ulp ~4.7e-10 d), so the
    # iteration is also stopped once the correction is within one ulp of t (it can only oscillate
    # between neighbouring representable instants from there).  Recorded as a spec ambiguity.
    t = t0
    for _ in range(100):
        lon, _lat, spd = sidereal_body(t, swe.MOON)
        dt = signed_diff(lon, target) / spd
        t_new = t - dt
        if abs(dt) < 1e-10 or abs(dt) <= math.ulp(t) or t_new == t:
            return t_new
        t = t_new
    raise RuntimeError("Moon crossing did not converge")


def time_elapsed(jd_birth, nak):
    """dashas.md §1.3 `time` algorithm: (birth - ingress) / (egress - ingress)."""
    ingress = _moon_cross(nak * 40 / 3, jd_birth - 0.5)
    egress = _moon_cross(((nak + 1) % 27) * 40 / 3, jd_birth + 0.5)
    return (jd_birth - ingress) / (egress - ingress), ingress, egress


# ---------------------------------------------------------------------------
# Vimshottari (dashas.md §2)
# ---------------------------------------------------------------------------

# dashas.md §2.1: rotation starting at Ashwini.  Codes follow the ARCHITECTURE dump ("Su".."Ke").
VIM_ORDER = ["Ke", "Ve", "Su", "Mo", "Ma", "Ra", "Ju", "Sa", "Me"]
VIM_YEARS = {"Ke": 7, "Ve": 20, "Su": 6, "Mo": 10, "Ma": 7, "Ra": 18, "Ju": 16, "Sa": 19, "Me": 17}
VIM_TOTAL = 120


def vim_lord_of_nak(nak):
    """dashas.md §2.1: lordOfNak(nak) = VIM_ORDER[nak mod 9]."""
    return VIM_ORDER[nak % 9]


def vimshottari_seed(lam, jd_birth=None, balance_method="longitude", start_star=1):
    """dashas.md §2.2 first half: (L0, elapsed, balanceYears, nak, frac)."""
    nak, frac = nakshatra_frac(lam)
    if balance_method == "time":
        elapsed = time_elapsed(jd_birth, nak)[0]
    else:
        elapsed = frac
    star_nak = (nak + start_star - 1) % 27  # §2.6
    L0 = VIM_ORDER[star_nak % 9]
    balance = (1 - elapsed) * VIM_YEARS[L0]
    return {"lord": L0, "elapsed": elapsed, "balance_years": balance, "nak": nak, "frac": frac}


def vimshottari_mds(jd_birth, lam, year_length=DEFAULT_YEAR_LENGTH, max_age_years=DEFAULT_MAX_AGE_YEARS,
                    balance_method="longitude", start_star=1, custom_year_days=365.256363004):
    """dashas.md §2.2: list of (lord, start, end) mahadashas."""
    seed = vimshottari_seed(lam, jd_birth, balance_method, start_star)
    yd = year_days(year_length, custom_year_days)
    return _mahadashas(jd_birth, seed["lord"], seed["elapsed"], VIM_ORDER, VIM_YEARS, yd, max_age_years)


def _vim_children(key, start, end):
    """dashas.md §2.3: each child sequence starts with the parent's own lord; total 120."""
    return subdivide(start, end, VIM_ORDER, VIM_YEARS, VIM_TOTAL, key)


def vimshottari_tree(jd_birth, lam, depth=2, **settings):
    """dashas.md §2.2-§2.4: nested list down to `depth` levels (1..6)."""
    if not 1 <= depth <= 6:
        raise ValueError("depth must be 1..6")
    return [_tree(k, s, e, depth, _vim_children) for (k, s, e) in vimshottari_mds(jd_birth, lam, **settings)]


def vimshottari(case, **settings):
    """ARCHITECTURE dump: [{lord, start_jd, end_jd, sub: [{lord, start_jd, end_jd}]}] (2 levels)."""
    jd = case["jd_ut"]
    return vimshottari_tree(jd, moon_longitude(jd), 2, **settings)


def vimshottari_levels(case, depth=5, **settings):
    """Full tree down to `depth` (default 5 = vimshottari.levels default, dashas.md §2.4)."""
    jd = case["jd_ut"]
    return vimshottari_tree(jd, moon_longitude(jd), depth, **settings)


def vimshottari_running_at(jd_birth, lam, jd, depth=5, **settings):
    """dashas.md §2.5: descend picking the child with start <= jd < end (lazy, no full tree)."""
    periods = vimshottari_mds(jd_birth, lam, **settings)
    path = []
    for _level in range(depth):
        hit = None
        for (k, s, e) in periods:
            if s <= jd < e:
                hit = (k, s, e)
                break
        if hit is None:
            break
        path.append({"lord": hit[0], "start_jd": hit[1], "end_jd": hit[2]})
        periods = _vim_children(*hit)
    return path


def vimshottari_running(case, jd, depth=5, **settings):
    jd_b = case["jd_ut"]
    return vimshottari_running_at(jd_b, moon_longitude(jd_b), jd, depth, **settings)


# ---------------------------------------------------------------------------
# Yogini (dashas.md §3)
# ---------------------------------------------------------------------------

# (name, planet, years); dashas.md §3, BPHS 46.195-199
YOGINI = [("Mangala", "Mo", 1), ("Pingala", "Su", 2), ("Dhanya", "Ju", 3), ("Bhramari", "Ma", 4),
          ("Bhadrika", "Me", 5), ("Ulka", "Sa", 6), ("Siddha", "Ve", 7), ("Sankata", "Ra", 8)]
YOG_ORDER = [y[0] for y in YOGINI]
YOG_YEARS = {y[0]: y[2] for y in YOGINI}
YOG_PLANET = {y[0]: y[1] for y in YOGINI}
YOG_TOTAL = 36


def yogini_seed(lam, jd_birth=None, balance_method="longitude"):
    """dashas.md §3: n = nak+1; r = (n+3) mod 8 (0 -> 8); first = YOGINI[r-1]."""
    nak, frac = nakshatra_frac(lam)
    elapsed = time_elapsed(jd_birth, nak)[0] if balance_method == "time" else frac
    r = (nak + 1 + 3) % 8
    if r == 0:
        r = 8
    first = YOG_ORDER[r - 1]
    return {"yogini": first, "lord": YOG_PLANET[first], "elapsed": elapsed,
            "balance_years": (1 - elapsed) * YOG_YEARS[first], "nak": nak, "frac": frac}


def yogini_tree(jd_birth, lam, levels=3, year_length=DEFAULT_YEAR_LENGTH, max_age_years=DEFAULT_MAX_AGE_YEARS,
                subdivision="proportional", balance_method="longitude", custom_year_days=365.256363004):
    """dashas.md §3: MDs cycle Mangala..Sankata; AD/PD proportional (total 36) by default."""
    seed = yogini_seed(lam, jd_birth, balance_method)
    yd = year_days(year_length, custom_year_days)
    mds = _mahadashas(jd_birth, seed["yogini"], seed["elapsed"], YOG_ORDER, YOG_YEARS, yd, max_age_years)

    if subdivision == "equal":
        def child_fn(k, s, e):
            return subdivide_equal(s, e, YOG_ORDER, k)
    else:
        def child_fn(k, s, e):
            return subdivide(s, e, YOG_ORDER, YOG_YEARS, YOG_TOTAL, k)

    def decorate(node):
        node["yogini"] = node["lord"]
        node["lord"] = YOG_PLANET[node["yogini"]]
        for c in node.get("sub", []):
            decorate(c)
        return node

    return [decorate(_tree(k, s, e, levels, child_fn)) for (k, s, e) in mds]


def yogini(case, levels=3, **settings):
    jd = case["jd_ut"]
    return yogini_tree(jd, moon_longitude(jd), levels, **settings)


# ---------------------------------------------------------------------------
# Ashtottari (dashas.md §4)
# ---------------------------------------------------------------------------

ASH_ORDER = ["Su", "Mo", "Ma", "Me", "Sa", "Ju", "Ra", "Ve"]
ASH_YEARS = {"Su": 6, "Mo": 15, "Ma": 8, "Me": 17, "Sa": 10, "Ju": 19, "Ra": 12, "Ve": 21}
ASH_TOTAL = 108


def _build_ash_group():
    """dashas.md §4.2 arc27 group table: groups start at Ardra (idx 5), sizes 4,3,4,3,3,3,4,3."""
    sizes = {"Su": 4, "Mo": 3, "Ma": 4, "Me": 3, "Sa": 3, "Ju": 3, "Ra": 4, "Ve": 3}
    table = {}
    nak = 5
    for lord in ASH_ORDER:
        c = sizes[lord]
        for k in range(c):
            table[nak % 27] = (lord, k, c)
            nak += 1
    assert len(table) == 27
    return table


ASH_GROUP = _build_ash_group()


def ashtottari_seed(lam, jd_birth=None, scheme="arc27", balance_method="longitude"):
    """dashas.md §4.2: elapsed = (k + frac) / c (arc27, DEFAULT) or the bphs28Abhijit split."""
    nak, frac = nakshatra_frac(lam)
    L, k, c = ASH_GROUP[nak]
    if balance_method == "time":
        frac = time_elapsed(jd_birth, nak)[0]
    if scheme == "bphs28Abhijit" and L == "Sa":
        if balance_method == "time":
            raise NotImplementedError("bphs28Abhijit with time balance is not implemented in the oracle")
        lamn = norm(lam)
        b = [253 + 1 / 3, 266 + 2 / 3, 276 + 2 / 3, 280 + 8 / 9, 293 + 1 / 3]
        j = 0
        for jj in range(4):
            if b[jj] <= lamn < b[jj + 1]:
                j = jj
                break
        elapsed = (j + (lamn - b[j]) / (b[j + 1] - b[j])) / 4
    else:
        elapsed = (k + frac) / c
    return {"lord": L, "elapsed": elapsed, "balance_years": (1 - elapsed) * ASH_YEARS[L],
            "nak": nak, "frac": frac, "k": k, "c": c}


def ashtottari_ad_first(md_lord, antardasha_start="dashaLord"):
    """dashas.md §4.3: dashaLord (DEFAULT) or nextLord."""
    if antardasha_start == "nextLord":
        return ASH_ORDER[(ASH_ORDER.index(md_lord) + 1) % len(ASH_ORDER)]
    return md_lord


def ashtottari_tree(jd_birth, lam, levels=3, year_length=DEFAULT_YEAR_LENGTH, max_age_years=DEFAULT_MAX_AGE_YEARS,
                    scheme="arc27", antardasha_start="dashaLord", balance_method="longitude",
                    custom_year_days=365.256363004):
    """dashas.md §4: 108-year cycle repeated; proportional subdivision with total 108."""
    seed = ashtottari_seed(lam, jd_birth, scheme, balance_method)
    yd = year_days(year_length, custom_year_days)
    mds = _mahadashas(jd_birth, seed["lord"], seed["elapsed"], ASH_ORDER, ASH_YEARS, yd, max_age_years)

    def child_fn(k, s, e):
        # §4.3: "Deeper levels use the same rule recursively" -> same start rule at every level.
        return subdivide(s, e, ASH_ORDER, ASH_YEARS, ASH_TOTAL, ashtottari_ad_first(k, antardasha_start))

    return [_tree(k, s, e, levels, child_fn) for (k, s, e) in mds]


def ashtottari(case, levels=3, **settings):
    jd = case["jd_ut"]
    return ashtottari_tree(jd, moon_longitude(jd), levels, **settings)


# dashas.md §4.4 [IMPL]: single Parashari lord (Sc -> Ma, Aq -> Sa)
SIGN_LORD = ["Ma", "Ve", "Me", "Mo", "Su", "Me", "Ve", "Ma", "Ju", "Sa", "Sa", "Ju"]


def ashtottari_applicable_signs(lagna_sign, lagna_lord_sign, rahu_sign):
    """dashas.md §4.4 rahuFromLagnaLord: RA not in Lagna AND count(LL->RA) in {1,4,7,10,5,9}."""
    if rahu_sign == lagna_sign:
        return False
    count = ((rahu_sign - lagna_lord_sign) % 12) + 1  # §0.2 inclusive forward count
    return count in (1, 4, 7, 10, 5, 9)


_BODY_ID = {"Su": swe.SUN, "Mo": swe.MOON, "Ma": swe.MARS, "Me": swe.MERCURY, "Ju": swe.JUPITER,
            "Ve": swe.VENUS, "Sa": swe.SATURN}


def ashtottari_applicable(case):
    """dashas.md §4.4 for a chart: Lagna sign, its lord's D1 sign, mean-node Rahu sign (astro-core §3.2)."""
    jd = case["jd_ut"]
    lag = sign_index(ascendant_longitude(jd, case["lat"], case["lon"]))
    ll = SIGN_LORD[lag]
    ll_sign = sign_index(sidereal_body(jd, _BODY_ID[ll])[0])
    ra_sign = sign_index(sidereal_body(jd, swe.MEAN_NODE)[0])
    return ashtottari_applicable_signs(lag, ll_sign, ra_sign)


if __name__ == "__main__":
    # Usage: python -I dashas.py < case.json   -> {"vimshottari": [...]} (ARCHITECTURE dump fragment)
    import json
    import sys

    print(json.dumps({"vimshottari": vimshottari(json.load(sys.stdin))}, indent=1))
