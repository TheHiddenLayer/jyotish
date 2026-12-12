"""Independent oracle: kāraka order stability (JA1), the advancement range (JA2) and the kāraka day (JA4) of package
IR-JA, and its `karaka-stability-ext` cross-check section (with JA3, jaimini.karaka_alternates).

Written only from docs/spec/redesign/IR-JA.md (cited IR-JA §x), with the chara kāraka rule of docs/spec/jaimini-misc.md
§6.1 (jaimini.karaka_advancement, jaimini.KARAKA_NAMES), the kārakāṃśa's D9 sign of §6.2 (vargas.varga_sign, vargas
§2) and the body longitudes of docs/spec/astro-core.md §2.1 (astro.body_position under the sidereal mode of the
settings). The TypeScript sources of the package were not read (N-version discipline).

The grid (IR-JA §1). Every result lives on a 1-ms grid k -> base + k / 86400000 (the quotient first, then the sum):
base t0 (the chart's instant) for JA1 and JA2, base U0 (the unknown-time window's start) for JA4. A change "at k" is
c(k - 1) != c(k). For a participant P (Su..Sa, and Ra under 'eight'; never Ke): sign = floor(norm(lon) / 30), d the
degrees in it, adv = d (Ra 30 - d), key = adv ('full') or floor(adv * 3600) ('arcsecond'), slot = the number of
participants with a strictly greater key (the index into the scheme's kāraka names). The kāraka map is the slots of all
participants; it changes iff some pair's key relation (>, =, <) changes.

Method (IR-JA §2.3's search, normative so that both implementations find the same changes, with §3.3 and §5.3; on the
integer grid):
- samples every SAMPLE_MS from the range's start while before its end, then its end (IR-JA §2.3 step 1);
- a station of P is the grid step (c, c + 1) across which P's longitude speed changes sign, found by integer bisection
  between two consecutive samples whose speeds differ in sign: IR-JA §1's station bracket, whose bisection is
  normative because the speed's sign flickers near a station (IR-JA §3.3, §11 Q20). Rāhu's speed is always the
  geocentric call's, the rate of his longitude (IR-JA §1 Speeds, §11 Q23). Between stations P's longitude is
  monotonic, and so are its D1 sign (cyclically), its D9 part, its advancement within a sign and its key;
- a function that is monotonic on a grid range changes exactly at the steps that a recursive halving finds, keeping
  every sub-range whose two ends differ (_steps). This gives the wraps (D1 sign changes), the D9 part changes and the
  arcsecond key steps;
- a pair's difference h = adv_P - adv_Q is monotonic and continuous between the two participants' stations and wraps
  and the pair's equal-rate steps (a sign change of the difference of their advancement rates, Ra's rate being minus
  his speed, located like a station). There the relation under 'full' is monotonic (<, =, > in turn). Under
  'arcsecond' the relation is '>' while h > BAND and '<' while h < -BAND (BAND = 2″, a margin over the 1″ within which
  the keys can tie), and inside the band it can change only where key_P or key_Q steps;
- every step found, and every junction step (c, c + 1) between two such ranges, is a candidate. A candidate k is a
  change iff the full state (the slots; for JA4 also the kārakāṃśa value) differs at k - 1 and at k;
- an advancement range is the min and max over critical instants: a piece's or stretch's ends, both sides of each cut
  inside it, and for JA2 the chart's instant k = 0 (IR-JA §3.2, §5.2, §11 Q24).
Completeness rests on IR-JA §2.3's assumptions: at most one station per participant and one equal-rate instant per pair
in each sample step. The true node's short reversals can break the first (IR-JA §2.3, the bounded exception).
"""

import math

import astro
import dump_settings
import jaimini
import vargas as V

MS_PER_DAY = 86400000  # AC §1.4.3: the grid step is 1 ms
SAMPLE_MS = 600000  # IR-JA §2.3 step 1, §3.3 step 1, §5.3
EPS_MS = 1  # IR-JA §1: every change is bracketed by the grid instants k - 1 and k
BAND = 2.0 / 3600.0  # degrees: outside |h| <= BAND the arcsecond keys of a pair cannot tie or reverse
CANON = astro.SEVEN + ["Ra"]  # IR-JA §1 CANON: Su Mo Ma Me Ju Ve Sa Ra
SCHEMES = jaimini.CHOICES["jaimini.karaka.scheme"]  # the settings enum's order (IR-JA §4.1)
TIE_PRECISIONS = jaimini.CHOICES["jaimini.karaka.tiePrecision"]
WINDOW_SEC_MAX = 7200  # IC §6: windowSec 1..7200 (IR-JA §2.1 item 2)
UNCERTAINTY_SEC_MAX = 21600  # IC §6: uncertaintySec 0..21600 (IR-JA §3.1 item 2)
SOURCE = "jaimini-misc §6.1, §6.2; IR-JA §5"  # IR-JA §6: KarakaDay.source

# The section's settings and their defaults (IR-JA §1 Positions, §8 Variant sweep)
DEFAULTS = {
    "jaimini.karaka.scheme": "eight",
    "jaimini.karaka.tiePrecision": "full",
    "core.nodes.type": "mean",
    "core.positions.topocentric": False,
    "core.ayanamsa.mode": "LAHIRI",
}
_SKY_LEAVES = ("core.nodes.type", "core.positions.topocentric", "core.ayanamsa.mode")

# py/dump_settings.py: the calc-patch leaves the section implements (IR-JA §8: exactly these five)
VARIANTS = {"karaka-stability-ext": sorted(DEFAULTS)}


def settings(patch=None):
    """DEFAULTS, then the current dump case's calc patch (dump_settings.value), then `patch` ({dotted path: value});
    validated (the sky leaves by astro.sky_settings)."""
    s = {k: dump_settings.value(k, v) for k, v in DEFAULTS.items()}
    for k, v in (patch or {}).items():
        if k not in DEFAULTS:
            raise ValueError("unknown karaka_stability setting %r" % k)
        s[k] = v
    if s["jaimini.karaka.scheme"] not in SCHEMES:
        raise ValueError("invalid jaimini.karaka.scheme %r" % (s["jaimini.karaka.scheme"],))
    if s["jaimini.karaka.tiePrecision"] not in TIE_PRECISIONS:
        raise ValueError("invalid jaimini.karaka.tiePrecision %r" % (s["jaimini.karaka.tiePrecision"],))
    astro.sky_settings({k: s[k] for k in _SKY_LEAVES})
    return s


def participants(scheme):
    """IR-JA §1 parts(scheme): Su..Sa, plus Ra under 'eight' (JM §6.1)."""
    return CANON if scheme == "eight" else astro.SEVEN


# ---------------------------------------------------------------------------------------------------------------------
# One grid
# ---------------------------------------------------------------------------------------------------------------------


class _Grid:
    """The participants' positions on the grid k -> base + k / 86400000 under settings s at geo = (lat, lon, alt) (the
    place is read only for topocentric positions). Positions are cached by (graha, k). Constructing a grid applies the
    settings' sidereal mode (global SE state)."""

    def __init__(self, base, geo, s):
        lat, lon, alt = geo
        self.base = base
        self.scheme = s["jaimini.karaka.scheme"]
        self.arcsecond = s["jaimini.karaka.tiePrecision"] == "arcsecond"
        self.parts = participants(self.scheme)
        self.names = jaimini.KARAKA_NAMES[self.scheme]
        self.topo = (lon, lat, alt) if s["core.positions.topocentric"] else None
        self.node = s["core.nodes.type"]
        self._pos = {}
        astro.apply_sidereal_mode(astro.sky_settings({k: s[k] for k in _SKY_LEAVES}))

    def jd(self, k):
        """IR-JA §1: jd(k) = base + k / 86400000."""
        return self.base + k / MS_PER_DAY

    def pos(self, p, k):
        """(λ, speed) of graha p at grid instant k. λ is the chart's longitude (AC §2.1). The speed is the same call's,
        except Rāhu's, which is always the call without FLG_TOPOCTR (IR-JA §1 Speeds: under FLG_TOPOCTR SE returns
        the node's longitude unchanged, with a speed that is not its rate)."""
        v = self._pos.get((p, k))
        if v is None:
            jd = self.jd(k)
            b = astro.body_position(jd, p, self.topo, self.node)
            speed = b["speedLon"]
            if p == "Ra" and self.topo is not None:
                speed = astro.body_position(jd, p, None, self.node)["speedLon"]
            v = self._pos[(p, k)] = (b["lon"], speed)
        return v

    def lon(self, p, k):
        return self.pos(p, k)[0]

    def sign(self, p, k):
        """The D1 sign, floor(norm(λ) / 30)."""
        return astro.sign_index(self.lon(p, k))

    def adv(self, p, k):
        """JM §6.1 advancement: d, or 30 - d for Ra."""
        return jaimini.karaka_advancement(p, self.lon(p, k))

    def key(self, p, k):
        """IR-JA §1 key: adv ('full') or floor(adv * 3600) ('arcsecond'; the product in float64, then the floor)."""
        a = self.adv(p, k)
        return math.floor(a * 3600.0) if self.arcsecond else a

    def rate(self, p, k):
        """The advancement's rate: the speed, or minus the speed for Ra."""
        v = self.pos(p, k)[1]
        return -v if p == "Ra" else v

    def d9_part(self, p, k):
        """9 * sign + the D9 part (vargas §1.2-§1.3): changes exactly where the D9 sign's inputs change."""
        s, d = V.split_longitude(self.lon(p, k))
        return 9 * s + V.part_index(d, 9)

    def slots(self, k):
        """{P: slot} at k: the number of participants with a strictly greater key (IR-JA §1)."""
        keys = {p: self.key(p, k) for p in self.parts}
        return {p: sum(1 for q in self.parts if keys[q] > keys[p]) for p in self.parts}

    def slot_list(self, k):
        slots = self.slots(k)
        return [slots[p] for p in self.parts]

    def karakamsha(self, k):
        """IR-JA §5.2 value(k): [(AK, D9 sign of its actual longitude)] for a single AK, else [(P, None)] for each AK
        group member in CANON order (JM §6.2: ambiguous)."""
        slots = self.slots(k)
        ak = [p for p in self.parts if slots[p] == 0]
        if len(ak) == 1:
            return [(ak[0], V.varga_sign(self.lon(ak[0], k), "D9"))]
        return [(p, None) for p in ak]


def order_of(parts, slots):
    """IR-JA §1 order: the participants most advanced first, equal keys in CANON order."""
    return sorted(parts, key=lambda p: slots[p])


def tie_groups(parts, slots):
    """IR-JA §1 tie groups (two or more participants with one slot), each in CANON order, in slot order."""
    out = []
    for r in sorted(set(slots.values())):
        group = [p for p in parts if slots[p] == r]
        if len(group) > 1:
            out.append(group)
    return out


# ---------------------------------------------------------------------------------------------------------------------
# The walk (IR-JA §2.3, §5.3)
# ---------------------------------------------------------------------------------------------------------------------


def _samples(k0, k1):
    """IR-JA §2.3 step 1: k0 + j * SAMPLE_MS while < k1, then k1."""
    return list(range(k0, k1, SAMPLE_MS)) + [k1]


def _bisect_last(pred, a, b):
    """The k in [a, b) with pred(k) true and pred(k + 1) false, given pred(a) true and pred(b) false."""
    while b - a > 1:
        m = (a + b) // 2
        if pred(m):
            a = m
        else:
            b = m
    return a


def _steps(f, a, b):
    """Every k in (a, b] with f(k) != f(k - 1), for an f that never returns to a value it has left on [a, b] (as a
    monotonic function does): a sub-range whose two ends agree holds no step."""
    out, todo = [], [(a, b, f(a), f(b))]
    while todo:
        x, y, fx, fy = todo.pop()
        if fx == fy:
            continue
        if y - x == 1:
            out.append(y)
            continue
        m = (x + y) // 2
        fm = f(m)
        todo.append((m, y, fm, fy))
        todo.append((x, m, fx, fm))
    return out


def _runs(k0, k1, cuts, ks):
    """The maximal ranges of [k0, k1] that contain no junction step (c, c + 1) for c in cuts, each as its bracket
    points: its two ends and the samples strictly inside it."""
    bounds, a = [], k0
    for c in sorted(set(cuts)):
        if k0 <= c < k1:
            bounds.append((a, c))
            a = c + 1
    bounds.append((a, k1))
    return [[x] + [k for k in ks if x < k < y] + ([y] if y > x else []) for x, y in bounds]


def _steps_in(f, runs):
    """The steps of f inside the runs (f monotonic on each run), not across the junctions between them."""
    out = []
    for pts in runs:
        for x, y in zip(pts, pts[1:]):
            out.extend(_steps(f, x, y))
    return out


def _changes(f, runs):
    """Every k with f(k) != f(k - 1) over the runs and across their junctions (f monotonic on each run)."""
    out = _steps_in(f, runs)
    out.extend(r1[0] for r0, r1 in zip(runs, runs[1:]) if f(r0[-1]) != f(r1[0]))
    return sorted(out)


def _sign_changes(ks, value):
    """The junction steps (as their left instants c) at which value(k) > 0 changes between consecutive samples, each
    located by integer bisection."""
    out = []
    for a, b in zip(ks, ks[1:]):
        up = value(a) > 0
        if (value(b) > 0) != up:
            out.append(_bisect_last(lambda k, up=up: (value(k) > 0) == up, a, b))
    return out


def _cmp(a, b):
    return (a > b) - (a < b)


class _Walk:
    """The structure of one grid range [k0, k1] (k0 <= k1): every participant's stations (left instants c of the
    junction steps), its monotonic runs and its wraps (the k of each D1 sign change)."""

    def __init__(self, g, k0, k1):
        self.g, self.k0, self.k1 = g, k0, k1
        self.ks = _samples(k0, k1)
        self.stations, self.runs, self.wraps = {}, {}, {}
        for p in g.parts:
            self.stations[p] = _sign_changes(self.ks, lambda k, p=p: g.pos(p, k)[1])
            self.runs[p] = _runs(k0, k1, self.stations[p], self.ks)
            self.wraps[p] = _changes(lambda k, p=p: g.sign(p, k), self.runs[p])

    def adv_cuts(self, p):
        """The junction steps between which adv_P is monotonic and continuous: its stations and wraps."""
        return self.stations[p] + [w - 1 for w in self.wraps[p]]

    def extremes(self, p, a, b, at=()):
        """(min, max) of adv_P over the critical instants of a..b (a <= b; IR-JA §3.2, §5.2): a, b, both sides of each
        cut inside (station brackets and wraps), between which adv_P is monotonic, and each instant of `at` in a..b
        (JA2's k = 0)."""
        pts = [a, b] + [k for k in at if a <= k <= b]
        for c in self.adv_cuts(p):
            if a <= c < b:
                pts += [c, c + 1]
        vals = [self.g.adv(p, k) for k in pts]
        return min(vals), max(vals)

    def _pair_candidates(self, p, q):
        """The instants at which the key relation of p and q can change (IR-JA §2.3 steps 4-5)."""
        g, ks = self.g, self.ks
        equal = _sign_changes(ks, lambda k: g.rate(p, k) - g.rate(q, k))
        cuts = self.adv_cuts(p) + self.adv_cuts(q) + equal
        runs = _runs(self.k0, self.k1, cuts, ks)
        out = [c + 1 for c in equal]  # junction steps; the stations' and wraps' are candidates of their own
        if not g.arcsecond:
            out += _steps_in(lambda k: _cmp(g.adv(p, k), g.adv(q, k)), runs)
            return out

        def band(k):
            h = g.adv(p, k) - g.adv(q, k)
            return (h > BAND) - (h < -BAND)

        for pts in runs:
            edges = sorted(_steps_in(band, [pts]))
            out += edges
            for lo, hi in zip([pts[0]] + edges, [e - 1 for e in edges] + [pts[-1]]):
                if lo < hi and band(lo) == 0:
                    sub = [lo] + [k for k in pts if lo < k < hi] + [hi]
                    out += _steps_in(lambda k: g.key(p, k), [sub])
                    out += _steps_in(lambda k: g.key(q, k), [sub])
        return out

    def changes(self, state, d9=False):
        """Every k in (k0, k1] with state(k - 1) != state(k), from the candidates: the wraps, the stations' junction
        steps, every pair's relation candidates and, with d9, every participant's D9 part changes."""
        g, parts = self.g, self.g.parts
        cands = set()
        for p in parts:
            cands.update(self.wraps[p])
            cands.update(c + 1 for c in self.stations[p])
            if d9:
                cands.update(_changes(lambda k, p=p: g.d9_part(p, k), self.runs[p]))
        for i, p in enumerate(parts):
            for q in parts[i + 1:]:
                cands.update(self._pair_candidates(p, q))
        return [k for k in sorted(cands) if self.k0 < k <= self.k1 and state(k - 1) != state(k)]


# ---------------------------------------------------------------------------------------------------------------------
# JA1: kāraka order stability (IR-JA §2)
# ---------------------------------------------------------------------------------------------------------------------


def _check_ms(ms, lo_sec, hi_sec, message):
    if isinstance(ms, bool) or not isinstance(ms, int) or ms % 1000 != 0 or not lo_sec <= ms // 1000 <= hi_sec:
        raise ValueError(message)


def event_at(g, k):
    """IR-JA §2.2 event(k), from the states at k - 1 and k."""
    parts = g.parts
    s0, s1 = g.slots(k - 1), g.slots(k)
    wrapped = [p for p in parts if g.sign(p, k - 1) != g.sign(p, k)]
    named = set(wrapped)
    for i, p in enumerate(parts):
        for q in parts[i + 1:]:
            if p in wrapped or q in wrapped:
                continue
            if _cmp(g.key(p, k - 1), g.key(q, k - 1)) != _cmp(g.key(p, k), g.key(q, k)):
                named.update((p, q))
    before, after = order_of(parts, s0), order_of(parts, s1)
    ties0, ties1 = tie_groups(parts, s0), tie_groups(parts, s1)
    return {
        "atMs": k,
        "jdUt": g.jd(k),
        "kind": "wrap" if wrapped else "cross",
        "grahas": [p for p in parts if p in named],
        "moves": [{"graha": p, "fromRank": s0[p], "toRank": s1[p]} for p in after if s0[p] != s1[p]],
        "tiesStarted": [t for t in ties1 if t not in ties0],
        "tiesEnded": [t for t in ties0 if t not in ties1],
        "before": before,
        "after": after,
    }


def _order_stability(g, w_ms):
    walk = _Walk(g, -w_ms, w_ms)
    return {"windowSec": w_ms // 1000, "scheme": g.scheme, "epsMs": EPS_MS,
            "events": [event_at(g, k) for k in walk.changes(g.slot_list)]}


def order_stability(t0, geo, s, w_ms):
    """IR-JA §2.2 (JA1): KarakaOrderStability {windowSec, scheme, epsMs, events} for the chart instant t0 (JD UT1),
    geo = (lat, lon, alt) and settings s (settings()), over (-w_ms, w_ms] on t0's grid; w_ms = 1000 * windowSec."""
    _check_ms(w_ms, 1, WINDOW_SEC_MAX, "karakaOrderStability: windowSec must be an integer from 1 to 7200")
    return _order_stability(_Grid(t0, geo, s), w_ms)


# ---------------------------------------------------------------------------------------------------------------------
# JA2: the advancement range (IR-JA §3)
# ---------------------------------------------------------------------------------------------------------------------


def merge_intervals(intervals):
    """IR-JA §3.2: sort by lo, then merge an interval into the previous one when its lo <= the previous hi."""
    out = []
    for lo, hi in sorted(intervals):
        if out and lo <= out[-1][1]:
            out[-1][1] = max(out[-1][1], hi)
        else:
            out.append([lo, hi])
    return out


def _advancement_range(g, u_ms):
    walk = _Walk(g, -u_ms, u_ms)
    by = {}
    for p in g.parts:
        cuts = walk.wraps[p]
        pieces = zip([-u_ms] + cuts, [w - 1 for w in cuts] + [u_ms])
        by[p] = {"intervals": merge_intervals([list(walk.extremes(p, a, b, at=(0,))) for a, b in pieces]),
                 "ends": [g.adv(p, -u_ms), g.adv(p, u_ms)], "wraps": len(cuts) > 0}
    return {"uncertaintySec": u_ms // 1000, "byPlanet": by}


def advancement_range(t0, geo, s, u_ms):
    """IR-JA §3.2 (JA2): AdvancementRange {uncertaintySec, byPlanet} over the closed window [-u_ms, u_ms] of t0's grid,
    byPlanet in CANON order over the scheme's participants; u_ms = 1000 * uncertaintySec. k = 0 is a critical instant
    of its piece, so each participant's chart advancement lies in one of its intervals."""
    _check_ms(u_ms, 0, UNCERTAINTY_SEC_MAX, "advancementRange: uncertaintySec must be an integer from 0 to 21600")
    return _advancement_range(_Grid(t0, geo, s), u_ms)


# ---------------------------------------------------------------------------------------------------------------------
# JA4: the kāraka day (IR-JA §5)
# ---------------------------------------------------------------------------------------------------------------------


def grid_length(U0, U1):
    """IR-JA §1: n = min{k : U0 + k / 86400000 >= U1}; the window's grid instants are k = 0 .. n - 1."""
    n = max(0, int((U1 - U0) * MS_PER_DAY))
    while n > 0 and U0 + (n - 1) / MS_PER_DAY >= U1:
        n -= 1
    while U0 + n / MS_PER_DAY < U1:
        n += 1
    return n


def _runs_of(value, changes, n):
    """The maximal runs [a, b) of [0, n) with constant value(k), cut at the change instants where value differs."""
    cuts = [k for k in changes if value(k - 1) != value(k)]
    return list(zip([0] + cuts, cuts + [n]))


def karaka_day(U0, U1, geo, s):
    """IR-JA §5.2 (JA4) over the window [U0, U1) (JD UT1, U0 < U1) on its grid tau(k) = U0 + k / 86400000:
    {scheme, window {start, end}, n, ranks, karakamsha, epsMs, source}. Stretches and kārakāṃśa entries carry their run
    as startMs = a and endMs = b (the dump's start_ms and end_ms; tau(a), or U1 when b = n, as JD)."""
    if not U0 < U1:
        raise ValueError("karaka_day needs U0 < U1")
    g = _Grid(U0, geo, s)
    n = grid_length(U0, U1)
    walk = _Walk(g, 0, n - 1)
    changes = walk.changes(lambda k: (g.slot_list(k), g.karakamsha(k)), d9=True)
    ranks = []
    for r, name in enumerate(g.names):
        def holders(k, r=r):
            slots = g.slots(k)
            return [p for p in g.parts if slots[p] == r]

        stretches = []
        for a, b in _runs_of(holders, changes, n):
            held = holders(a)
            if not held:
                stretches.append({"planet": None, "startMs": a, "endMs": b, "advancement": None})
            for p in held:
                lo, hi = walk.extremes(p, a, b - 1)
                stretches.append({"planet": p, "startMs": a, "endMs": b, "advancement": {"lo": lo, "hi": hi}})
        ranks.append({"karaka": name, "stretches": stretches})
    karakamsha = [{"startMs": a, "endMs": b, "atmakaraka": p, "d9Sign": sign}
                  for a, b in _runs_of(g.karakamsha, changes, n) for p, sign in g.karakamsha(a)]
    return {"scheme": g.scheme, "window": {"start": U0, "end": U1}, "n": n, "ranks": ranks,
            "karakamsha": karakamsha, "epsMs": EPS_MS, "source": SOURCE}


# ---------------------------------------------------------------------------------------------------------------------
# The cross-check section (IR-JA §8)
# ---------------------------------------------------------------------------------------------------------------------

DUMP_WINDOW_SEC = WINDOW_SEC_MAX  # IR-JA §8: JA1 and JA2 at the validators' maxima
DUMP_UNCERTAINTY_SEC = UNCERTAINTY_SEC_MAX


def case_window(case):
    """IR-JA §8 (unknown-ext's window, UT-12): x = jd_ut + 0.5 + o/24, JDN = floor(x), U0 = JDN - 0.5 - o/24,
    U1 = U0 + 1, with the case's fixed offset o (hours)."""
    o = float(case.get("tz_offset_hours", 0.0))
    jdn = math.floor(case["jd_ut"] + 0.5 + o / 24)
    U0 = jdn - 0.5 - o / 24
    return U0, U0 + 1


def karaka_stability_ext(case):
    """IR-JA §8 `karaka-stability-ext` for one dump case, under its dump_settings.calc patch (read inside case_scope)."""
    s = settings()
    geo = (case["lat"], case["lon"], float(case.get("alt", 0.0) or 0.0))
    g = _Grid(case["jd_ut"], geo, s)
    lons = {p: g.lon(p, 0) for p in CANON}
    alternates = jaimini.karaka_alternates(lons, s["jaimini.karaka.scheme"], s["jaimini.karaka.tiePrecision"])
    ja1 = _order_stability(g, DUMP_WINDOW_SEC * 1000)
    ja2 = _advancement_range(g, DUMP_UNCERTAINTY_SEC * 1000)
    U0, U1 = case_window(case)
    ja4 = karaka_day(U0, U1, geo, s)
    return {
        "alternates": [[a["scheme"], [[e["karaka"], e["planet"], e["advancement"]] for e in a["assignments"]]]
                       for a in alternates],
        "order_stability": {
            "window_sec": ja1["windowSec"], "eps_ms": ja1["epsMs"],
            "events": [[e["atMs"], e["kind"], e["grahas"], [[m["graha"], m["fromRank"], m["toRank"]] for m in e["moves"]],
                        e["tiesStarted"], e["tiesEnded"], e["before"], e["after"]] for e in ja1["events"]]},
        "advancement_range": {
            "uncertainty_sec": ja2["uncertaintySec"],
            "by_planet": [[p, v["intervals"], v["ends"], v["wraps"]] for p, v in ja2["byPlanet"].items()]},
        "karaka_day": {
            "window_start_jd": U0, "window_end_jd": U1, "window_ms": ja4["n"], "eps_ms": ja4["epsMs"],
            "source": ja4["source"],
            "ranks": [[r["karaka"], [[x["planet"], x["startMs"], x["endMs"],
                                      x["advancement"]["lo"] if x["advancement"] else None,
                                      x["advancement"]["hi"] if x["advancement"] else None]
                                     for x in r["stretches"]]] for r in ja4["ranks"]],
            "karakamsha": [[x["startMs"], x["endMs"], x["atmakaraka"], x["d9Sign"]] for x in ja4["karakamsha"]]},
    }
