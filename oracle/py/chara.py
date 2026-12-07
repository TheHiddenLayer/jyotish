"""Independent reference implementation of Chara dasha (Jaimini rasi dasha), docs/spec/dashas.md §5.

Written ONLY from docs/spec/dashas.md (§0.2, §1.2, §1.5, §5) and astro-core (positions, mean node).
Ephemeris access reuses oracle/py/dashas.py (same spec-derived SE wrapper); no other oracle module.

Variants: `knrao` (DEFAULT) and `bphs`.  Options: chara.secondCycle (`twelveMinusFirst` DEFAULT |
`repeatSame`), chara.ketuInSeedReverses (False DEFAULT), chara.levels (1..3, DEFAULT 2).

A "placement" is a dict code -> absolute sidereal longitude for "As" and Su..Ke.
All instants are JD UT (dashas.md §0.2); the first MD starts exactly at jdBirthUt (§5.2, no balance).
"""

import math

import swisseph as swe

import dashas as d

SIGNS = ["Ar", "Ta", "Ge", "Cn", "Le", "Vi", "Li", "Sc", "Sg", "Cp", "Aq", "Pi"]
GRAHAS = ["Su", "Mo", "Ma", "Me", "Ju", "Ve", "Sa", "Ra", "Ke"]

# §0.2 odd-footed (vishamapada) signs
ODD_FOOTED = frozenset([0, 1, 2, 6, 7, 8])

# §5.3 lords; Sc and Aq have co-lords (Parashari lord first)
LORD = {0: "Ma", 1: "Ve", 2: "Me", 3: "Mo", 4: "Su", 5: "Me", 6: "Ve", 7: ("Ma", "Ke"), 8: "Ju",
        9: "Sa", 10: ("Sa", "Ra"), 11: "Ju"}

# §5.3 sign-level exaltation (SU..SA only); DEBIL = EXALT + 6
EXALT = {"Su": 0, "Mo": 1, "Ma": 9, "Me": 5, "Ju": 3, "Ve": 11, "Sa": 6}
DEBIL = {p: (s + 6) % 12 for p, s in EXALT.items()}

BOTH_IN = "BOTH_IN"


def sign_of(lon):
    return d.sign_index(lon)


def deg_in_sign(lon):
    x = d.norm(lon)
    return x - 30.0 * math.floor(x / 30.0)


# ---------------------------------------------------------------------------------------------
# §5.2 MD sequence, §5.6 AD order
# ---------------------------------------------------------------------------------------------

def forward_from(seed):
    """§5.2: forward iff the 9th sign from `seed` is odd-footed."""
    return ((seed + 8) % 12) in ODD_FOOTED


def md_sequence(asc, forward=None):
    if forward is None:
        forward = forward_from(asc)
    return [(asc + (i if forward else -i)) % 12 for i in range(12)]


def ad_order(p):
    """§5.6 adOrder(P): starts at the next sign in P's 9th-house direction; P itself is last."""
    fwd = forward_from(p)
    return [(p + (i if fwd else -i)) % 12 for i in range(1, 13)]


# ---------------------------------------------------------------------------------------------
# §5.3 years
# ---------------------------------------------------------------------------------------------

def _companions(planet, pl):
    """knrao §5.3 step 3: other grahas among Su..Ke in the planet's sign (itself and Lagna excluded)."""
    s = sign_of(pl[planet])
    return sum(1 for g in GRAHAS if g != planet and sign_of(pl[g]) == s)


def _occupants(sign, pl):
    """bphs §5.3 step 3: grahas Su..Ke in that sign (co-lord itself included)."""
    return sum(1 for g in GRAHAS if sign_of(pl[g]) == sign)


def _count(S, target_sign):
    """Inclusive count from S to the lord's sign: forward if S odd-footed, backward otherwise (§5.3)."""
    if S in ODD_FOOTED:
        return ((target_sign - S) % 12) + 1
    return ((S - target_sign) % 12) + 1


def _modality_rank(s):
    """jaimini-misc §0.2: s mod 3 -> 0 movable, 1 fixed, 2 dual; dual > fixed > movable (bphs step 4)."""
    return s % 3


def resolve_lord(S, pl, variant="knrao"):
    lords = LORD[S]
    if isinstance(lords, str):
        return lords
    A, B = lords
    a_in = sign_of(pl[A]) == S
    b_in = sign_of(pl[B]) == S
    if a_in and b_in:
        return BOTH_IN
    if a_in:
        return B
    if b_in:
        return A
    if variant == "knrao":
        ca, cb = _companions(A, pl), _companions(B, pl)
        if ca != cb:
            return A if ca > cb else B
        da, db = deg_in_sign(pl[A]), deg_in_sign(pl[B])
        if da != db:
            return A if da > db else B
        return A  # final tie -> Parashari lord [IMPL]
    if variant == "bphs":
        sa, sb = sign_of(pl[A]), sign_of(pl[B])
        # step 6 (applied first): exactly one lord's sign holds an exalted graha (SU..SA, sign level)
        ea = any(sign_of(pl[g]) == sa and EXALT[g] == sa for g in EXALT)
        eb = any(sign_of(pl[g]) == sb and EXALT[g] == sb for g in EXALT)
        if ea != eb:
            return A if ea else B
        oa, ob = _occupants(sa, pl), _occupants(sb, pl)
        if oa != ob:
            return A if oa > ob else B
        ma, mb = _modality_rank(sa), _modality_rank(sb)
        if ma != mb:
            return A if ma > mb else B
        na, nb = _count(S, sa), _count(S, sb)
        if na != nb:
            return A if na > nb else B
        return A  # final tie -> Parashari lord [IMPL by analogy with knrao]
    raise ValueError("unsupported chara variant %r" % variant)


def md_years(S, pl, variant="knrao"):
    """§5.3 years(S): knrao 1..12, bphs 0..12."""
    L = resolve_lord(S, pl, variant)
    if L == BOTH_IN:
        return 12
    ls = sign_of(pl[L])
    if ls == S:
        return 12
    y = _count(S, ls) - 1
    if variant == "bphs" and L in EXALT:
        if ls == EXALT[L]:
            y += 1
        if ls == DEBIL[L]:
            y -= 1
    return y


# ---------------------------------------------------------------------------------------------
# Timeline (§5.2, §5.5, §5.6, §1.5)
# ---------------------------------------------------------------------------------------------

def _equal_children(start, end, signs):
    D = end - start
    n = len(signs)
    out = []
    for i, s in enumerate(signs):
        a = start + D * i / n
        b = end if i == n - 1 else start + D * (i + 1) / n
        out.append((s, a, b))
    return out


def _node(sign, start, end, depth):
    node = {"sign": sign, "start_jd": start, "end_jd": end}
    if depth > 1:
        node["sub"] = [_node(s, a, b, depth - 1) for (s, a, b) in _equal_children(start, end, ad_order(sign))]
    return node


def chara_mds(jd_birth, pl, variant="knrao", second_cycle="twelveMinusFirst", ketu_in_seed_reverses=False,
              year_length=d.DEFAULT_YEAR_LENGTH, max_age_years=d.DEFAULT_MAX_AGE_YEARS,
              custom_year_days=365.256363004):
    """List of (sign, cycle, years, start, end).

    Cycle 1: all 12 MDs from jdBirthUt (always complete).  Cycle 2: same sign sequence with years2 per
    §5.5, generated only if the cycle-1 total sum(years1) < maxAge; stops after the period whose integer
    years-from-birth total reaches maxAge (§1.5, Review log C1: the stop test is on years, never on the
    float JD sum, which lands a few ulp below jdBirth + maxAge*yd).  Boundaries: end = start + years*yd,
    next start = previous end.
    """
    yd = d.year_days(year_length, custom_year_days)
    asc = sign_of(pl["As"])
    fwd = forward_from(asc)
    if ketu_in_seed_reverses and sign_of(pl["Ke"]) == asc:
        fwd = not fwd
    seq = md_sequence(asc, fwd)
    y1 = {S: md_years(S, pl, variant) for S in seq}
    out = []
    t = jd_birth
    ty = 0  # integer years from birth (exact)
    for S in seq:
        e = t + y1[S] * yd
        out.append((S, 1, y1[S], t, e))
        t = e
        ty += y1[S]
    if ty < max_age_years:
        for S in seq:
            y2 = max(0, 12 - y1[S]) if second_cycle == "twelveMinusFirst" else y1[S]
            e = t + y2 * yd
            out.append((S, 2, y2, t, e))
            t = e
            ty += y2
            if ty >= max_age_years:
                break
    return out


def chara_tree(jd_birth, pl, levels=2, **settings):
    if not 1 <= levels <= 3:
        raise ValueError("chara.levels must be 1..3")
    res = []
    for (S, cyc, yrs, s, e) in chara_mds(jd_birth, pl, **settings):
        node = {"sign": S, "cycle": cyc, "years": yrs, "start_jd": s, "end_jd": e}
        if levels > 1:
            node["sub"] = _node(S, s, e, levels)["sub"]
        res.append(node)
    return res


# ---------------------------------------------------------------------------------------------
# Chart placements (§5.7): D1 longitudes of Lagna and the nine grahas (Lahiri, mean node)
# ---------------------------------------------------------------------------------------------

_SE = {"Su": swe.SUN, "Mo": swe.MOON, "Ma": swe.MARS, "Me": swe.MERCURY, "Ju": swe.JUPITER,
       "Ve": swe.VENUS, "Sa": swe.SATURN, "Ra": swe.MEAN_NODE}


def placements(case):
    jd = case["jd_ut"]
    pl = {g: d.sidereal_body(jd, _SE[g])[0] for g in _SE}
    pl["Ke"] = d.norm(pl["Ra"] + 180.0)
    pl["As"] = d.ascendant_longitude(jd, case["lat"], case["lon"])
    return pl


def chara(case, levels=2, **settings):
    return chara_tree(case["jd_ut"], placements(case), levels, **settings)
