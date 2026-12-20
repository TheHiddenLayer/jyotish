"""Independent oracle: transit ledger, Saturn cycle, gocara and kakṣyā (plan package E13a, "+O"), and the
`transits-ext` cross-check section.

Written only from docs/spec/transits.md (cited as T §x) and the external vectors of test/fixtures/external/E13a.json,
with existing oracle helpers for the quantities the spec delegates elsewhere:
- astro.py: norm (AC §1.4), the sidereal position of one body with its speed (`body_position`, AC §2.7, §3.1-§3.2, the
  single calc_ut call of the chart, Ketu = norm(Rahu + 180) with Rahu's speed), the Lagna (AC §5.1), the nakṣatra index
  (`nakshatra_pada`, JM §10.1, multiply first), the sidereal-mode set-up and the settings snapshot (`sky_settings`), and
  the usable range JD_MIN / JD_MAX (AC §1.3.1: 2378496.548 / 2597641.493);
- vargas.py: splitLongitude (V §1.2) and partIndex (V §1.3);
- strength.py: the Aṣṭakavarga prastāra, BAV and SAV of a set of sign placements (strength §A1-§A3);
- dump_settings.py: the dump case's calc patch.
The TypeScript sources and diff of the package (src/engine/transits.ts, dumpExt/transits.ts, src/shared/astro/
kakshya.ts, src/shared/types/transits.ts) were NOT read (N-version discipline, plan-fixes §0.2 rule 2).

Instants are jdUt (UT1 JD, float64). Every interval is half-open [start, end); a value on a boundary belongs to the
later segment (T §0.1). Sign index 0 = Aries .. 11 = Pisces; nakṣatra 0 = Aśvinī .. 26 = Revatī; houses 1..12.

Public entry points (spec names in T §1.1):
    settings(overrides)                                   -> flat settings dict (sky_settings + transits leaves)
    ledger(t0, t1, s, bodies, place, signal)              -> {initial, events, warnings}          (T §3)
    saturn_cycle(natal, t0, t1, s, place, signal)          -> SaturnCycle                          (T §4)
    transit_ledger(case, t0, t1, s, bodies, signal, moon_signs)
                                                          -> TransitLedger (natal chart + §3 + §4) (T §1.1, §3.7, §4.6)
    gochara(natal, transit_signs, s)                      -> 9 rows                              (T §5.4)
    kakshya_of(lon), kakshya_row(body, lon, av)           -> kakṣyā info / row                   (T §6)
    transits_ext(case)                                    -> the `transits-ext` dump object       (T §8)
"""

import math

import astro
import dump_settings
import strength
import vargas as V

# ---------------------------------------------------------------------------------------------
# T §0.1 conventions
# ---------------------------------------------------------------------------------------------

GRAHAS = list(astro.PLANETS)  # Su Mo Ma Me Ju Ve Sa Ra Ke (graha order, T §0.1)
SEVEN = list(astro.SEVEN)
NODES = ("Ra", "Ke")
GRAHA_INDEX = {p: i for i, p in enumerate(GRAHAS)}
KIND_INDEX = {"station": 0, "sign": 1, "nakshatra": 2}  # T §3.6 tie order

MS = 1.0 / 86400000.0  # T §0.1: 1 ms in days (1.1574074074074074e-8)
N_CLASSES = {"sign": 12, "nakshatra": 27, "arc": 12}  # T §2

# T §3.1 per-body grid step (days); true nodes 0.25 d
STEP = {"Su": 1.0, "Mo": 0.5, "Ma": 1.0, "Me": 1.0, "Ju": 1.0, "Ve": 1.0, "Sa": 1.0, "Ra": 1.0, "Ke": 1.0}
TRUE_NODE_STEP = 0.25
STATION_BODIES = ("Ma", "Me", "Ju", "Ve", "Sa")  # T §3.1 "stations located = yes" (+ Ra, Ke for true nodes)

MAX_WINDOW_DAYS = 120 * 365.25  # T §1.3
SATURN_MARGIN = 3653.0  # T §4.1 M
OPEN_GAP = 400.0  # T §4.2 G (> Saturn's synodic period 378.09 d)
CANCEL_EVERY = 1000  # T §1.4: read signal.aborted at least once every 1 000 ephemeris evaluations

DUMP_WINDOW_DAYS = 730.5  # T §8
DUMP_SAMPLES = 8  # T §8: t_i = start + (i + 0.5)·730.5/8

# ---------------------------------------------------------------------------------------------
# T §9 settings; T §1.2 settings snapshot
# ---------------------------------------------------------------------------------------------

TRANSIT_DEFAULTS = {
    "core.nodes.alwaysRetrograde": True,  # AC §3.2 DEFAULT (astro-core settings table)
    "transits.sadeSati.basis": "sign",  # T §4.3
    "transits.kantaka.reference": "moon",  # T §4.4
    # T §5.2, DISPUTED: both nodes as the Sun, PD 26.2 (tigmamsuvad bhoginau), per the orchestrator ruling of 2026-12-08
    # (docs/plan/SCOPE.md ruling 1, overriding plan-final E13a); "asSaturn" (plan-fixes E13 item 3, NORTH-STAR §2.23)
    # has no verse located and raises UNVERIFIED_RULE when chosen
    "transits.gochara.nodes": "asSun",
    "transits.vedha.nodes": "excluded",  # T §5.4 (PD 26.3-26.8)
}
TRANSIT_ENUMS = {
    "transits.sadeSati.basis": ("sign", "degreeWindow"),
    "transits.kantaka.reference": ("moon", "lagna"),
    "transits.gochara.nodes": ("asSun", "asSaturn"),
    "transits.vedha.nodes": ("excluded", "included"),
}
# T §1.5 / §9: each of these values raises one UNVERIFIED_RULE warning while it is set (and only then), in this order.
# All four are non-default values; "asSaturn" has no verse located and is DISPUTED against PD 26.2 (T §11.4). The
# DEFAULT "asSun" has a verse (PD 26.2) and raises nothing.
UNVERIFIED_VARIANTS = (
    ("transits.sadeSati.basis", "degreeWindow"),
    ("transits.kantaka.reference", "lagna"),
    ("transits.gochara.nodes", "asSaturn"),
    ("transits.vedha.nodes", "included"),
)
# T §1.5 fixes the text of one of these notes, the DISPUTED node rule's (in IAST: Gocara, गोचर; SCOPE ruling 14). The
# others keep the generic text below, which names the setting and its source status (§9).
UNVERIFIED_MESSAGES = {
    ("transits.gochara.nodes", "asSaturn"):
        "Gocara of Rāhu and Ketu as Saturn (3rd, 6th, 11th from the Moon): no verse for it located; Phaladīpikā 26.2 "
        "judges the nodes like the Sun (3rd, 6th, 10th, 11th).",
}

# T §8: the calc-patch leaves this section implements (dump_settings.check nulls the section for any other leaf).
# core.positions.topocentric is declared since T §2/§3.1/§3.5 fixed the topocentric event set: stations follow the
# geocentric motion predicate (T §2, independent of the window start), while crossings use the topocentric positions,
# refined by the reference bisection only for Ma-Sa (T §3.5; refine() bisects every body anyway). Not declared, though
# `settings()` honours them through astro.sky_settings: core.ayanamsa.mode and the USER ayanamsa leaves (the latter
# have no effect without the former). test_dump_registry no longer uses core.ayanamsa.mode as its undeclared example
# (it uses core.declination.mode), so they can be declared together with astro.PENDING_LEAVES (AC §6.6).
VARIANTS = {
    "transits-ext": [
        "transits.sadeSati.basis",
        "transits.kantaka.reference",
        "transits.gochara.nodes",
        "transits.vedha.nodes",
        "core.nodes.type",
        "core.nodes.alwaysRetrograde",
        "core.positions.topocentric",
    ],
}


class TransitError(Exception):
    """An engine error with an EngineErrorCode (`INVALID_INPUT`, `DATE_OUT_OF_RANGE`, `CANCELLED`, `INTERNAL`)."""

    def __init__(self, code, message):
        Exception.__init__(self, "%s: %s" % (code, message))
        self.code = code


def settings(overrides=None):
    """The flat settings snapshot (T §1.2): astro.sky_settings (core.ayanamsa.*, core.positions.topocentric,
    core.nodes.type, ...) and the transits leaves of T §9 with core.nodes.alwaysRetrograde, each read from the current
    dump case's calc patch (dump_settings.value), then `overrides` ({dotted path: value}). Validated."""
    overrides = dict(overrides or {})
    sky = {k: v for k, v in overrides.items() if k in astro.SKY_DEFAULTS}
    s = astro.sky_settings(sky)
    for k, d in TRANSIT_DEFAULTS.items():
        s[k] = dump_settings.value(k, d)
    for k, v in overrides.items():
        if k in astro.SKY_DEFAULTS:
            continue
        if k not in TRANSIT_DEFAULTS:
            raise KeyError("transits oracle: unsupported setting %s" % k)
        s[k] = v
    for k, allowed in TRANSIT_ENUMS.items():
        if s[k] not in allowed:
            raise ValueError("invalid %s %r" % (k, s[k]))
    if not isinstance(s["core.nodes.alwaysRetrograde"], bool):
        raise ValueError("invalid core.nodes.alwaysRetrograde %r" % (s["core.nodes.alwaysRetrograde"],))
    return s


def basis_of(s):
    """T §1.2: the echoed basis."""
    return {"ayanamsa": s["core.ayanamsa.mode"], "nodes": s["core.nodes.type"],
            "nodesAlwaysRetrograde": s["core.nodes.alwaysRetrograde"],
            "topocentric": s["core.positions.topocentric"]}


def check_window(t0, t1):
    """T §1.3: INVALID_INPUT for a non-finite or reversed (or empty) window; DATE_OUT_OF_RANGE for a window longer than
    120 × 365.25 d or outside [jdUtMin, jdUtMax]."""
    for t in (t0, t1):
        if isinstance(t, bool) or not isinstance(t, (int, float)) or not math.isfinite(t):
            raise TransitError("INVALID_INPUT", "window bound %r is not a finite number" % (t,))
    if not t0 < t1:
        raise TransitError("INVALID_INPUT", "window start %r is not before its end %r" % (t0, t1))
    if t1 - t0 > MAX_WINDOW_DAYS:
        raise TransitError("DATE_OUT_OF_RANGE", "window longer than 120 years")
    if t0 < astro.JD_MIN or t1 > astro.JD_MAX:
        raise TransitError("DATE_OUT_OF_RANGE", "window outside the ephemeris range [%r, %r]"
                           % (astro.JD_MIN, astro.JD_MAX))


# ---------------------------------------------------------------------------------------------
# Evaluation context: positions, evaluation count and cancellation (T §1.4)
# ---------------------------------------------------------------------------------------------


class Signal:
    """A minimal AbortSignal-like object (T §1.4 `opts.signal`)."""

    def __init__(self, aborted=False):
        self.aborted = aborted


class _Ctx:
    """One computation: the settings snapshot, the observer (topocentric only), the cancel flag and the count of
    ephemeris evaluations (T §1.4: the flag is read before each body and at least once every 1 000 evaluations)."""

    def __init__(self, s, place=None, signal=None):
        self.s = s
        self.node_type = s["core.nodes.type"]
        self.topo = None
        if s["core.positions.topocentric"]:
            if place is None:
                raise TransitError("INVALID_INPUT", "topocentric positions need the natal place")
            self.topo = (place["lon"], place["lat"], float(place.get("alt", 0.0) or 0.0))
        self.signal = signal
        self.evals = 0
        astro.apply_sidereal_mode(s)

    def check(self):
        if self.signal is not None and self.signal.aborted:
            raise TransitError("CANCELLED", "cancelled")

    def position(self, body, t):
        """(λ, v): sidereal longitude and sidereal speed of `body` at jdUt t (T §0.1), from the chart's own position
        function; Ketu = norm(Rahu + 180) with Rahu's speed (AC §3.1)."""
        return self._eval(body, t, self.topo)

    def motion_speed(self, body, t):
        """T §2 motion predicate's speed: the GEOCENTRIC sidereal speed of `body` at t (the chart's speed when the
        positions are geocentric; one separate call without the observer when they are topocentric). Under
        TRUE_CITRA, TRUE_REVATI and TRUE_PUSHYA it is AC §2.2.1 (4)'s speed, which astro.body_position returns (Port-C
        ruling C1)."""
        if self.topo is None:
            return self.position(body, t)[1]
        return self._eval(body, t, None)[1]

    def _eval(self, body, t, topo):
        self.evals += 1
        if self.evals % CANCEL_EVERY == 0:
            self.check()
        try:
            b = astro.body_position(t, body, topo, self.node_type)
        except astro.EphemerisError as e:
            raise TransitError("DATE_OUT_OF_RANGE", str(e))
        return b["lon"], b["speedLon"]


class _Track:
    """Memoised positions and motion speeds of one body (each instant is evaluated once per quantity)."""

    def __init__(self, ctx, body):
        self.ctx, self.body, self.cache, self.mcache = ctx, body, {}, {}

    def at(self, t):
        v = self.cache.get(t)
        if v is None:
            v = self.ctx.position(self.body, t)
            self.cache[t] = v
        return v

    def lon(self, t):
        return self.at(t)[0]

    def motion(self, t):
        """T §2: the geocentric sidereal speed (equal to the position's speed for geocentric settings)."""
        if self.ctx.topo is None:
            return self.at(t)[1]
        v = self.mcache.get(t)
        if v is None:
            v = self.ctx.motion_speed(self.body, t)
            self.mcache[t] = v
        return v

    def retro(self, t):
        """T §2 motion predicate: geocentric sidereal speed < 0 (v = 0 counts as direct). Under topocentric positions
        the diurnal parallax swings a planet's topocentric speed through zero several times around a station (T §3.1),
        which is not vakra; SE's topocentric node speed also differs from the geocentric one."""
        return self.motion(t) < 0


# ---------------------------------------------------------------------------------------------
# T §2 classifiers
# ---------------------------------------------------------------------------------------------


def c_sign(lon):
    """T §2 sign class: splitLongitude(λ).sign (V §1.2)."""
    return V.split_longitude(lon)[0]


def c_nakshatra(lon):
    """T §2 nakṣatra class: floor(min(107, floor(norm(λ)·108/360)) / 4) (JM §10.1)."""
    return astro.nakshatra_pada(lon)["index"]


def c_arc(lon, b0):
    """T §2 / §4.3 degree-window arc class: splitLongitude(λ − b0).sign."""
    return V.split_longitude(lon - b0)[0]


def house(ref_sign, sign):
    """T §0.1 h(A, S) = ((S − A) mod 12) + 1."""
    return ((sign - ref_sign) % 12) + 1


# ---------------------------------------------------------------------------------------------
# T §3.2 grid, §3.5 refinement, §3.3-§3.4 stations and crossings
# ---------------------------------------------------------------------------------------------


def step_of(body, node_type):
    """T §3.1 h_B."""
    if body in NODES and node_type == "true":
        return TRUE_NODE_STEP
    return STEP[body]


def locates_stations(body, node_type):
    """T §3.1 'stations located' column (Ra/Ke only for true nodes)."""
    return body in STATION_BODIES or (body in NODES and node_type == "true")


def grid(lo, hi, t0, t1, h):
    """T §3.2: G = {lo, hi} ∪ {t0 + k·h : lo < t0 + k·h < hi} ∪ ({t0, t1} ∩ (lo, hi)), the grid points evaluated as
    the float64 expression t0 + k*h (never by repeated addition), sorted ascending."""
    pts = {lo, hi}
    k = int(math.floor((lo - t0) / h)) - 2
    while t0 + k * h <= lo:
        k += 1
    while True:
        t = t0 + k * h
        if not t < hi:
            break
        pts.add(t)
        k += 1
    for t in (t0, t1):
        if lo < t < hi:
            pts.add(t)
    return sorted(pts)


def refine(pred, a, b):
    """T §3.5 reference bisection, used for every body and predicate (the spec requires it for stations, for true
    nodes, under core.positions.topocentric for every predicate of Ma-Sa, and for the slow crossing brackets of Ma-Sa,
    |v| below 0.4 deg/day (Ma, Me, Ve) or 0.04 deg/day (Ju, Sa) at an end, where SE's longitude is not monotonic at
    1 ms; for the other crossings it is one of the admissible methods). It returns t ∈ (a, b] with pred(t) = pred(b) and a final lower bracket a' ∈ [t − 1 ms, t)
    with pred(a') = pred(a). The contract pred(t − 1 ms) = pred(a) follows only when pred is monotone at 1 ms
    resolution: true for the sign / nakṣatra / arc classes, NOT for `retro` near a station, where SE's speed is noise
    (|v| ~ 1e-8 °/d) and flips sign many times within ±1.2 s of a Saturn station (T §3.5)."""
    pa = pred(a)
    while (b - a) > MS:
        m = (a + b) / 2.0
        if pred(m) == pa:
            a = m
        else:
            b = m
    return b


def _motion(frm, to, n):
    if to == (frm + 1) % n:
        return "direct"
    if to == (frm - 1) % n:
        return "retrograde"
    raise TransitError("INTERNAL", "class jumped from %d to %d (step bound of T §3.1 violated)" % (frm, to))


def _contrary(body, motion):
    """T §3.4: against the body's mean direction (nodes move retrograde on average)."""
    return motion == "direct" if body in NODES else motion == "retrograde"


def scan(ctx, body, lo, hi, t0, t1, classifiers):
    """Stations and crossings of `body` on [lo, hi] with the grid anchored at t0 (T §3.2-§3.5).

    classifiers: {kind: λ -> class}. Returns (track, stations, crossings) where stations is a list of
    (t, 'retrograde'|'direct') for every located station in (lo, hi] and crossings {kind: [event, ...]} lists every
    crossing in (lo, hi] in time order (the caller applies the window rule)."""
    ctx.check()  # T §1.4: before each body
    tr = _Track(ctx, body)
    g = grid(lo, hi, t0, t1, step_of(body, ctx.node_type))
    locate = locates_stations(body, ctx.node_type)
    pts = [g[0]]
    stations = []
    for a, b in zip(g, g[1:]):
        if locate and tr.retro(a) != tr.retro(b):
            st = refine(tr.retro, a, b)  # T §3.3: retro(st) = retro(b); see refine() on retro(st − 1 ms)
            stations.append((st, "retrograde" if tr.retro(b) else "direct"))
            if st < b:
                pts.append(st)
        pts.append(b)
    crossings = {kind: [] for kind in classifiers}
    for a, b in zip(pts, pts[1:]):  # the monotonic sub-intervals
        for kind, cls in classifiers.items():
            frm, to = cls(tr.lon(a)), cls(tr.lon(b))
            if frm == to:
                continue
            motion = _motion(frm, to, N_CLASSES[kind])

            def pred(t, cls=cls):
                return cls(tr.lon(t))

            te = refine(pred, a, b)  # T §3.5: c(te) = to, c(te − 1 ms) = from
            crossings[kind].append({"kind": kind, "body": body, "jdUt": te, "from": frm, "to": to,
                                    "motion": motion, "contrary": _contrary(body, motion)})
    return tr, stations, crossings


# ---------------------------------------------------------------------------------------------
# T §3 the ledger
# ---------------------------------------------------------------------------------------------


def _initial_retro(body, v, s):
    """T §3.6 chart rule: Ma-Sa v < 0; Su, Mo false; Ra, Ke true when alwaysRetrograde, else v < 0."""
    if body in ("Su", "Mo"):
        return False
    if body in NODES and s["core.nodes.alwaysRetrograde"]:
        return True
    return v < 0


def _check_bodies(bodies):
    if bodies is None:
        return list(GRAHAS)
    bad = [b for b in bodies if b not in GRAHAS]
    if bad or len(set(bodies)) != len(bodies):
        raise TransitError("INVALID_INPUT", "bodies %r" % (bodies,))
    return [p for p in GRAHAS if p in bodies]  # graha order


def event_sort_key(e):
    """T §3.6: by jdUt, then graha order, then kind (station < sign < nakshatra)."""
    return (e["jdUt"], GRAHA_INDEX[e["body"]], KIND_INDEX[e["kind"]])


def ledger_body(ctx, body, t0, t1):
    """(initial row, events) of one body on [t0, t1) (T §3.3-§3.6)."""
    s = ctx.s
    tr, stations, crossings = scan(ctx, body, t0, t1, t0, t1, {"sign": c_sign, "nakshatra": c_nakshatra})
    lon0 = tr.lon(t0)
    # T §3.6: the chart rule on the T §2 motion predicate (geocentric speed), consistent with the stations
    initial = {"body": body, "sign": c_sign(lon0), "nakshatra": c_nakshatra(lon0), "lon": lon0,
               "retrograde": _initial_retro(body, tr.motion(t0), s)}
    events = []
    emit_stations = not (body in NODES and s["core.nodes.alwaysRetrograde"])  # T §3.3
    if emit_stations:
        for t, kind in stations:
            if t0 < t < t1:
                events.append({"kind": "station", "body": body, "jdUt": t, "station": kind, "lon": tr.lon(t)})
    for kind in ("sign", "nakshatra"):
        events.extend(e for e in crossings[kind] if t0 < e["jdUt"] < t1)  # T §3.6 window membership
    return initial, events


def warnings_for(s, bodies, clipped=False):
    """T §1.5 warnings (ChartWarning shape: code, severity, message)."""
    out = []
    if clipped:
        out.append({"code": "TRANSIT_SEARCH_CLIPPED", "severity": "info",
                    "message": "Saturn periods near the ephemeris limit (1800 or 2400) may extend beyond it."})
    if s["core.nodes.type"] == "true" and any(b in NODES for b in bodies):
        out.append({"code": "TRANSIT_TRUE_NODE_GRID", "severity": "info",
                    "message": "True nodes are sampled every 6 hours: a reversal of Rāhu and Ketu that begins and ends "
                               "between two samples is not listed, so short reversals, and the instants listed near "
                               "them, can depend on the window start."})
    # T §1.5: Ma-Sa, and Ra/Ke when true nodes are not always retrograde (their R flag follows the geocentric speed,
    # T §2/§3.6, while SE's topocentric node speed can have the other sign); mean nodes never turn
    nodes_turn = s["core.nodes.type"] == "true" and not s["core.nodes.alwaysRetrograde"]
    if s["core.positions.topocentric"] and any(b in STATION_BODIES or (nodes_turn and b in NODES) for b in bodies):
        out.append({"code": "TRANSIT_TOPOCENTRIC_STATIONS", "severity": "info",
                    "message": "Topocentric positions: stations (vakra) and the retrograde state follow each body's "
                               "geocentric motion, not its topocentric speed, which can change sign near a station; "
                               "sign and nakṣatra changes use the topocentric longitude."})
    for key, value in UNVERIFIED_VARIANTS:
        if s[key] == value:
            out.append({"code": "UNVERIFIED_RULE", "severity": "info", "setting": key,
                        "message": UNVERIFIED_MESSAGES.get(
                            (key, value), "%s = %s has no verified classical source (transits §9)." % (key, value))})
    return out


def ledger(t0, t1, s=None, bodies=None, place=None, signal=None, ctx=None):
    """T §3 for `bodies` (default all nine): {start, end, bodies, basis, initial, events, warnings}."""
    s = settings() if s is None else s
    check_window(t0, t1)
    bodies = _check_bodies(bodies)
    ctx = _Ctx(s, place, signal) if ctx is None else ctx
    initial, events = [], []
    for b in bodies:
        row, ev = ledger_body(ctx, b, t0, t1)
        initial.append(row)
        events.extend(ev)
    events.sort(key=event_sort_key)
    return {"start": t0, "end": t1, "bodies": bodies, "basis": basis_of(s), "initial": initial, "events": events,
            "warnings": warnings_for(s, bodies)}


# ---------------------------------------------------------------------------------------------
# T §4 Saturn cycle
# ---------------------------------------------------------------------------------------------


SADE_SATI_HOUSES = (12, 1, 2)  # T §4.3 phases 1, 2, 3
ASHTAMA_HOUSES = (8,)  # T §4.4
# T §4.4: PD 1.17 kendras; from the Moon the 1st is the Sāṛhe Sātī peak (reported there); from the Lagna it is a zone
KANTAKA_HOUSES = {"moon": (4, 7, 10), "lagna": (1, 4, 7, 10)}
DHAIYA_HOUSES = (4, 8)  # T §4.4


def search_range(t0, t1):
    """T §4.1: lo, hi, clippedLo, clippedHi."""
    lo = max(astro.JD_MIN, t0 - SATURN_MARGIN)
    hi = min(astro.JD_MAX, t1 + SATURN_MARGIN)
    return lo, hi, lo > t0 - SATURN_MARGIN, hi < t1 + SATURN_MARGIN


def _segments(c0, crossings, lo, hi):
    """The class timeline on [lo, hi]: [(start, end, class, entry motion | None, exit motion | None)], from the class
    at lo and the crossings strictly inside (lo, hi) (a crossing at hi itself is outside the half-open range)."""
    segs = []
    start, cls, entry = lo, c0, None
    for e in crossings:
        if not lo < e["jdUt"] < hi:
            continue
        if e["from"] != cls:
            raise TransitError("INTERNAL", "Saturn class chain broken at %r" % (e["jdUt"],))
        segs.append((start, e["jdUt"], cls, entry, e["motion"]))
        start, cls, entry = e["jdUt"], e["to"], e["motion"]
    segs.append((start, hi, cls, entry, None))
    return segs


def _zone_passages(segs, zone, lo, hi):
    """T §4.2 for one zone: zone = {class: (sign | None, house | None, phase | None)}. Returns a list of passages, each
    a list of raw intervals (with private entry/exit motions)."""
    raws = []
    for start, end, cls, entry, exit_ in segs:
        if cls in zone:
            sign, hs, phase = zone[cls]
            raws.append({"start": start, "end": end, "openStart": entry is None, "openEnd": exit_ is None,
                         "sign": sign, "house": hs, "phase": phase, "_in": entry, "_out": exit_})
    passages = []
    for r in raws:
        if passages:
            prev = passages[-1][-1]
            if r["start"] == prev["end"]:  # adjacent (a phase change inside the zone)
                passages[-1].append(r)
                continue
            exit_edge = "near" if prev["_out"] == "retrograde" else "far"
            entry_edge = "near" if r["_in"] == "direct" else "far"
            if exit_edge == entry_edge:  # left and came back through the same edge
                passages[-1].append(r)
                continue
        passages.append([r])
    return passages


def _merged(passage, lo, hi, clipped_lo, clipped_hi, with_phases):
    """T §4.2 merged span and T §4.3 merged phases of one passage."""
    start, end = passage[0]["start"], passage[-1]["end"]
    phases = []
    if with_phases:
        first = {}
        for r in passage:
            first.setdefault(r["phase"], r["start"])
        order = sorted(first.items(), key=lambda kv: kv[1])  # by first entry (contiguous partition, INV-T2)
        for i, (p, st) in enumerate(order):
            phases.append({"phase": p, "start": st, "end": order[i + 1][1] if i + 1 < len(order) else end})
    return {"start": start, "end": end,
            "openStart": bool(clipped_lo and (passage[0]["openStart"] or start - lo < OPEN_GAP)),
            "openEnd": bool(clipped_hi and (passage[-1]["openEnd"] or hi - end < OPEN_GAP)),
            "phases": phases}


def _zone_output(segs, zones, t0, t1, lo, hi, clipped_lo, clipped_hi, with_phases):
    """Reported raw intervals and merged spans of one output (one or several separate zones), sorted by start."""
    raw, merged = [], []
    for zone in zones:
        for p in _zone_passages(segs, zone, lo, hi):
            m = _merged(p, lo, hi, clipped_lo, clipped_hi, with_phases)
            if m["start"] < t1 and m["end"] > t0:  # T §4.2 reported
                merged.append(m)
                raw.extend({k: v for k, v in r.items() if not k.startswith("_")} for r in p)
    raw.sort(key=lambda r: r["start"])
    merged.sort(key=lambda m: m["start"])
    return raw, merged


def saturn_cycle(natal, t0, t1, s=None, place=None, signal=None, ctx=None, _scan_out=None):
    """T §4: {search, sadeSati, ashtama, kantaka, dhaiya}. natal = {moonSign, moonLon, lagnaSign}."""
    s = settings() if s is None else s
    check_window(t0, t1)
    ctx = _Ctx(s, place, signal) if ctx is None else ctx
    lo, hi, clipped_lo, clipped_hi = search_range(t0, t1)
    basis = s["transits.sadeSati.basis"]
    classifiers = {"sign": c_sign}
    b0 = None
    if basis == "degreeWindow":
        b0 = astro.norm(natal["moonLon"] - 45.0)  # T §4.3

        def arc(lon):
            return c_arc(lon, b0)

        classifiers["arc"] = arc
    tr, stations, crossings = scan(ctx, "Sa", lo, hi, t0, t1, classifiers)
    lon_lo = tr.lon(lo)
    sign_segs = _segments(c_sign(lon_lo), crossings["sign"], lo, hi)
    common = (t0, t1, lo, hi, clipped_lo, clipped_hi)
    if _scan_out is not None:
        _scan_out.update({"track": tr, "stations": stations, "crossings": crossings, "sign_segs": sign_segs,
                          "common": common})

    rm = natal["moonSign"]
    if basis == "sign":
        sade_zone = {}  # 12th, 1st, 2nd from the natal Moon sign = phases 1, 2, 3 (rising, peak, setting)
        for phase, h in enumerate(SADE_SATI_HOUSES, 1):
            sg = (rm + h - 1) % 12
            sade_zone[sg] = (sg, h, phase)
        sade_segs = sign_segs
    else:
        sade_zone = {a: (None, None, a + 1) for a in (0, 1, 2)}
        sade_segs = _segments(c_arc(lon_lo, b0), crossings["arc"], lo, hi)

    out = {"search": {"lo": lo, "hi": hi, "clippedLo": clipped_lo, "clippedHi": clipped_hi}}
    raw, merged = _zone_output(sade_segs, [sade_zone], *common, with_phases=True)
    out["sadeSati"] = {"basis": basis, "reference": "moon", "referenceSign": rm, "raw": raw, "merged": merged}
    raw, merged = _zone_output(sign_segs, [sign_zone(rm, h) for h in ASHTAMA_HOUSES], *common, with_phases=False)
    out["ashtama"] = {"reference": "moon", "referenceSign": rm, "raw": raw, "merged": merged}
    kref = s["transits.kantaka.reference"]
    rk = rm if kref == "moon" else natal["lagnaSign"]
    raw, merged = _zone_output(sign_segs, [sign_zone(rk, h) for h in KANTAKA_HOUSES[kref]], *common, with_phases=False)
    out["kantaka"] = {"reference": kref, "referenceSign": rk, "raw": raw, "merged": merged}
    raw, merged = _zone_output(sign_segs, [sign_zone(rm, h) for h in DHAIYA_HOUSES], *common, with_phases=False)
    out["dhaiya"] = {"reference": "moon", "referenceSign": rm, "raw": raw, "merged": merged}
    return out


def sign_zone(ref, h):
    """T §4.4: the one-sign zone of house h counted from sign ref."""
    sg = (ref + h - 1) % 12
    return {sg: (sg, h, None)}


def _moon_zone(sign_segs, common, rm, houses, with_phases):
    """One Moon-counted output of T §4.3 (sign basis) or §4.4 with R = rm: houses are one zone when phased (Sāṛhe Sātī,
    phases 1, 2, 3 in the order given), else separate one-sign zones."""
    if with_phases:
        zones = [{(rm + h - 1) % 12: ((rm + h - 1) % 12, h, phase) for phase, h in enumerate(houses, 1)}]
    else:
        zones = [sign_zone(rm, h) for h in houses]
    raw, merged = _zone_output(sign_segs, zones, *common, with_phases=with_phases)
    return {"reference": "moon", "referenceSign": rm, "raw": raw, "merged": merged}


def zones_by_moon_sign(moon_signs, s, sign_segs, common):
    """T §4.6 saturnByMoonSign: under an unknown birth time whose date holds two or more Moon signs (the chart's
    unknownTime.moonSigns values, in time order), the Moon-counted zones under each, from the cycle's own sign segments:
    Sāṛhe Sātī on the sign basis (None under degreeWindow), Aṣṭama, Kaṇṭaka from the Moon (None when counted from the
    Lagna) and Ḍhaiyā. [] under fewer than two signs (a known time: None)."""
    if moon_signs is None or len(moon_signs) < 2:
        return []
    out = []
    for rm in moon_signs:
        if not (isinstance(rm, int) and 0 <= rm <= 11):
            raise TransitError("INVALID_INPUT", "unknownTime.moonSigns must hold sign indices 0..11")
        out.append({
            "moonSign": rm,
            "sadeSati": (_moon_zone(sign_segs, common, rm, SADE_SATI_HOUSES, True)
                         if s["transits.sadeSati.basis"] == "sign" else None),
            "ashtama": _moon_zone(sign_segs, common, rm, ASHTAMA_HOUSES, False),
            "kantaka": (_moon_zone(sign_segs, common, rm, KANTAKA_HOUSES["moon"], False)
                        if s["transits.kantaka.reference"] == "moon" else None),
            "dhaiya": _moon_zone(sign_segs, common, rm, DHAIYA_HOUSES, False),
        })
    return out


# ---------------------------------------------------------------------------------------------
# T §1.1 transitLedger: natal chart + ledger + Saturn cycle
# ---------------------------------------------------------------------------------------------


def natal_chart(case, s):
    """The natal quantities the transit module reads (T §1.2): Moon sign and longitude, Lagna sign, and the D1 signs
    of Su..Sa and the Lagna for the Aṣṭakavarga."""
    astro.apply_sidereal_mode(s)
    alt = float(case.get("alt", 0.0) or 0.0)
    b = astro.chart_bodies(case["jd_ut"], case["lat"], case["lon"], alt, s)
    asc = astro.lagna(case["jd_ut"], case["lat"], case["lon"])
    signs = {p: c_sign(b[p]["lon"]) for p in SEVEN}
    signs["La"] = c_sign(asc)
    return {"moonSign": c_sign(b["Mo"]["lon"]), "moonLon": b["Mo"]["lon"], "lagnaSign": c_sign(asc),
            "avSigns": signs}


def transit_ledger(case, t0, t1, s=None, bodies=None, signal=None, moon_signs=None):
    """T §1.1 / §3.7 TransitLedger for the chart input `case` ({jd_ut, lat, lon, alt}). moon_signs: under an unknown
    birth time, the natal Moon's signs over the birth date in time order (the chart's unknownTime.moonSigns values,
    T §4.6); None at a known time."""
    s = settings() if s is None else s
    check_window(t0, t1)
    bodies = _check_bodies(bodies)
    ctx = _Ctx(s, case, signal)
    nat = natal_chart(case, s)
    natal = {"moonSign": nat["moonSign"], "moonLon": nat["moonLon"], "lagnaSign": nat["lagnaSign"]}
    led = ledger(t0, t1, s, bodies, case, signal, ctx)
    sc = {}
    sat = saturn_cycle(natal, t0, t1, s, case, signal, ctx, _scan_out=sc)
    clipped = sat["search"]["clippedLo"] or sat["search"]["clippedHi"]
    return {"start": t0, "end": t1, "bodies": bodies, "basis": basis_of(s), "natal": natal,
            "initial": led["initial"], "events": led["events"], "saturn": sat,
            "saturnByMoonSign": zones_by_moon_sign(moon_signs, s, sc["sign_segs"], sc["common"]),
            "warnings": warnings_for(s, bodies, clipped)}


# ---------------------------------------------------------------------------------------------
# T §5 gocara from the natal Moon (Phaladīpikā ch. 26)
# ---------------------------------------------------------------------------------------------

FAVOURABLE = {  # T §5.2 (PD 26.2)
    "Su": (3, 6, 10, 11),
    "Mo": (1, 3, 6, 7, 10, 11),
    "Ma": (3, 6, 11),
    "Me": (2, 4, 6, 8, 10, 11),
    "Ju": (2, 5, 7, 9, 11),
    "Ve": (1, 2, 3, 4, 5, 8, 9, 11, 12),
    "Sa": (3, 6, 11),
}
VEDHA = {  # T §5.3 (PD 26.3-26.8): favourable house -> obstructing house
    "Su": {11: 5, 3: 9, 10: 4, 6: 12},
    "Mo": {7: 2, 1: 5, 6: 12, 11: 8, 10: 4, 3: 9},
    "Ma": {3: 12, 11: 5, 6: 9},
    "Sa": {3: 12, 11: 5, 6: 9},
    "Me": {2: 5, 4: 3, 6: 9, 8: 1, 10: 8, 11: 12},
    "Ju": {2: 12, 11: 8, 9: 10, 5: 4, 7: 3},
    "Ve": {1: 8, 2: 7, 3: 1, 4: 10, 5: 9, 8: 5, 9: 11, 12: 6, 11: 3},
}
EXEMPT_PAIRS = (frozenset(("Su", "Sa")), frozenset(("Mo", "Me")))  # T §5.4, both directions


def table_role(p, s):
    """T §5.4 T(p): the seven are themselves; Ra/Ke are 'Su' (asSun, the DEFAULT, PD 26.2) or 'Sa' (asSaturn, DISPUTED:
    BOTH nodes take Saturn's row, T §5.2; Ketu is never Mars here)."""
    if p in NODES:
        return "Su" if s["transits.gochara.nodes"] == "asSun" else "Sa"
    return p


def exempt(x, y):
    return frozenset((x, y)) in EXEMPT_PAIRS


def gochara(natal, transit_signs, s=None):
    """T §5.4: nine rows in graha order. natal = {moonSign, lagnaSign}; transit_signs = {graha: sign}."""
    s = settings() if s is None else s
    nodes_in = s["transits.vedha.nodes"] == "included"
    obstructors = list(SEVEN) + (list(NODES) if nodes_in else [])
    hm = {q: house(natal["moonSign"], transit_signs[q]) for q in GRAHAS}
    rows = []
    for p in GRAHAS:
        tp = table_role(p, s)
        h = hm[p]
        favourable = h in FAVOURABLE[tp]
        subject = p in SEVEN or nodes_in
        vedha_house = VEDHA[tp][h] if (favourable and subject) else None
        vedha_by = []
        if vedha_house is not None:
            for q in GRAHAS:  # graha order
                if q == p or q not in obstructors:
                    continue
                if p in NODES and q in NODES:  # Ra and Ke never obstruct each other
                    continue
                if hm[q] != vedha_house:
                    continue
                if exempt(tp, table_role(q, s)):
                    continue
                vedha_by.append(q)
        rows.append({"body": p, "sign": transit_signs[p], "houseFromMoon": h,
                     "houseFromLagna": house(natal["lagnaSign"], transit_signs[p]), "favourable": favourable,
                     "vedhaHouse": vedha_house, "vedhaBy": vedha_by, "obstructed": len(vedha_by) > 0})
    return rows


# ---------------------------------------------------------------------------------------------
# T §6 kakṣyā
# ---------------------------------------------------------------------------------------------

KAKSHYA_ORDER = ["Sa", "Ju", "Ma", "Su", "Ve", "Me", "Mo", "As"]  # T §6.1 (PD 23.16-19, SS 12.31)


def kakshya_of(lon):
    """T §6.1: {sign, index, lord} with index = partIndex(deg, 8) (V §1.3, multiply first, clamped 0..7)."""
    sign, deg = V.split_longitude(lon)
    index = min(7, max(0, V.part_index(deg, 8)))
    return {"sign": sign, "index": index, "lord": KAKSHYA_ORDER[index]}


def ashtakavarga(signs, variant="bphs"):
    """The natal Aṣṭakavarga (strength §A1-§A3) from D1 signs {Su..Sa, La}: {prastara: {p: {contributor: [12]}},
    bav: {p: [12]}, sav: [12]}; the Lagna contributor is keyed 'As' (the kakṣyā lord name, T §6.2)."""
    res = strength.bav_from_signs(signs, variant)
    prastara = {}
    for p in SEVEN:
        rows = strength.prastara(p, signs, variant)
        prastara[p] = {("As" if c == "La" else c): rows[i] for i, c in enumerate(strength.CONTRIB)}
    return {"prastara": prastara, "bav": res["bav"], "sav": res["sav"]}


def kakshya_row(body, lon, av):
    """T §6.2: bindu of the kakṣyā lord in the natal prastāra of `body`, the raw BAV and the SAV of the transit sign;
    Ra and Ke have no Aṣṭakavarga (bindu and bav null)."""
    k = kakshya_of(lon)
    seven = body in SEVEN
    return {"body": body, "sign": k["sign"], "index": k["index"], "lord": k["lord"],
            "bindu": av["prastara"][body][k["lord"]][k["sign"]] if seven else None,
            "bav": av["bav"][body][k["sign"]] if seven else None,
            "sav": av["sav"][k["sign"]]}


# ---------------------------------------------------------------------------------------------
# T §8 the `transits-ext` dump section
# ---------------------------------------------------------------------------------------------


def _station_json(e):
    return {"t_jd": e["jdUt"], "station": e["station"], "lon": e["lon"]}


def _crossing_json(e):
    return {"t_jd": e["jdUt"], "from": e["from"], "to": e["to"], "motion": e["motion"], "contrary": e["contrary"]}


def _zone_json(z, with_basis=False):
    out = {}
    if with_basis:
        out["basis"] = z["basis"]
    out.update({
        "reference": z["reference"],
        "reference_sign": z["referenceSign"],
        "raw": [{"start_jd": r["start"], "end_jd": r["end"], "open_start": r["openStart"], "open_end": r["openEnd"],
                 "sign": r["sign"], "house": r["house"], "phase": r["phase"]} for r in z["raw"]],
        "merged": [{"start_jd": m["start"], "end_jd": m["end"], "open_start": m["openStart"],
                    "open_end": m["openEnd"],
                    "phases": [{"phase": p["phase"], "start_jd": p["start"], "end_jd": p["end"]}
                               for p in m["phases"]]} for m in z["merged"]],
    })
    return out


def sample_instants(start):
    """T §8: t_i = start + (i + 0.5)·730.5/8, i = 0..7."""
    return [start + (i + 0.5) * DUMP_WINDOW_DAYS / DUMP_SAMPLES for i in range(DUMP_SAMPLES)]


def ext_section(case, s):
    """The `transits-ext` object of T §8 for one case under settings s."""
    t0 = case["jd_ut"]
    t1 = t0 + DUMP_WINDOW_DAYS
    res = transit_ledger(case, t0, t1, s)
    nat = natal_chart(case, s)
    av = ashtakavarga(nat["avSigns"])
    natal = res["natal"]
    events = {}
    for b in GRAHAS:
        evs = [e for e in res["events"] if e["body"] == b]
        events[b] = {"station": [_station_json(e) for e in evs if e["kind"] == "station"],
                     "sign": [_crossing_json(e) for e in evs if e["kind"] == "sign"],
                     "nakshatra": [_crossing_json(e) for e in evs if e["kind"] == "nakshatra"]}
        for k in events[b]:
            events[b][k].sort(key=lambda x: x["t_jd"])
    ctx = _Ctx(s, case)
    goch, kak = [], []
    for t in sample_instants(t0):
        lons = {b: ctx.position(b, t)[0] for b in GRAHAS}
        rows = gochara(natal, {b: c_sign(lons[b]) for b in GRAHAS}, s)
        goch.append({"t_jd": t, "rows": [
            {"body": r["body"], "sign": r["sign"], "house_moon": r["houseFromMoon"],
             "house_lagna": r["houseFromLagna"], "favourable": r["favourable"], "vedha_house": r["vedhaHouse"],
             "vedha_by": list(r["vedhaBy"])} for r in rows]})
        kak.append({"t_jd": t, "rows": [
            {"body": b, "index": k["index"], "lord": k["lord"], "bindu": k["bindu"], "bav": k["bav"], "sav": k["sav"]}
            for b, k in ((b, kakshya_row(b, lons[b], av)) for b in GRAHAS)]})
    sat = res["saturn"]
    return {
        "window": {"start_jd": t0, "end_jd": t1},
        "natal": {"moon_sign": natal["moonSign"], "lagna_sign": natal["lagnaSign"], "moon_lon": natal["moonLon"]},
        "initial": [{"body": r["body"], "sign": r["sign"], "nakshatra": r["nakshatra"], "retrograde": r["retrograde"],
                     "lon": r["lon"]} for r in res["initial"]],
        "events": events,
        "saturn": {
            "search": {"lo_jd": sat["search"]["lo"], "hi_jd": sat["search"]["hi"],
                       "clipped_lo": sat["search"]["clippedLo"], "clipped_hi": sat["search"]["clippedHi"]},
            "sade_sati": _zone_json(sat["sadeSati"], with_basis=True),
            "ashtama": _zone_json(sat["ashtama"]),
            "kantaka": _zone_json(sat["kantaka"]),
            "dhaiya": _zone_json(sat["dhaiya"]),
        },
        "gochara": goch,
        "kakshya": kak,
    }


def transits_ext(case):
    """ARCHITECTURE "Extension registry" entry for `transits-ext` (T §8): the case's chart and ledger window under the
    case's calc patch (dump.py has already nulled the section for any leaf outside VARIANTS) and its fixed ΔT."""
    s = settings()
    try:
        return ext_section(case, s)
    finally:
        astro.init()


def TOLERANCE(path):
    """T §8 / compare.py hook: keys ending in `_jd` 1e-5 d; `lon` (and `moon_lon`) 1e-6° circular; any other float
    1e-9 (integers, booleans and strings are compared exactly by compare.py)."""
    last = path[-1] if path else ""
    if isinstance(last, str):
        if last.endswith("_jd"):
            return 1e-5
        if last == "lon" or last.endswith("_lon"):
            return (1e-6, True)
    return 1e-9
