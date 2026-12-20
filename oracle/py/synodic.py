"""Independent oracle: the synodic cycle (request SU1 `synodicCycle`), the leg sense of SU1's six grahas that SU2's
elongation series carries (SU §4.1, SCOPE C3, C29) and the `synodic-ext` cross-check section (package IR-SU, "+O").

Written only from docs/spec/redesign/IR-SU.md (cited as SU §x), with existing oracle helpers for the quantities the
spec delegates elsewhere:
- astro.py: the chart's position function pos(t, B) = `body_position` (the single calc_ut call of the chart, sidereal,
  topocentric under core.positions.topocentric; SU §0.2), signedDiff (AC §1.4), the settings snapshot `sky_settings`
  and the sidereal-mode set-up, and the usable range JD_MIN / JD_MAX (AC §1.3.1: 2378496.548 / 2597641.493);
- dignity.py: `combustion_orbs` (SU3, SU §3: the orb of each motion) and `graha_settings` (the combustion leaves);
- dump_settings.py: the dump case's calc patch.
The TypeScript sources of the package (src/engine/synodic.ts, src/engine/dumpExt/synodic.ts, src/engine/dignity.ts)
were NOT read (N-version discipline, plan-fixes §0.2 rule 2).

Instants are jdUt (UT1 JD, float64). A grid point is an integer JD UT; grid interval I_k = [k, k + 1] (SU §2.2).

Public entry points:
    settings(overrides)                                    -> flat settings dict (SU §1)
    synodic_cycle(body, jd_ut, overrides, place, signal)   -> SynodicCycle (SU §1-§2)
    sense_points(start, end)                               -> the points of the step-1 grid over a window (SU §4.1)
    leg_sense(body, start, end, s)                         -> ElongationSeries.sense, or None (SU §4.1)
    synodic_ext(case)                                      -> the `synodic-ext` dump object (SU §8.1)
    TOLERANCE(path), VARIANTS                              -> compare.py / dump.py hooks (SU §8.1)
"""

import math

import astro
import dignity as dg
import dump_settings

# ---------------------------------------------------------------------------------------------
# SU §1 inputs; SU §0.2 notation
# ---------------------------------------------------------------------------------------------

BODIES = ("Mo", "Ma", "Me", "Ju", "Ve", "Sa")  # SU §1 (and the dump order, SU §8.1)
REFUSED = ("Su", "Ra", "Ke")  # SU §1: INVALID_INPUT
INFERIOR = ("Me", "Ve")  # conjSup / conjInf, greatest elongations, the far and near legs (SU §2.2, §2.6)
START_KIND = {"Mo": "conj", "Ma": "conj", "Me": "conjSup", "Ju": "conj", "Ve": "conjSup", "Sa": "conj"}  # SU §2.3
SENSE = {"Mo": "east", "Ma": "west", "Ju": "west", "Sa": "west"}  # SU §2.6, one leg

MS = 1.0 / 86400000.0  # SU §0.2: 1 ms in days
CANCEL_CHECK_EVALS = 1000  # SU §1: the signal is polled every 1 000 position evaluations
GRID_MIN = math.ceil(astro.JD_MIN)  # SU §1: the grid points inside the range, 2378497 ... 2597641
GRID_MAX = math.floor(astro.JD_MAX)

# SU §2.5 tie order at equal instants
RANK_FLIP, RANK_CONJ, RANK_ELONG, RANK_STATION, RANK_SWITCH = range(5)

# SU §2.8
SOURCE = ("IR-SU §2: elongation from the Sun in the chart frame · combustion astro-core §7.2 (Sūrya Siddhānta "
          "9.2–9.9, 10.1) · stations transits §2–§3")

# ---------------------------------------------------------------------------------------------
# SU §1 settings; SU §8.1 the calc-patch leaves this section implements
# ---------------------------------------------------------------------------------------------

MEASURES = ("longitude", "kalamsha")  # astro-core §7.2 core.combustion.measure (SU §2.4 item 6)
MEASURE_KEY = "core.combustion.measure"
ORB_LEAVES = ["core.combustion.orbs.%s.%s" % (p, m) for p in ("Mo", "Ma", "Me", "Ju", "Ve")
              for m in ("direct", "retrograde")]

# SU §8.1: core.ayanamsa.mode is not declared, as in transits.py (it waits on astro.PENDING_LEAVES, AC §6.6), although
# e does not depend on it.
VARIANTS = {
    "synodic-ext": [MEASURE_KEY, "core.combustion.useRetrogradeOrbs", "core.combustion.saturnOrb"] + ORB_LEAVES
    + ["core.positions.topocentric"],
}


class SynodicError(Exception):
    """An engine error with an EngineErrorCode (INVALID_INPUT, INVALID_SETTINGS, DATE_OUT_OF_RANGE, CANCELLED,
    INTERNAL)."""

    def __init__(self, code, message):
        Exception.__init__(self, "%s: %s" % (code, message))
        self.code = code


def settings(overrides=None):
    """SU §1 settings snapshot: astro.sky_settings (core.positions.topocentric, the ayanamsa), dignity.graha_settings
    (core.combustion.useRetrogradeOrbs, saturnOrb and the per-graha orbs, SU §3) and core.combustion.measure, each read
    from the current dump case's calc patch, then `overrides` ({dotted path: value}; an unknown path raises KeyError).
    An invalid value raises SynodicError INVALID_SETTINGS (the entry asserts the calc settings, SU §1)."""
    overrides = dict(overrides or {})
    for k in overrides:
        if k not in astro.SKY_DEFAULTS and k not in dg.GRAHA_DEFAULTS and k != MEASURE_KEY:
            raise KeyError("synodic oracle: unsupported setting %s" % k)
    try:
        s = astro.sky_settings({k: v for k, v in overrides.items() if k in astro.SKY_DEFAULTS})
        s.update(dg.graha_settings({k: v for k, v in overrides.items() if k in dg.GRAHA_DEFAULTS}))
    except ValueError as e:
        raise SynodicError("INVALID_SETTINGS", str(e))
    s[MEASURE_KEY] = overrides.get(MEASURE_KEY, dump_settings.value(MEASURE_KEY, "longitude"))
    if s[MEASURE_KEY] not in MEASURES:
        raise SynodicError("INVALID_SETTINGS", "invalid %s %r" % (MEASURE_KEY, s[MEASURE_KEY]))
    return s


def _js_number(x):
    """A JD as JavaScript's String(x) writes it (an integral value without a fraction) for the messages of SU §1."""
    if isinstance(x, float) and x.is_integer():
        return "%d" % x
    return repr(x)


# ---------------------------------------------------------------------------------------------
# SU §0.2 the elongation, its rate and the reference bisection
# ---------------------------------------------------------------------------------------------


def refine(pred, a, b):
    """SU §0.2 reference bisection (transits §3.5), used for every SU1 instant: t in (a, b] with pred(t) = pred(b)."""
    pa = pred(a)
    while (b - a) > MS:
        m = (a + b) / 2.0
        if pred(m) == pa:
            a = m
        else:
            b = m
    return b


class _Sky:
    """One request's evaluations of P and the Sun (SU §0.2, §0.3): pos(t, B) in the chart frame (topocentric when the
    setting is on, with the chart's observer), vgeo(t, B) the geocentric speed, the cancel flag (polled before the
    first evaluation and every CANCEL_CHECK_EVALS evaluations, SU §1) and the range of grid points (SU §1)."""

    def __init__(self, body, jd_ut, s, place, signal):
        self.body = body
        self.jd_ut = jd_ut
        self.topo = None
        if s["core.positions.topocentric"]:
            self.topo = (place["lon"], place["lat"], float(place.get("alt", 0.0) or 0.0))
        self.signal = signal
        self.evals = 0
        self._pos = {}
        self._geo = {}
        self._conj = {}
        self._station = {}
        self._elong = {}
        astro.apply_sidereal_mode(s)
        self.check()

    def check(self):
        if self.signal is not None and self.signal.aborted:
            raise SynodicError("CANCELLED", "The synodic cycle of %s was cancelled" % self.body)

    def _call(self, b, t, topo):
        self.evals += 1
        if self.evals % CANCEL_CHECK_EVALS == 0:
            self.check()
        p = astro.body_position(t, b, topo)
        return p["lon"], p["speedLon"]

    def pos(self, b, t):
        """(λ, speed) of body b at t in the chart frame."""
        v = self._pos.get((b, t))
        if v is None:
            v = self._call(b, t, self.topo)
            self._pos[(b, t)] = v
        return v

    def lon(self, t):
        """λ_P(t) in the chart frame."""
        return self.pos(self.body, t)[0]

    def vgeo(self, b, t):
        """SU §0.2 vgeo(t, B): the speed of the same call without the topocentric flag."""
        if self.topo is None:
            return self.pos(b, t)[1]
        v = self._geo.get((b, t))
        if v is None:
            v = self._call(b, t, None)[1]
            self._geo[(b, t)] = v
        return v

    def e(self, t):
        """SU §0.2 elongation e(t) = signedDiff(λ_P, λ_Su), chart frame."""
        return astro.signed_diff(self.pos(self.body, t)[0], self.pos("Su", t)[0])

    def r(self, t):
        """SU §0.2 elongation rate r(t) = vgeo(t, P) - vgeo(t, Su), °/day."""
        return self.vgeo(self.body, t) - self.vgeo("Su", t)

    # SU §2.1 predicates
    def east(self, t):
        return self.e(t) >= 0

    def retro(self, t):
        return self.vgeo(self.body, t) < 0

    def rising(self, t):
        return self.r(t) > 0

    def combust(self, t, orb):
        return abs(self.e(t)) < orb

    def need(self, k):
        """SU §1: every evaluated grid point lies in the ephemeris range."""
        if not GRID_MIN <= k <= GRID_MAX:
            raise SynodicError("DATE_OUT_OF_RANGE", "The synodic cycle of %s at JD_UT %s reaches beyond the ephemeris "
                               "range JD_UT %s..%s" % (self.body, _js_number(self.jd_ut), _js_number(astro.JD_MIN),
                                                       _js_number(astro.JD_MAX)))

    # SU §2.2 the events of one grid interval I_k, each independently of the others: (kind, t) or None
    def conj(self, k):
        """SU §2.2 item 1: a conjunction or an opposition in I_k."""
        if k in self._conj:
            return self._conj[k]
        self.need(k)
        self.need(k + 1)
        a, b = float(k), float(k + 1)
        out = None
        if self.east(a) != self.east(b):
            t = refine(self.east, a, b)
            if abs(self.e(a)) < 90:
                if self.body in INFERIOR:
                    out = ("conjSup" if self.east(b) else "conjInf", t)
                else:
                    out = ("conj", t)
            else:
                if self.body in INFERIOR:
                    raise SynodicError("INTERNAL", "%s at an opposition with the Sun in I_%d" % (self.body, k))
                out = ("opposition", t)
        self._conj[k] = out
        return out

    def station(self, k):
        """SU §2.2 item 2 (P not the Moon): a station in I_k, on the geocentric speed."""
        if k in self._station:
            return self._station[k]
        self.need(k)
        self.need(k + 1)
        a, b = float(k), float(k + 1)
        out = None
        if self.retro(a) != self.retro(b):
            out = ("stationRetro" if self.retro(b) else "stationDirect", refine(self.retro, a, b))
        self._station[k] = out
        return out

    def elong(self, k):
        """SU §2.2 item 3 (Me, Ve): a greatest elongation in longitude in I_k (a zero of r)."""
        if k in self._elong:
            return self._elong[k]
        self.need(k)
        self.need(k + 1)
        a, b = float(k), float(k + 1)
        out = None
        if self.rising(a) != self.rising(b):
            out = ("maxElongEast" if self.rising(a) else "maxElongWest", refine(self.rising, a, b))
        self._elong[k] = out
        return out


# ---------------------------------------------------------------------------------------------
# SU §2.3-§2.8 the cycle
# ---------------------------------------------------------------------------------------------


def _bounds(sky, jd_ut):
    """SU §2.3: (start, K, end, KE): the latest start-kind conjunction at or before jd_ut, found in I_K, and the
    earliest after it, found in I_KE (scanning grid intervals backwards and forwards from floor(jd_ut))."""
    kind = START_KIND[sky.body]
    k = math.floor(jd_ut)
    while True:
        c = sky.conj(k)
        if c is not None and c[0] == kind and c[1] <= jd_ut:
            start, big_k = c[1], k
            break
        k -= 1
    k = math.floor(jd_ut)
    while True:
        c = sky.conj(k)
        if c is not None and c[0] == kind and c[1] > jd_ut:
            end, big_ke = c[1], k
            break
        k += 1
    return start, big_k, end, big_ke


def _orb(orbs, retro):
    """SU §2.4 item 1: the orb of a motion."""
    return orbs["retrograde"] if retro else orbs["direct"]


def _split(arc, cuts):
    """SU §2.7 cut at the leg ends: the arc split at every cut instant strictly inside it; the inner ends are not
    clipped, the outer ends keep their flags."""
    inner = [g for g in cuts if arc["t0"] < g < arc["t1"]]
    if not inner:
        return [arc]
    bounds = [arc["t0"]] + inner + [arc["t1"]]
    out = []
    for i, (t0, t1) in enumerate(zip(bounds, bounds[1:])):
        out.append({"kind": arc["kind"], "t0": t0, "t1": t1,
                    "clipStart": arc["clipStart"] if i == 0 else False,
                    "clipEnd": arc["clipEnd"] if i == len(bounds) - 2 else False})
    return out


def _spans(events, open_kind, close_kind, kind, start, end, open_at_start, open_at_end):
    """SU §2.7: the maximal spans in [start, end) opened by `open_kind` events (or at start when open_at_start) and
    closed by the next `close_kind` event (or at end, clipped when open_at_end)."""
    out = []
    t0, clip0 = (start, True) if open_at_start else (None, False)
    for ev in events:
        if ev["kind"] == open_kind and t0 is None:
            t0, clip0 = ev["jdUt"], False
        elif ev["kind"] == close_kind and t0 is not None:
            out.append({"kind": kind, "t0": t0, "t1": ev["jdUt"], "clipStart": clip0, "clipEnd": False})
            t0 = None
    if t0 is not None:
        out.append({"kind": kind, "t0": t0, "t1": end, "clipStart": clip0, "clipEnd": open_at_end})
    return out


def synodic_cycle(body, jd_ut, overrides=None, place=None, signal=None):
    """SU1 `synodicCycle` (SU §1-§2): the synodic cycle of `body` containing the instant `jd_ut`.

    overrides: {dotted calc path: value} over the defaults and the dump case's patch (settings()). place: the chart's
    place {"lat", "lon", "alt"}, read only under core.positions.topocentric (SU §1), where it is required: SU §1 names
    no error for a missing place, since a chart always carries one. signal: any object with a boolean
    `aborted` (SU §1 cancellation). Returns {body, start, end, legs, events, arcs, legAt, source} (IC §4 SynodicCycle);
    raises SynodicError (SU §1)."""
    s = settings(overrides)
    if body in REFUSED or body not in BODIES:
        raise SynodicError("INVALID_INPUT", "The synodic cycle is defined for the Moon, Mars, Mercury, Jupiter, Venus "
                           "and Saturn, not for %s" % (body,))
    if isinstance(jd_ut, bool) or not isinstance(jd_ut, (int, float)) or not math.isfinite(jd_ut):
        raise SynodicError("INVALID_INPUT", "The synodic cycle needs a finite instant")
    sky = _Sky(body, jd_ut, s, place, signal)
    start, big_k, end, big_ke = _bounds(sky, jd_ut)

    # SU §2.2 the events of the grid intervals I_K ... I_KE (stations kept per interval for the motion of SU §2.4)
    grid_events = []
    station_in = {}
    for k in range(big_k, big_ke + 1):
        c = sky.conj(k)
        if c is not None:
            grid_events.append((c[1], RANK_CONJ, c[0]))
        if body != "Mo":
            st = sky.station(k)
            if st is not None:
                station_in[k] = st
                grid_events.append((st[1], RANK_STATION, st[0]))
        if body in INFERIOR:
            g = sky.elong(k)
            if g is not None:
                grid_events.append((g[1], RANK_ELONG, g[0]))
    events = [ev for ev in grid_events if start <= ev[0] < end]

    # SU §2.4 items 1-2: the pieces and their motion
    cuts = {start, end}
    cuts.update(float(k) for k in range(big_k + 1, big_ke + 1) if start < k < end)
    cuts.update(t for t, _rank, _kind in grid_events if start < t < end)
    cuts = sorted(cuts)

    def retro_of(a, b):
        if body == "Mo":
            return False  # the Moon is never retrograde (SU §2.1)
        k = math.floor(a)
        st = station_in.get(k)
        if st is None or b <= st[1]:
            return sky.retro(float(k))
        return sky.retro(float(k + 1))

    pieces = [(a, b, retro_of(a, b)) for a, b in zip(cuts, cuts[1:])]
    orbs = dg.combustion_orbs(body, {k: s[k] for k in dg.GRAHA_DEFAULTS})
    longitude = s[MEASURE_KEY] == "longitude"
    c_start = c_end = False
    if longitude:  # SU §2.4 item 6: under kālāṃśa no asta or udaya events and no asta arcs
        # SU §2.4 item 3: the flips, piece by piece in time order
        for a, b, retro in pieces:
            o = _orb(orbs, retro)
            ca, cb = sky.combust(a, o), sky.combust(b, o)
            if ca != cb:
                t = refine(lambda x, o=o: sky.combust(x, o), a, b)
                if start <= t < end:
                    events.append((t, RANK_FLIP, "asta" if cb else "udaya"))
        # SU §2.4 item 4: the orb switch at each station of the cycle
        for k, (_kind, t) in sorted(station_in.items()):
            if start <= t < end:
                o1, o2 = _orb(orbs, sky.retro(float(k))), _orb(orbs, sky.retro(float(k + 1)))
                c1, c2 = sky.combust(t, o1), sky.combust(t, o2)
                if c1 != c2:
                    events.append((t, RANK_SWITCH, "asta" if c2 else "udaya"))
        # SU §2.4 item 7: the initial and final state
        c_start = sky.combust(start, _orb(orbs, pieces[0][2]))
        c_end = sky.combust(end, _orb(orbs, pieces[-1][2]))

    # SU §2.5 the event list: order, fields and ids
    events.sort(key=lambda ev: (ev[0], ev[1]))
    counts = {}
    out_events = []
    for t, _rank, kind in events:
        n = counts.get(kind, 0)
        counts[kind] = n + 1
        out_events.append({"id": "%s.%d.%s.%d" % (body, big_k, kind, n), "jdUt": t, "e": sky.e(t), "lon": sky.lon(t),
                           "kind": kind})

    # SU §2.6 legs
    if body in INFERIOR:
        g_e = [ev["jdUt"] for ev in out_events if ev["kind"] == "maxElongEast"]
        g_w = [ev["jdUt"] for ev in out_events if ev["kind"] == "maxElongWest"]
        if not (len(g_e) == 1 and len(g_w) == 1 and start < g_e[0] < g_w[0] < end):
            raise SynodicError("INTERNAL", "the %s cycle from JD_UT %s has greatest elongations east %r and west %r"
                               % (body, _js_number(start), g_e, g_w))
        leg_cuts = [g_e[0], g_w[0]]
        spec = [("far", start, g_e[0], "east"), ("near", g_e[0], g_w[0], "west"), ("far", g_w[0], end, "east")]
    else:
        leg_cuts = []
        spec = [(None, start, end, SENSE[body])]
    legs = []
    for leg, t0, t1, sense in spec:
        e0, e1 = sky.e(t0), sky.e(t1)
        n = sum(1 for ev in out_events if ev["kind"] == "opposition" and t0 <= ev["jdUt"] < t1)
        sigma = 1 if sense == "east" else -1
        legs.append({"leg": leg, "t0": t0, "t1": t1, "e0": e0, "e1": e1, "sweep": e1 - e0 + 360 * n * sigma,
                     "sense": sense})
    leg_at = next(lg["leg"] for lg in legs if lg["t0"] <= jd_ut < lg["t1"])

    # SU §2.7 arcs
    arcs = []
    if longitude:
        arcs += _spans(out_events, "asta", "udaya", "asta", start, end, c_start, c_end)
    if body != "Mo":
        arcs += _spans(out_events, "stationRetro", "stationDirect", "vakra", start, end, pieces[0][2], pieces[-1][2])
    arcs = [a for arc in arcs for a in _split(arc, leg_cuts) if a["t0"] != a["t1"]]
    arcs.sort(key=lambda a: (a["t0"], 0 if a["kind"] == "asta" else 1))
    for a in arcs:
        a["e0"], a["e1"] = sky.e(a["t0"]), sky.e(a["t1"])
    arcs = [{"kind": a["kind"], "t0": a["t0"], "t1": a["t1"], "e0": a["e0"], "e1": a["e1"],
             "clipStart": a["clipStart"], "clipEnd": a["clipEnd"]} for a in arcs]

    return {"body": body, "start": start, "end": end, "legs": legs, "events": out_events, "arcs": arcs,
            "legAt": leg_at, "source": SOURCE}


# ---------------------------------------------------------------------------------------------
# SU §4.1 the leg sense of SU1's six grahas over an SU2 window (SCOPE C3, C29)
# ---------------------------------------------------------------------------------------------


def sense_points(start, end):
    """SU §4.1 item 1: the points p_0 < p_1 < … < p_m, the distinct sample instants of the step-1 grid of IR-SKY §2.1
    over [start, end]: the integers from floor(start) to ceil(end), except that start replaces floor(start) when
    floor(start) lies before the ephemeris range and end replaces ceil(end) when ceil(end) lies after it."""
    lo, hi = math.floor(start), math.ceil(end)
    points = [float(k) for k in range(lo, hi + 1)]
    if lo < astro.JD_MIN:
        points[0] = start
    if hi > astro.JD_MAX:
        points[-1] = end
    return points


def leg_sense(body, start, end, s):
    """SU §4.1 `ElongationSeries.sense` over the window [start, end] (checked by the series, IR-SKY §3.1) under the
    settings snapshot s: None for every body other than SU1's six grahas (SU §1: Mo, Ma, Me, Ju, Ve, Sa), so for Rāhu
    and Ketu; for the six {atStart, turns: [{jdUt, sense}]}, by the one rule below with no special case: r is read at
    every point for the Moon, Mars, Jupiter and Saturn too, although it keeps one sign for them over the whole range
    (SU §4.1 "never turn"), so they never turn.

    r, `rising` and `refine` are SU1's (SU §0.2, §2.1): r is the difference of the geocentric speeds under every
    setting (SU §0.3), so the observer is never read and the result is the same under topocentric settings. Each pair
    (p_i, p_(i+1)) of sense_points with rising(p_i) != rising(p_(i+1)) holds one turn g_i = refine(rising, p_i,
    p_(i+1)), with the sense 'east' from g_i on when rising(p_(i+1)) and 'west' when not (item 2). atStart is the
    sense from g_0 on when the pair (p_0, p_1) holds a turn with g_0 <= start, else 'east' when rising(p_0) and 'west'
    when not (item 3); turns lists those with start < g_i < end, in time order (item 4)."""
    if body not in BODIES:
        return None
    geo = dict(s)
    geo["core.positions.topocentric"] = False
    sky = _Sky(body, start, geo, None, None)
    points = sense_points(start, end)
    at_start = "east" if sky.rising(points[0]) else "west"
    turns = []
    for a, b in zip(points, points[1:]):
        if sky.rising(a) != sky.rising(b):
            g = refine(sky.rising, a, b)
            sense = "east" if sky.rising(b) else "west"
            if g <= start:  # only the pair (p_0, p_1) can hold it, since p_0 <= start < p_1
                at_start = sense
            elif g < end:
                turns.append({"jdUt": g, "sense": sense})
    return {"atStart": at_start, "turns": turns}


# ---------------------------------------------------------------------------------------------
# SU §8.1 the `synodic-ext` cross-check section
# ---------------------------------------------------------------------------------------------


def cycle_json(c):
    """SU §8.1: one cycle in the dump's shape."""
    return {
        "body": c["body"], "start_jd": c["start"], "end_jd": c["end"], "leg_at": c["legAt"],
        "legs": [{"leg": lg["leg"], "t0_jd": lg["t0"], "t1_jd": lg["t1"], "e0": lg["e0"], "e1": lg["e1"],
                  "sweep": lg["sweep"], "sense": lg["sense"]} for lg in c["legs"]],
        "events": [{"id": ev["id"], "kind": ev["kind"], "t_jd": ev["jdUt"], "e": ev["e"], "lon": ev["lon"]}
                   for ev in c["events"]],
        "arcs": [{"kind": a["kind"], "t0_jd": a["t0"], "t1_jd": a["t1"], "e0": a["e0"], "e1": a["e1"],
                  "clip_start": a["clipStart"], "clip_end": a["clipEnd"]} for a in c["arcs"]],
    }


def synodic_ext(case):
    """ARCHITECTURE "Extension registry" entry for `synodic-ext` (SU §8.1): the six cycles at the case's jd_ut under the
    defaults with the case's calc patch (dump.py has already nulled the section for any leaf outside VARIANTS) and its
    fixed ΔT. A cycle refused with DATE_OUT_OF_RANGE is that error code only; any other error fails the whole section
    (SU §8.1 "Errors"), which dump.py writes as null with a note on stderr."""
    settings()  # an invalid patch fails the whole section, not one cycle
    place = {"lat": case["lat"], "lon": case["lon"], "alt": case.get("alt", 0.0)}
    cycles = []
    try:
        for body in BODIES:
            try:
                cycles.append(cycle_json(synodic_cycle(body, case["jd_ut"], place=place)))
            except SynodicError as e:
                if e.code != "DATE_OUT_OF_RANGE":
                    raise
                cycles.append({"body": body, "error": e.code})
    finally:
        astro.init()
    return {"jd_ut": case["jd_ut"], "cycles": cycles}


def TOLERANCE(path):
    """SU §8.1 / compare.py hook: keys ending in `_jd` 1e-5 d; `e`, `e0`, `e1` and `lon` 1e-6° circular; `sweep` 1e-6;
    any other float 1e-9 (integers, booleans and strings are compared exactly by compare.py)."""
    last = path[-1] if path else ""
    if isinstance(last, str):
        if last.endswith("_jd"):
            return 1e-5
        if last in ("e", "e0", "e1", "lon"):
            return (1e-6, True)
        if last == "sweep":
            return 1e-6
    return 1e-9
