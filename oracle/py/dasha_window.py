"""Independent oracle (N-version): the daśā boundary envelope and the daśā window, DA2 and DA3 of the Wave 2A package
IR-DA (docs/spec/redesign/IR-DA.md, cited "DA §x").

Written only from that spec delta; the TypeScript sources of the package (src/engine/dasha/window.ts,
src/engine/dumpExt/dashaWindow.ts) were not read (N-version discipline). oracle/tests/test_dasha_window.py checks it
against every DA §8.3-§8.4 vector and runs the DA §3.7 checks.

The trees, seeds, year models and Chara years are the oracle's own (oracle/py/dashas.py, oracle/py/chara.py, written
from docs/spec/dashas.md, "DS"); the positions are SE's through dashas.sidereal_body and dashas.ascendant_longitude
(Lahiri, geocentric, Rāhu by core.nodes.type: SE's mean or true node, DA §7.2). What is here: the boundaries of a
window (DA §3.2), the counterpart of a boundary in a trial tree, the period with its MD cycle number and key path (DA
§3.3; for a nakṣatra system y_b - Θ(k) + C x s_b(k)), the shift, the envelope and its pieces (DA §3.4) by the
reference algorithm of DA §3.5 (the edges E_struct and E_cal on the 1-ms grid, the candidates K_b, Θ and g walked
outward from 0; under the time method φ from one ingress and egress per E_struct run), the refusals (DA §3.1), the
window expansion (DA §4) and the dump section (DA §7.2). That algorithm is exact but for its stated limit: under
core.nodes.type 'true', two of a node's stations, or two sign changes of a knrao speed difference with a node, that
fall between the same two samples (so less than CHUNK_MS, 10 minutes, apart) are not split (sign_changes).

A trial chart at k (DA §1, IC §10 BT6) is the chart at jd(k) = jdUt + k / 86400000 with ΔT held: SE's ΔT is whatever
the caller fixed (the dump fixes it per case with swe.set_delta_t_userdef), so calc_ut at jd(k) is the chart at
jdTt + k / 86400000.

Entry points:
    tree_of(system, jd, lat, lon, st, nodes="mean")       -> T0 (dashas.Tree), st = dashas.settings_with(...) values,
                                                             nodes = core.nodes.type ("mean" or "true")
    boundary_envelope(system, jd, lat, lon, st, uncertainty_sec, depth, start_jd, end_jd, time_known=True, tree=None,
                      nodes="mean")
        -> {"system", "uncertainty_sec", "edges_ms", "boundaries": [{path, level, jd, shift_minus_days,
            shift_plus_days, pieces}], "max_dev_days"}; Refused(INVALID_INPUT | DATE_OUT_OF_RANGE)
    counterpart_year(ctx, boundary, k), shift_at(ctx, boundary, k)
                                                          -> DA §3.3 y_b(k), §3.4 shift_b(k) at any k in [-U, U]
    stations(sky, g, U), speed_crossings(sky, A, B, U), chara_edges(sky, U, variant)
                                                          -> DA §3.5 Chara's split points and E_struct on any sky
                                                             (DA §6 SkyAt: the trial charts', or a synthetic one)
    window_of(tree, start_jd, end_jd, depth)              -> DA §4: the periods that meet the window, nested
    expand_dasha_window(system, jd, lat, lon, st, start_jd, end_jd, depth, time_known=True, nodes="mean")
    dasha_window_ext(case)                                -> the "dasha-window-ext" section of a dump case
"""

import math

import swisseph as swe

import chara as ch
import dashas as d
import dump_settings

MS = d.MS_PER_DAY
HOUR_MS = d.MS_PER_HOUR
SYSTEMS = ("vimshottari", "yogini", "ashtottari", "chara")
MAX_UNCERTAINTY_SEC = 21600  # IC §6: uncertaintySec an integer 0..21600 (astro-core §1.4.2)
MAX_WINDOW_DAYS = 120 * 365.25  # IC §6: INSTRUMENT_WINDOW_MAX_DAYS
POLAR_LIMIT_DEG = 89.99  # DA §3.1 item 2 (AC §1.4.4): |lat| + ε_true >= 89.99°

# DA §3.3: the nakṣatra systems' order tables, full years, cycle C and cum(L) counted from the table's first entry
NAKSHATRA = {"vimshottari": (d.VIM_ORDER, d.VIM_YEARS), "yogini": (d.YOG_ORDER, d.YOG_YEARS),
             "ashtottari": (d.ASH_ORDER, d.ASH_YEARS)}
CYCLE = {s: sum(years.values()) for s, (_order, years) in NAKSHATRA.items()}
LORDS = {s: len(order) for s, (order, _years) in NAKSHATRA.items()}  # m, the lords in the order table: 9, 8, 8
CUM = {s: {lord: sum(years[o] for o in order[:i]) for i, lord in enumerate(order)}
       for s, (order, years) in NAKSHATRA.items()}

# DA §3.5 Chara E_struct: the Lagna and the nine grahas; which of them can be stationary; the knrao comparisons
_SE = {"Su": swe.SUN, "Mo": swe.MOON, "Ma": swe.MARS, "Me": swe.MERCURY, "Ju": swe.JUPITER, "Ve": swe.VENUS,
       "Sa": swe.SATURN}
# DA §7.2: Rāhu by core.nodes.type (AC §3.2), SE's mean or true node; Ketu is Rāhu + 180° (DS §5.7)
NODE_BODY = {"mean": swe.MEAN_NODE, "true": swe.TRUE_NODE}
DEFAULT_NODES = "mean"
CHARA_POINTS = ["As"] + ch.GRAHAS
_DIRECT = ("As", "Su", "Mo")  # the Lagna (outside the polar rule), the Sun and the Moon move forward monotonically
KNRAO_PAIRS = (("Ma", "Ke"), ("Sa", "Ra"))  # degInSign(A) > degInSign(B), DS §5.3 step 4
# DA §3.5: the speeds are sampled every hour, the nodes' every 10 minutes under core.nodes.type 'true' (CHUNK_MS)
CHUNK_MS = 10 * 60000

# DA §7.2: the dump section's envelopes (U in s, depth), the DA3 window and the tolerance key names
ENVELOPES = (("envelope_300", 300, 2), ("envelope_21600", 21600, 1))
ENVELOPE_21600_SPAN = (21 * 365.25, 99 * 365.25)  # [jdUt - 21 x 365.25, jdUt + 99 x 365.25)
WINDOW_DAYS = 1095.75
WINDOW_DEPTH = 3
_DAY_KEYS = {"start_jd", "end_jd", "jd", "shift_minus_days", "shift_plus_days", "pieces", "max_dev_days"}

# The calc-patch leaves "dasha-window-ext" implements (py/dump_settings.py): those of the oracle's trees
# (dashas.DUMP_LEAVES: every DS §0.3 setting that changes a boundary, except the level counts, which the dump fixes)
# and core.nodes.type, by which Rāhu and Ketu are placed for Chara (its tree and its edge search, DA §7.2).
VARIANTS = {"dasha-window-ext": list(d.DUMP_LEAVES) + ["core.nodes.type"]}


class Refused(Exception):
    """DA §3.1, §4: the request refused with an engine error code (INVALID_INPUT or DATE_OUT_OF_RANGE)."""

    def __init__(self, code, message):
        super().__init__(message)
        self.code = code


def TOLERANCE(path):
    """DA §7.2 / compare.py hook, by the last string key name of the path (a list element's path ends in its index, an
    int when compared and a digit string in compare.print_stats): start_jd, end_jd, jd, shift_minus_days,
    shift_plus_days, pieces and max_dev_days 1e-5 (not circular); any other float 1e-9. Ints, bools, strings and list
    lengths are compared exactly by compare.py (edges_ms, path, level, depth, before_birth, zero_length, the number of
    pieces)."""
    name = next((p for p in reversed(path) if isinstance(p, str) and not p.isdigit()), "")
    return (1e-5, False) if name in _DAY_KEYS else (1e-9, False)


# ---------------------------------------------------------------------------------------------------------------------
# Trees and refusals
# ---------------------------------------------------------------------------------------------------------------------


def jd_at(jd, k):
    """DA §1: jd(k) = jdUt + k / 86400000, the quotient first, then the sum."""
    return jd + k / MS


def true_obliquity(jd):
    """ε_true(jdUt): SE's true obliquity of the ecliptic (SE_ECL_NUT, element 0)."""
    return swe.calc_ut(jd, swe.ECL_NUT, 0)[0][0]


def lagna_seeded(system, st):
    """DA §3.1 item 2: Chara, and Viṃśottarī under vimshottari.seed = 'lagna', are seeded by the Lagna."""
    return system == "chara" or (system == "vimshottari" and st["vimshottari.seed"] == "lagna")


def placements(jd, lat, lon, nodes=DEFAULT_NODES):
    """DS §5.7: the Chara placements (the Lagna and the nine grahas) of the chart at jd, Rāhu by core.nodes.type."""
    return _Sky(jd, lat, lon, nodes).placements(0)


def tree_of(system, jd, lat, lon, st, nodes=DEFAULT_NODES):
    """T0 = the chart's own tree of `system` (DA §3.2) under the flat settings st (dashas.settings_with), its level
    count the configured one (DS §0.4); Chara's placements with Rāhu by nodes = core.nodes.type (the nakṣatra systems
    read only the Moon or the Lagna)."""
    if system == "chara":
        return ch.chara_dasha(jd, placements(jd, lat, lon, nodes), st)
    if system not in NAKSHATRA:
        raise ValueError("dasha_window oracle: system %r" % (system,))
    return d.nakshatra_dasha(system, jd, st, lat, lon)


def trial_zone(zone, k):
    """DA §1: the trial chart's daśā calendar zone, the recorded zone with birthUtcMs + k when it carries
    birthUtcMs."""
    if isinstance(zone, dict) and zone.get("birthUtcMs") is not None:
        z = dict(zone)
        z["birthUtcMs"] = zone["birthUtcMs"] + k
        return z
    return zone


def trial_settings(st, k):
    """The settings of the trial chart at k: st with the trial calendar zone (DA §1)."""
    if st.get("calendarZone") is None:
        return st
    out = dict(st)
    out["calendarZone"] = trial_zone(st["calendarZone"], k)
    return out


def _check_window(start_jd, end_jd):
    """IC §6: startJdUt < endJdUt, at most 120 x 365.25 days."""
    if not (math.isfinite(start_jd) and math.isfinite(end_jd) and start_jd < end_jd
            and end_jd - start_jd <= MAX_WINDOW_DAYS):
        raise ValueError("dasha_window oracle: window [%r, %r)" % (start_jd, end_jd))


def _check_int(name, v, lo, hi):
    if isinstance(v, bool) or not isinstance(v, int) or not lo <= v <= hi:
        raise ValueError("dasha_window oracle: %s %r is not an integer %d..%d" % (name, v, lo, hi))


# ---------------------------------------------------------------------------------------------------------------------
# DA §3.2 boundaries
# ---------------------------------------------------------------------------------------------------------------------


def boundaries(tree, start_jd, end_jd, depth):
    """DA §3.2: the periods P of T0 with level <= d = min(depth, levels), start < end and start_jd <= start < end_jd,
    in depth-first pre-order; each {"path" (0-based index path), "level", "jd", "y" (start years from the birth),
    "md" (its mahādaśā), "child" (the child indices below the MD)}."""
    dd = min(depth, tree.levels)
    out = []

    def walk(node, path, md):
        s, e = node["start_jd"], node["end_jd"]
        if s < e and start_jd <= s < end_jd:
            out.append({"path": path, "level": node["level"], "jd": s, "y": node["start_y"], "md": md,
                        "child": path[1:]})
        if node["level"] < dd and s < e and e > start_jd and s < end_jd:  # a child starts in [s, e)
            for i, c in enumerate(tree.children(node)):
                walk(c, path + [i], md)

    for i, p in enumerate(tree.periods):
        walk(p, [i], p)
    return out


# ---------------------------------------------------------------------------------------------------------------------
# DA §3.5 edges on the 1-ms grid
# ---------------------------------------------------------------------------------------------------------------------


def _changes(f, a, b, out):
    """Add to `out` every integer k in (a, b] with f(k) != f(k - 1), when f is a classification that cannot leave and
    return between a and b (a monotonic motion of less than a revolution): equal ends mean no change."""
    stack = [(a, b)]
    while stack:
        lo, hi = stack.pop()
        if f(lo) == f(hi):
            continue
        if hi - lo == 1:
            out.add(hi)
            continue
        mid = (lo + hi) // 2
        stack.append((lo, mid))
        stack.append((mid, hi))


def _grid(U, points):
    """The sorted split points {-U, U} and `points` (each within [-U, U])."""
    return sorted({-U, U} | set(points))


def _pairs(edges):
    """{e - 1, e} for every edge e: both sides of each change (DA §3.5 step 2)."""
    return {p for e in edges for p in (e - 1, e)}


def _runs(lo, hi, cuts):
    """[lo, c1 - 1], [c1, c2 - 1], ..., [cn, hi] for the sorted cuts in (lo, hi]: the maximal runs of integers of
    [lo, hi] with no cut in (their first, their last]."""
    starts = [lo] + list(cuts)
    ends = [c - 1 for c in cuts] + [hi]
    return list(zip(starts, ends))


class _Sky:
    """Cached positions of the trial charts: (longitude, speed) of a Chara point at k, the nakṣatra seed and φ; Rāhu
    by nodes = core.nodes.type."""

    def __init__(self, jd, lat, lon, nodes=DEFAULT_NODES):
        if nodes not in NODE_BODY:
            raise ValueError("dasha_window oracle: core.nodes.type %r" % (nodes,))
        self.jd, self.lat, self.lon, self.nodes = jd, lat, lon, nodes
        self._pos = {}

    def pos(self, g, k):
        key = (g, k)
        if key not in self._pos:
            jk = jd_at(self.jd, k)
            if g == "As":
                v = (d.ascendant_longitude(jk, self.lat, self.lon), None)
            elif g == "Ke":
                ra, spd = self.pos("Ra", k)
                v = (d.norm(ra + 180.0), spd)  # DS §5.7: Ke = Ra + 180°
            else:
                lam, _lat, spd = d.sidereal_body(jk, NODE_BODY[self.nodes] if g == "Ra" else _SE[g])
                v = (lam, spd)
            self._pos[key] = v
        return self._pos[key]

    def lon_of(self, g, k):
        return self.pos(g, k)[0]

    def placements(self, k):
        return {g: self.lon_of(g, k) for g in CHARA_POINTS}


def sign_changes(flag, U, step):
    """DA §3.5: the k in (-U, U] at which the boolean flag(k) (a speed's sign, or the sign of a difference of two
    speeds) changes, found where it differs between samples `step` ms apart (from -U, and the end U), each bisected to
    the least ms with the later value. Two changes that fall between the same two samples (so less than `step` apart;
    for a true node CHUNK_MS, 10 minutes) are not split, and neither is found; a pair with a sample between them is
    split, however close the two are. This is DA §3.5's stated limit."""
    grid = list(range(-U, U, step)) + [U]
    out = []
    for a, b in zip(grid, grid[1:]):
        later = flag(b)
        if flag(a) == later:
            continue
        lo, hi = a, b
        while hi - lo > 1:
            mid = (lo + hi) // 2
            if flag(mid) == later:
                hi = mid
            else:
                lo = mid
        out.append(hi)
    return out


def speed_step(sky, g):
    """DA §3.5: the sampling step of g's speed, 10 minutes (CHUNK_MS) for Rāhu and Ketu under core.nodes.type 'true'
    (the true node's stations come in pairs that can lie minutes apart; two between the same two samples, so less
    than CHUNK_MS apart, are not split, as sign_changes states), else 1 hour."""
    return CHUNK_MS if g in ("Ra", "Ke") and sky.nodes == "true" else HOUR_MS


def stations(sky, g, U):
    """DA §3.5: the stations of g in (-U, U], where its SE speed changes sign (Ketu's speed is Rāhu's): the changes of
    the class `speed < 0`, which is astro-core's `retrograde` for Ma, Me, Ju, Ve and Sa (AC §7.1); for Rāhu it is the
    sign of its speed, not its reported `retrograde`, which `nodes.alwaysRetrograde` (true by default) holds true
    whatever the speed (AC §3.2). Each station is the least ms with the later class (a speed of exactly 0 at a ms is
    not in the class); none for the Lagna, the Sun and the Moon, which move forward monotonically."""
    if g in _DIRECT:
        return []
    return sign_changes(lambda k: sky.pos(g, k)[1] < 0, U, speed_step(sky, g))


def speed_crossings(sky, A, B, U):
    """DA §3.5: the k in (-U, U] where speed(A) - speed(B) changes sign (the changes of `speed(A) - speed(B) < 0`, as
    `stations`), sampled at B's step (B is a node: 10 minutes under core.nodes.type 'true', else 1 hour; two changes
    between the same two samples, so less than that step apart, are not split, as sign_changes states); between two
    of them degInSign(A) - degInSign(B) is monotonic while both signs are fixed."""
    return sign_changes(lambda k: sky.pos(A, k)[1] - sky.pos(B, k)[1] < 0, U, speed_step(sky, B))


def chara_edges(sky, U, variant):
    """DA §3.5 E_struct for Chara: the changes of the Lagna's sign, the nine grahas' signs (each monotonic piece
    between its stations bisected) and, under knrao, of degInSign(Ma) > degInSign(Ke) and degInSign(Sa) >
    degInSign(Ra) (bisected on the pieces split at both grahas' stations and sign edges and where their speeds
    cross). `sky` is any sky (DA §6's SkyAt; the trial charts' _Sky, or a synthetic one): pos(g, k) -> (longitude,
    speed in °/day) and lon_of(g, k) for g in CHARA_POINTS at an integer k in ms, and `nodes` (core.nodes.type), which
    sets the nodes' sampling step."""
    edges, turns, sign_edges = set(), {}, {}
    for g in CHARA_POINTS:
        turns[g] = stations(sky, g, U)
        found = set()
        grid = _grid(U, _pairs(turns[g]))
        for a, b in zip(grid, grid[1:]):
            _changes(lambda k, g=g: ch.sign_of(sky.lon_of(g, k)), a, b, found)
        sign_edges[g] = found
        edges |= found
    if variant == "knrao":
        for A, B in KNRAO_PAIRS:
            cuts = set(turns[A]) | set(turns[B]) | sign_edges[A] | sign_edges[B] | set(speed_crossings(sky, A, B, U))
            grid = _grid(U, _pairs(cuts))
            for a, b in zip(grid, grid[1:]):
                _changes(lambda k, A=A, B=B: ch.deg_in_sign(sky.lon_of(A, k)) > ch.deg_in_sign(sky.lon_of(B, k)),
                         a, b, edges)
    return edges


def _seed_class(system, st, lam):
    """DA §3.5 E_struct, nakṣatra systems: the nakṣatra index 0..26 of the seed longitude, or under
    ashtottari.nakshatraScheme = 'bphs28Abhijit' its 28-part index (DS §4.2: the Saturn group's four parts at
    b = 253°20', 266°40', 276°40', 280°53'20", 293°20' in place of its three nakṣatras)."""
    nak, _frac = d.nakshatra_frac(lam)
    if system == "ashtottari" and st["ashtottari.nakshatraScheme"] == "bphs28Abhijit":
        if d.ASH_GROUP[nak][0] == "Sa":
            return 19 + d.abhijit_part(d.norm(lam))
        return nak if nak < 19 else nak + 1
    return nak


# ---------------------------------------------------------------------------------------------------------------------
# DA §3.5 E_cal (calendarYear)
# ---------------------------------------------------------------------------------------------------------------------


def _zone_changes(zone):
    """(the UTC ms at which the calendar zone's offset may change, every offset it takes), for the forms of
    dashas.zone_offset_fn."""
    if not isinstance(zone, dict):
        raise ValueError("dasha_window oracle: E_cal needs a calendar zone object, not %r" % (zone,))
    kind = zone.get("kind")
    if kind == "fixed":
        return [], {d.js_round(60000 * float(zone["offsetMinutes"]))}
    if kind in ("iana", "history"):
        tr = zone.get("transitions", [])
        return [int(a) for a, _b in tr], {int(zone["initialOffsetMs"])} | {int(b) for _a, b in tr}
    if kind == "clock":
        taus, offs = [], set()
        for seg in zone["segments"]:
            if seg.get("fromUtcMs") is not None:
                taus.append(int(seg["fromUtcMs"]))
            sub = (seg if seg.get("kind") == "fixed"
                   else {"kind": "iana", "initialOffsetMs": seg["initialOffsetMs"],
                         "transitions": seg.get("transitions", [])})
            t, o = _zone_changes(sub)
            taus += t
            offs |= o
        return taus, offs
    raise ValueError("dasha_window oracle: calendar zone kind %r" % (kind,))


def _cal_edges(jd, zone, U, years):
    """DA §3.5 E_cal(b): a superset of the k in (-U, U] where (D0, o0, and (Dn, oStar_n) for n in `years`) changes
    (DS §1.2.2 on the trial chart at k). o0 changes where u0(k) meets a transition τ; D0 where w0(k) = u0(k) + o0 meets
    a wall midnight; oStar_n where L_n(k) + j x 3600000 = τ (j = -36..36) or L_n(k) - o = τ (o an offset of the zone),
    with L_n(k) = Dn x 86400000 + t0(k) and t0(k) = u0(k) + o0 - D0 x 86400000."""
    taus, offsets = _zone_changes(zone)
    off = d.zone_offset_fn(zone)
    bu = zone.get("birthUtcMs")

    def u0(k):
        # DS §1.2.2: birthUtcMs of the trial zone, else uJ = the nearest ms of jd(k)
        return bu + k if bu is not None else int(math.floor((jd_at(jd, k) - d.JD_UNIX_EPOCH) * MS + 0.5))

    edges = set()

    def add(p, q, targets):
        up, uq = u0(p), u0(q)
        for t in targets:
            if up < t <= uq:  # the least k in (p, q] with u0(k) >= t (u0 is non-decreasing)
                lo, hi = p, q
                while hi - lo > 1:
                    mid = (lo + hi) // 2
                    if u0(mid) >= t:
                        hi = mid
                    else:
                        lo = mid
                edges.add(hi)

    add(-U, U, taus)  # o0
    for p, q in _runs(-U, U, sorted(edges)):  # D0, on runs of constant o0
        o0 = off(u0(p))
        add(p, q, [m * MS - o0 for m in range((u0(p) + o0) // MS + 1, (u0(q) + o0) // MS + 1)])
    for p, q in _runs(-U, U, sorted(edges)):  # oStar_n, on runs of constant D0 and o0
        m = d.CalendarYears(jd_at(jd, p), trial_zone(zone, p))
        targets = []
        for n in years:
            dn = d.day_index(*m.anniversary_date(n))
            base = dn * MS + m.t0 - u0(p)  # L_n(k) = base + u0(k) on the piece
            for tau in taus:
                targets += [tau - j * HOUR_MS - base for j in range(-36, 37)]
                targets += [tau + o - base for o in offsets]
        add(p, q, targets)
    return edges


# ---------------------------------------------------------------------------------------------------------------------
# DA §3.3-§3.5 the envelope
# ---------------------------------------------------------------------------------------------------------------------


def _wrap(x, M):
    """DA §3.3: wrap(x, M) = x - M x floor(x / M + 1/2) (no step of φ equals C/2 and no step of the first lord's index
    m/2, so the floor never meets a half)."""
    return x - M * math.floor(x / M + 0.5)


def _cycles(g, r, m):
    """DA §3.3: s_b(k) = ceil((g(k) - r_b) / m), on integers."""
    return -((r - g) // m)


def _merged(spans):
    """DA §3.4 pieces: the [min, max] spans in ascending order of min, each merged with the one before it while its min
    <= that one's max; every value +0 for zero."""
    out = []
    for lo, hi in sorted(spans):
        if out and lo <= out[-1][1]:
            out[-1][1] = max(out[-1][1], hi)
        else:
            out.append([lo, hi])
    return [[lo + 0.0, hi + 0.0] for lo, hi in out]


def _chara_layout(pl, st):
    """DS §5.2, §5.3, §5.5 on placements pl: the MD sign sequence and the years of the odd and even cycles."""
    asc = ch.sign_of(pl["As"])
    fwd = ch.forward_from(asc)
    if st["chara.ketuInSeedReverses"] and ch.sign_of(pl["Ke"]) == asc:
        fwd = not fwd
    seq = ch.md_sequence(asc, fwd)
    y1 = {S: ch.md_years(S, pl, st["chara.variant"]) for S in seq}
    y2 = {S: (max(0, 12 - y1[S]) if st["chara.secondCycle"] == "twelveMinusFirst" else y1[S]) for S in seq}
    return seq, y1, y2


def _chara_start_year(layout, cycle, sign, child):
    """DA §3.3 Chara: the start offset (years from the birth) of the period with MD cycle `cycle` and sign `sign` and
    the child indices `child` below it, the cycles continuing past the stop rule (DS §5.5); children by DS §1.1 and §1.2
    "Year offsets" (12 equal parts: parentStartY + (DY x i) / 12, the last ending at the parent's end)."""
    seq, y1, y2 = layout
    y = 0
    for c in range(1, cycle):
        y += sum((y1 if c % 2 == 1 else y2).values())
    table = y1 if cycle % 2 == 1 else y2
    for S in seq:
        if S == sign:
            break
        y += table[S]
    sy, ey = y, y + table[sign]
    for i in child:
        dy = ey - sy
        sy, ey = sy + (dy * i) / 12, (ey if i == 11 else sy + (dy * (i + 1)) / 12)
    return sy


class EnvelopeContext:
    """The state DA §3.5 shares between the boundaries of one request: T0, U, the cached trial positions, φ and the
    first lord's index, the trial year models, E_struct (`edges`), the candidates {-U, 0, U} and both sides of every
    edge of E_struct (`k_base`), the runs of E_struct (`runs`) and, under Yoginī, its edges from Revatī to Aśvinī
    (members of every boundary's J_b)."""

    def __init__(self, system, jd, lat, lon, st, tree, U, nodes=DEFAULT_NODES):
        self.system, self.jd, self.lat, self.lon, self.st, self.tree, self.U = system, jd, lat, lon, st, tree, U
        self.model = tree.model
        self.sky = _Sky(jd, lat, lon, nodes)
        self._phi, self._index, self._seeds, self._models, self._layouts = {}, {}, {}, {}, {}
        if system == "chara":
            self.edges = chara_edges(self.sky, U, st["chara.variant"]) if U > 0 else set()
        else:
            self.edges = set()
            if U > 0:
                _changes(lambda k: _seed_class(system, st, self.seed_lon(k)), -U, U, self.edges)
        self.k_base = _grid(U, [0] + sorted(_pairs(self.edges)))
        self.runs = _runs(-U, U, sorted(self.edges))
        self.revati_to_ashvini = set()
        if system == "yogini":  # DA §3.4 J_b: the tables' only jump, Ulkā's end to Bhrāmarī's start
            self.revati_to_ashvini = {e for e in self.edges if _seed_class(system, st, self.seed_lon(e - 1)) == 26
                                      and _seed_class(system, st, self.seed_lon(e)) == 0}

    # --- nakṣatra systems: the seed and φ (DA §3.3)
    def seed_lon(self, k):
        if self.system == "vimshottari" and self.st["vimshottari.seed"] == "lagna":
            return self.sky.lon_of("As", k)
        return self.sky.lon_of("Mo", k)

    def anchor(self, k):
        """DA §3.5 (balanceMethod 'time'): the instant nearest 0 of the E_struct run that holds k: 0 in the run of 0,
        else its first instant e for k > 0 and its last e - 1 for k < 0."""
        if k > 0:
            return max((e for e in self.edges if 0 < e <= k), default=0)
        if k < 0:
            return min((e for e in self.edges if k < e <= 0), default=1) - 1
        return 0

    def phi(self, k):
        """φ(k) = cum(L0(k)) + years(L0(k)) x elapsed(k), from the trial chart's seed (DS §2.2, §2.6, §3, §4.2).
        Under the time method (Moon seed) the nakṣatra's ingress and egress are found once per E_struct run, at its
        anchor, and elapsed time is counted in exact ms from there (DA §3.5): φ(k) = φ(anchor) + years(L0) x
        ((k - anchor) / 86400000) / spanDays, spanDays DS §1.8's. Records i(k), the index of L0(k) in the order
        table."""
        if k not in self._phi:
            if self.st["dasha.balanceMethod"] == "time" and not lagna_seeded(self.system, self.st):
                a = self.anchor(k)
                if a not in self._seeds:
                    self._seeds[a] = d.nakshatra_seed(self.system, jd_at(self.jd, a), self.st, self.lat, self.lon)
                s = self._seeds[a]
                first = s["first"]
                phi_a = CUM[self.system][first] + s["n"] * s["elapsed"]
                self._phi[k] = phi_a + s["n"] * ((k - a) / MS) / s["spanDays"]
            else:
                first, self._phi[k] = self._phi_longitude(k)
            self._index[k] = NAKSHATRA[self.system][0].index(first)
        return self._phi[k]

    def lord_index(self, k):
        """DA §3.3 i(k): the index of the trial chart's first lord L0(k) in the system's order table (0..m - 1)."""
        self.phi(k)
        return self._index[k]

    def _phi_longitude(self, k):
        """(L0(k), φ(k)) from the seed longitude at jd(k) (balanceMethod 'longitude', or the Lagna seed, DS §2.6)."""
        st, jk, lam = self.st, jd_at(self.jd, k), self.seed_lon(k)
        if self.system == "vimshottari":
            s = d.vimshottari_seed(lam, jk, "longitude", st["vimshottari.startStar"])
            first = s["lord"]
        elif self.system == "yogini":
            s = d.yogini_seed(lam, jk, "longitude")
            first = s["yogini"]
        else:
            s = d.ashtottari_seed(lam, jk, st["ashtottari.nakshatraScheme"], "longitude")
            first = s["lord"]
        return first, CUM[self.system][first] + NAKSHATRA[self.system][1][first] * s["elapsed"]

    def walk(self, ks):
        """DA §3.5 step 3: ({k: Θ(k)}, {k: g(k)}) on the sorted candidates ks (0 among them), walked outward from
        Θ(0) = 0 and g(0) = 0: Θ by wrap(φ(k2) - φ(k1), C), g by wrap(i(k2) - i(k1), m) between consecutive members."""
        C, m = CYCLE[self.system], LORDS[self.system]
        th, g = {0: 0.0}, {0: 0}
        i0 = ks.index(0)
        for i in range(i0 + 1, len(ks)):
            a, b = ks[i - 1], ks[i]
            th[b] = th[a] + _wrap(self.phi(b) - self.phi(a), C)
            g[b] = g[a] + _wrap(self.lord_index(b) - self.lord_index(a), m)
        for i in range(i0 - 1, -1, -1):
            a, b = ks[i], ks[i + 1]
            th[a] = th[b] - _wrap(self.phi(b) - self.phi(a), C)
            g[a] = g[b] - _wrap(self.lord_index(b) - self.lord_index(a), m)
        return th, g

    def r_b(self, b):
        """DA §3.3 r_b = (i_b - i(0)) mod m: P_b's MD's place in T0's cycle, i_b the index of its lord."""
        m = LORDS[self.system]
        return (NAKSHATRA[self.system][0].index(b["md"]["key"]) - self.lord_index(0)) % m

    # --- Chara: the counterpart by cycle and key path (DA §3.3)
    def chara_year(self, b, k):
        if k not in self._layouts:
            self._layouts[k] = _chara_layout(self.sky.placements(k), self.st)
        md = b["md"]
        return _chara_start_year(self._layouts[k], md["cycle"], md["key"], b["child"])

    # --- the year-to-instant map of T(k) (DA §3.4)
    def model_at(self, k):
        if k == 0:
            return self.model
        if k not in self._models:
            jk = jd_at(self.jd, k)
            if self.model.year_length == "calendarYear":
                self._models[k] = d.CalendarYears(jk, trial_zone(self.model.zone, k))
            else:
                self._models[k] = d.TrueSolarYears(jk)
        return self._models[k]

    def shift(self, b, k, yk):
        """DA §3.4: shift_b(k) for the counterpart offset yk = y_b(k)."""
        if self.model.linear:
            return k / MS + (yk - b["y"]) * self.model.yd  # evaluated in this form
        inst = self.model_at(k).instant(yk)
        if inst is None:
            raise Refused("DATE_OUT_OF_RANGE", "dashaBoundaryEnvelope: a trial instant of the year map is undefined")
        return inst - self.model.instant(b["y"])

    def anniversaries(self, b):
        """DA §3.5 M_b: the union, over the runs [p, q] of E_struct, of floor(y_lo) .. floor(y_hi) + 1, y_lo and y_hi
        the least and greatest of y_b(p) and y_b(q) (y_b is monotonic on a run, s_b constant; constant for Chara)."""
        ys = self.years_at(b, self.k_base)
        out = set()
        for p, q in self.runs:
            out.update(range(math.floor(min(ys[p], ys[q])), math.floor(max(ys[p], ys[q])) + 2))
        return sorted(out)

    def candidates(self, b):
        """DA §3.5 steps 1-2: K_b, with E_cal(b) under calendarYear."""
        if self.model.year_length != "calendarYear" or self.U == 0:
            return self.k_base
        cal = _cal_edges(self.jd, self.model.zone, self.U, self.anniversaries(b))
        return sorted(set(self.k_base) | _pairs(cal))

    def years_at(self, b, ks):
        """{k: y_b(k)} on the sorted candidates ks (DA §3.3): for a nakṣatra system (y_b - Θ(k)) + C x s_b(k),
        evaluated in this form; for Chara the trial tree's own arithmetic."""
        if self.system == "chara":
            return {k: self.chara_year(b, k) for k in ks}
        C, m, r = CYCLE[self.system], LORDS[self.system], self.r_b(b)
        th, g = self.walk(ks)
        return {k: (b["y"] - th[k]) + C * _cycles(g[k], r, m) for k in ks}

    def jumps(self, b):
        """DA §3.4 J_b, ascending: for a nakṣatra system the E_struct edges e with s_b(e) != s_b(e - 1) and, under
        Yoginī, the E_struct edges from Revatī to Aśvinī; for Chara the E_struct edges e with y_b(e) != y_b(e - 1),
        compared exactly."""
        if self.system == "chara":
            return [e for e in sorted(self.edges) if self.chara_year(b, e) != self.chara_year(b, e - 1)]
        m, r = LORDS[self.system], self.r_b(b)
        _th, g = self.walk(self.k_base)
        moved = {e for e in self.edges if _cycles(g[e], r, m) != _cycles(g[e - 1], r, m)}
        return sorted(moved | self.revati_to_ashvini)

    def pieces(self, b, shifts):
        """DA §3.4 pieces of boundary b from {k: shift_b(k)} on K_b: the [min, max] over the members of K_b in each
        stretch (the runs of [-U, U] between the members of J_b), merged (_merged)."""
        spans = []
        for p, q in _runs(-self.U, self.U, self.jumps(b)):
            vals = [v for k, v in shifts.items() if p <= k <= q]
            spans.append([min(vals), max(vals)])
        return _merged(spans)


def counterpart_year(ctx, b, k):
    """DA §3.3 y_b(k) at any integer k in [-U, U]: for a nakṣatra system Θ(k) walked from 0 through the members of K_b
    between 0 and k (no edge lies between two consecutive ones); for Chara the trial layout at k."""
    ks = sorted(set(m for m in ctx.candidates(b) if min(0, k) <= m <= max(0, k)) | {0, k})
    return ctx.years_at(b, ks)[k]


def shift_at(ctx, b, k):
    """DA §3.4 shift_b(k) by the defining formula at any integer k in [-U, U] (the DA §3.7 checks)."""
    return ctx.shift(b, k, counterpart_year(ctx, b, k))


def envelope_context(system, jd, lat, lon, st, uncertainty_sec, time_known=True, tree=None, nodes=DEFAULT_NODES):
    """DA §3.1 refusals and the shared DA §3.5 state of a request (T0 computed unless given; nodes is
    core.nodes.type)."""
    if system not in SYSTEMS:
        raise ValueError("dasha_window oracle: system %r" % (system,))
    _check_int("uncertaintySec", uncertainty_sec, 0, MAX_UNCERTAINTY_SEC)
    if time_known is False:
        raise Refused("INVALID_INPUT", "dashaBoundaryEnvelope: the birth time is unknown")
    if lagna_seeded(system, st) and abs(lat) + true_obliquity(jd) >= POLAR_LIMIT_DEG:
        raise Refused("INVALID_INPUT", "dashaBoundaryEnvelope: the Lagna is not monotonic at this latitude")
    U = 1000 * uncertainty_sec
    if not (d.JD_MIN_USABLE <= jd_at(jd, -U) and jd_at(jd, U) <= d.JD_MAX_USABLE):
        raise Refused("DATE_OUT_OF_RANGE", "dashaBoundaryEnvelope: a trial instant is outside the ephemeris")
    t0 = tree if tree is not None else tree_of(system, jd, lat, lon, st, nodes)
    return EnvelopeContext(system, jd, lat, lon, st, t0, U, nodes)


def boundary_envelope(system, jd, lat, lon, st, uncertainty_sec, depth, start_jd, end_jd, time_known=True,
                      tree=None, nodes=DEFAULT_NODES):
    """DA §3: the envelope of every boundary of the window at depth 1..3 and its pieces (DA §3.4), with E_struct (DA
    §7.2 edges_ms)."""
    if depth not in (1, 2, 3) or isinstance(depth, bool):
        raise ValueError("dasha_window oracle: depth %r is not 1, 2 or 3" % (depth,))
    _check_window(start_jd, end_jd)
    ctx = envelope_context(system, jd, lat, lon, st, uncertainty_sec, time_known, tree, nodes)
    out = []
    for b in boundaries(ctx.tree, start_jd, end_jd, depth):
        ks = ctx.candidates(b)
        ys = ctx.years_at(b, ks)
        shifts = {k: ctx.shift(b, k, ys[k]) for k in ks}
        out.append({"path": b["path"], "level": b["level"], "jd": b["jd"],
                    "shift_minus_days": min(shifts.values()) + 0.0, "shift_plus_days": max(shifts.values()) + 0.0,
                    "pieces": ctx.pieces(b, shifts)})
    dev = max((max(-x["shift_minus_days"], x["shift_plus_days"]) for x in out), default=0.0) + 0.0
    return {"system": system, "uncertainty_sec": uncertainty_sec, "edges_ms": sorted(ctx.edges),
            "boundaries": out, "max_dev_days": dev}


# ---------------------------------------------------------------------------------------------------------------------
# DA §4 the window
# ---------------------------------------------------------------------------------------------------------------------


def meets(p, a, b):
    """DA §4: P meets [a, b) iff P.start < b and (P.end > a, or P.start = P.end and P.start >= a)."""
    s, e = p["start_jd"], p["end_jd"]
    return s < b and (e > a or (s == e and s >= a))


def window_of(tree, start_jd, end_jd, depth):
    """DA §4: the MDs that meet the window, in tree order, each period of level < d = min(depth, levels) with
    "children": exactly its children that meet the window; copies of T0's periods (or of the lazy expansion's)."""
    dd = min(depth, tree.levels)

    def take(p):
        out = {k: v for k, v in p.items() if k != "sub"}
        if p["level"] < dd:
            out["children"] = [take(c) for c in tree.children(p) if meets(c, start_jd, end_jd)]
        return out

    return [take(p) for p in tree.periods if meets(p, start_jd, end_jd)]


def expand_dasha_window(system, jd, lat, lon, st, start_jd, end_jd, depth, time_known=True, nodes=DEFAULT_NODES):
    """DA §4: the request (IC §6: depth an integer 1..5; the window); INVALID_INPUT under an unknown time."""
    if system not in SYSTEMS:
        raise ValueError("dasha_window oracle: system %r" % (system,))
    _check_int("depth", depth, 1, 5)
    _check_window(start_jd, end_jd)
    if time_known is False:
        raise Refused("INVALID_INPUT", "expandDashaWindow: the birth time is unknown")
    return window_of(tree_of(system, jd, lat, lon, st, nodes), start_jd, end_jd, depth)


def flatten(periods, jd_birth, prefix=()):
    """DA §7.2 Win: the nested window in pre-order, each {"path" (the key path), "start_jd", "end_jd", "before_birth"
    (end <= jdBirthUt, DS §0.5), "zero_length"}."""
    out = []
    for p in periods:
        path = list(prefix) + [p["key"]]
        out.append({"path": path, "start_jd": p["start_jd"], "end_jd": p["end_jd"],
                    "before_birth": p["end_jd"] <= jd_birth, "zero_length": p["start_jd"] == p["end_jd"]})
        out += flatten(p.get("children", []), jd_birth, path)
    return out


# ---------------------------------------------------------------------------------------------------------------------
# DA §7.2 the dump section
# ---------------------------------------------------------------------------------------------------------------------


def _env(system, case, st, nodes, tree, U_sec, depth, start_jd, end_jd):
    try:
        env = boundary_envelope(system, case["jd_ut"], case["lat"], case["lon"], st, U_sec, depth, start_jd, end_jd,
                                tree=tree, nodes=nodes)
    except Refused as r:
        return {"refused": r.code}
    return {"start_jd": start_jd, "end_jd": end_jd, "depth": depth, "edges_ms": env["edges_ms"],
            "boundaries": env["boundaries"], "max_dev_days": env["max_dev_days"]}


def dasha_window_ext(case):
    """ARCHITECTURE "Extension: dasha-window-ext" (DA §7.2) for one dump case, calc patch applied (the dasha leaves of
    dashas.DUMP_LEAVES and core.nodes.type; calendarYear reads the case's calendar zone, dashas.case_calendar_zone)."""
    jd = case["jd_ut"]
    st = d.dump_dasha_settings(case)
    nodes = dump_settings.value("core.nodes.type", DEFAULT_NODES)
    if nodes not in NODE_BODY:
        raise ValueError("dasha_window oracle: core.nodes.type %r" % (nodes,))
    trees = {s: tree_of(s, jd, case["lat"], case["lon"], st, nodes) for s in SYSTEMS}
    out = {}
    for name, U_sec, depth in ENVELOPES:
        sec = {}
        for s in SYSTEMS:
            if name == "envelope_300":
                chain = d.dasha_at(trees[s], jd, 1, "right")["chain"]  # DS §2.5: the T0 MD that contains jdUt
                if not chain:
                    sec[s] = None  # no MD contains jdUt (R1)
                    continue
                start_jd, end_jd = chain[0]["start_jd"], chain[0]["end_jd"]
            else:
                start_jd, end_jd = jd - ENVELOPE_21600_SPAN[0], jd + ENVELOPE_21600_SPAN[1]
            sec[s] = _env(s, case, st, nodes, trees[s], U_sec, depth, start_jd, end_jd)
        out[name] = sec
    out["window"] = {s: flatten(window_of(trees[s], jd, jd + WINDOW_DAYS, WINDOW_DEPTH), jd) for s in SYSTEMS}
    return out
