"""Independent oracle (N-version): the transit sign spans GO1, the Gocara aspect spans GO2, the double transit GO3 and
the natal contacts GO5 of the Wave 2A package IR-GO, and the `transit-spans-ext` cross-check section
(docs/spec/redesign/IR-GO.md, cited "GO §x").

Written only from that spec delta. The TypeScript sources of the package (src/engine/transitSpans.ts,
src/engine/dumpExt/transitSpans.ts, src/shared/astro/doubleTransit.ts) were not read (N-version discipline). GO1 and
GO5 stand on the ledger's scan of the E13a oracle, `transits.scan` (GO §1, §7.2), and GO3 is computed by GO §4.5's
interval algebra on this module's own GO2 replies, not by GO §4.3's elementary intervals. The other inputs come from the
existing oracle helpers:
- transits.py: the settings snapshot (`settings`: core.ayanamsa.*, core.nodes.type, core.nodes.alwaysRetrograde,
  core.positions.topocentric, read from the dump case's calc patch), the window rule (`check_window`, GO §1), the
  evaluation context with its cancellation (`_Ctx`, T §1.4), the scan (`scan`, T §3.2-§3.5), the sign and arc classes
  (`c_sign`, `c_arc`, T §2) and the engine error (`TransitError`);
- astro.py: norm (AC §1.4), the natal chart's nine positions and Lagna (`chart_bodies`, `lagna`, AC §2.7, §5.1) and
  jdUtMin (`JD_MIN`, AC §1.3.1);
- series.py: GO6 `house_from` (IR-SKY §5.1); dignity.py: the single Parāśarī sign lords (`LORD`, IR-DA §2.1 item 5);
- timeinput.py: AC §4.2's offset resolution (`resolve_offsets`) and the clock path to JD UT (`clock_jd_ut`) for
  `birth_case`, and the time error (`TimeError`);
- panchanga.py: `wrap180` (panchanga §9.1, in [-180, 180)), the function by which unknown_time.py unwraps UT-7.1(a)'s
  arcs, for the same unwrapped coordinates in GO §5.1 step 4.

Instants are JD UT (float64). A span is half-open [start, end). Sign 0 = Aries .. 11 = Pisces; houses 1..12.

Entry points (GO §2-§5, §8):
    settings(overrides)                                              -> the flat settings snapshot (transits.settings)
    birth_case(inp, off)                                             -> {jd_ut, lat, lon, alt} of a zone-time birth
    natal_chart(case, s, unknown)                                    -> the natal chart GO3 and GO5 read (GO §1)
    transit_sign_spans(s, place, bodies, t0, t1, signal)             -> TransitSignSpans          (GO §2)
    gocara_relation(body, sign, target)                              -> 1, the aspected house or None (GO §3.1)
    gocara_aspect_spans(s, place, body, target_sign, t0, t1, signal) -> GocaraAspectSpans         (GO §3)
    double_transit_targets(natal, x, reference, variant)            -> [Sx] or [Sx, Ls]          (GO §4.2)
    double_transit_spans(natal, s, x, reference, variant, t0, t1, signal) -> DoubleTransitSpans   (GO §4)
    transit_contacts_at(s, place, bodies, points, t0, t1, signal)    -> TransitContact[]          (GO §5.2)
    edge_touches(pos, arc, U0, U1)                                   -> (upper touch, lower touch) (GO §5.1 step 4)
    natal_points(natal, requested)                                   -> [{point, lon, birth?}]    (GO §5.1)
    transit_contacts(natal, s, bodies, natal_points, t0, t1, signal) -> TransitContacts           (GO §5)
    transit_spans_ext(case)                                          -> the `transit-spans-ext` dump object (GO §8)
    TOLERANCE(path), VARIANTS                                        -> compare.py / dump.py hooks (GO §8.2, §8.3)
"""

import math

import astro
import dignity
import panchanga
import series
import timeinput as ti
import transits

# ---------------------------------------------------------------------------------------------
# GO §1 conventions
# ---------------------------------------------------------------------------------------------

CANON = list(astro.PLANETS)  # Su Mo Ma Me Ju Ve Sa Ra Ke (PLANET_IDS)
NODES = ("Ra", "Ke")
POINTS = ["As"] + CANON  # GO §5.2 step 6: As first, then CANON
_RANK = {p: i for i, p in enumerate(CANON)}
_POINT_RANK = {p: i for i, p in enumerate(POINTS)}
SIGN_LORD = dignity.LORD  # GO §1: the single Parāśarī lord of each sign, Aries = 0 (IR-DA §2.1 item 5)

LOOKBACK_DAYS = 400.0  # GO §5.2 step 1: GO5's own constant, transitSpans.ts CONTACT_LOOKBACK_DAYS
MAX_POINTS = 10  # GO §5.1 step 1: As and the nine
BIRTH_MARGIN = 1 / 86400  # GO §5.2 step 5 (D11): "1 s", the float64 expression 1 / 86400 d
TOUCH_BAND_DAYS = 5 / 1440  # GO §5.1 step 4, §5.2: "5 min", transitSpans.ts TOUCH_BAND_DAYS
TOUCH_DROP_DAYS = 10 / 1440  # GO §5.2 step 5 (D12): "10 min", transitSpans.ts TOUCH_DROP_DAYS
TOUCH_TOLERANCE_DEG = 1e-9  # GO §5.1 step 4: ε, transitSpans.ts TOUCH_TOLERANCE_DEG
BISECT_MS = 1 / 86400000  # GO §5.1 step 4: "1 ms", the band station's bisection stops at it

# GO §3.1: the houses, counted inclusively from the transiting graha's sign, that it aspects (BPHS 26.2-5)
GOCARA_ASPECT_HOUSES = {"Ju": (5, 7, 9), "Sa": (3, 7, 10)}
GO2_TAG = "modern"
# GO §3.2 step 4 and GO §4.3: exact strings, with ASCII apostrophes
GO2_SOURCE = ("BPHS 26.2–5 (graha dṛṣṭi, whole sign: Jupiter the 5th, 7th and 9th; Saturn the 3rd, 7th and 10th); "
              "aspect in transit as K. N. Rao teaches it [modern]; IR-GO §3")
GO3_SOURCE = ("K. N. Rao's double transit (Ups and Downs in Career, Vani Publications, 1993; the rule as two of his "
              "readers state it, the book not read) [unverified]; X or its lord's sign [modern · unverified]; "
              "aspects BPHS 26.2–5; IR-GO §4")
REFERENCES = ("lagna", "moon")
VARIANT_NAMES = ("x", "xOrLordSign")

# GO §4.2 step 3 and GO §5.1 step 4: the exact refusal messages under an unknown birth time
MSG_LAGNA = "doubleTransitSpans: the birth time is unknown, so the Lagna is not known"
MSG_MOON = "doubleTransitSpans: the birth time is unknown and the Moon changes sign during the birth date"
MSG_LORD = "doubleTransitSpans: the birth time is unknown and %s's sign changes during the birth date"
MSG_AS = "transitContacts: the birth time is unknown, so the Lagna is not a natal point"

# GO §8: the dump's window [jd_ut, jd_ut + 730.5), its GO2, GO3 and GO5 requests
DUMP_WINDOW_DAYS = 730.5
DUMP_DOUBLE = ((7, "lagna", "x"), (7, "lagna", "xOrLordSign"), (10, "moon", "x"), (10, "moon", "xOrLordSign"))
DUMP_CONTACT_BODIES = ["Sa", "Ju", "Ra", "Ke"]

# GO §8.2: the calc-patch leaves this section implements (py/dump_settings.py), all read through transits.settings
VARIANTS = {"transit-spans-ext": ["core.ayanamsa.mode", "core.nodes.type", "core.nodes.alwaysRetrograde",
                                  "core.positions.topocentric"]}

TransitError = transits.TransitError


def settings(overrides=None):
    """GO §2.1 inputs read: the snapshot of transits.settings (the dump case's calc patch, then `overrides`)."""
    return transits.settings(overrides)


def _invalid(message):
    return TransitError("INVALID_INPUT", message)


def _is_int_in(x, lo, hi):
    """An integer-valued number (not a bool) in lo..hi."""
    return (isinstance(x, (int, float)) and not isinstance(x, bool) and math.isfinite(x) and x == math.floor(x)
            and lo <= x <= hi)


def _check_bodies(bodies):
    """GO §2.1: non-empty, at most 9, no duplicate, every id in CANON; returned in CANON order."""
    if not isinstance(bodies, list) or not bodies or len(bodies) > len(CANON):
        raise _invalid("bodies must list 1 to 9 grahas, not %r" % (bodies,))
    if any(b not in _RANK for b in bodies) or len(set(bodies)) != len(bodies):
        raise _invalid("bodies %r" % (bodies,))
    return [b for b in CANON if b in bodies]


class _Ctx(transits._Ctx):
    """transits._Ctx whose positions and motion speeds are memoised per (body, instant) across scans. GO5 scans one
    body once per natal point on the same grid (transits.scan takes one classifier per kind), so each instant is
    evaluated once. Memoisation changes the cost only: a value is that of the first and only call."""

    def __init__(self, s, place=None, signal=None):
        transits._Ctx.__init__(self, s, place, signal)
        self._pos, self._mot = {}, {}

    def position(self, body, t):
        key = (body, t)
        v = self._pos.get(key)
        if v is None:
            v = transits._Ctx.position(self, body, t)
            self._pos[key] = v
        return v

    def motion_speed(self, body, t):
        key = (body, t)
        v = self._mot.get(key)
        if v is None:
            v = transits._Ctx.motion_speed(self, body, t)
            self._mot[key] = v
        return v


# ---------------------------------------------------------------------------------------------
# GO §1 the natal chart (GO3, GO5 only)
# ---------------------------------------------------------------------------------------------


def birth_case(inp, off):
    """GO §1 (AC §4.2-§4.3): the dump-case form {jd_ut, lat, lon, alt} of a zone-time birth input
    inp = {dateTime: {year, month, day, hour, minute, second}, place: {lat, lon, elevation}, offsetChoice}. The oracle
    does no zone lookup: `off` is the zone's offset in minutes east of UTC at a UTC ms instant. A wall time the clock
    shows once resolves alone. One it shows twice (ambiguous) or never (nonexistent) needs an offsetChoice among the
    offsets AC §4.3 offers (the two self-consistent offsets, or the offsets in force on either side of the jump);
    otherwise TimeError('TIME_UNRESOLVED'), as the chart: "No default is applied silently"."""
    d = inp["dateTime"]
    ymd = (d["year"], d["month"], d["day"])
    wall = ti.midnight_ms(ymd) + ((d["hour"] * 60 + d["minute"]) * 60 + d["second"]) * 1000
    sols = ti.resolve_offsets(off, wall)
    if len(sols) == 1:
        o = sols[0]
    else:
        offered = sols if sols else sorted({off(wall + k * 3600000) for k in range(-36, 37)}, reverse=True)
        choice = (inp.get("offsetChoice") or {}).get("offsetMinutes")
        match = [c for c in offered if choice is not None and abs(choice - c) <= 1e-9]  # OffsetChoice: to 1e-9
        if not match:
            kind = "occurred twice" if sols else "did not occur"
            raise ti.TimeError("TIME_UNRESOLVED", "the local time on %s %s; choose one of the offsets %s"
                               % (ti.date_str(ymd), kind, offered))
        o = match[0]
    p = inp["place"]
    return {"jd_ut": ti.clock_jd_ut(wall - o * 60000), "lat": p["lat"], "lon": p["lon"],
            "alt": float(p.get("elevation") or 0.0)}


def natal_chart(case, s, unknown=None):
    """GO §1: the natal chart that GO3 and GO5 read, computed as the chart computes it under s, at case["jd_ut"].
    For a known time: {timeKnown: True, place, lagna, lons: {P: λ}, birth: (jd_ut, jd_ut)}. For an unknown time,
    `unknown` is the unknown_time.analyse result of the birth date under the same settings, and case["jd_ut"] its
    working moment (the chart's own instant): timeKnown False, the same positions at the working moment, `arcs`
    {P: {lo, hi, startLon, endLon, stations}} (UT-8: lo normalised, hi = lo + the arc's width; UT-7.1(a)'s λ(U0), λ(U1)
    and stations inside the day), `touches` {P: (upper, lower)} (GO §5.1 step 4, edge_touches), `indeterminate`, the
    keys UT-7.2 lists (its `bodies.<P>.sign` keys among them), and `birth` the birth day (U0, U1). `birth` is the time
    of birth that GO §5.1 steps 3-4 give each graha's point."""
    place = {"lat": case["lat"], "lon": case["lon"], "alt": float(case.get("alt", 0.0) or 0.0)}
    b = astro.chart_bodies(case["jd_ut"], place["lat"], place["lon"], place["alt"], s)
    out = {"timeKnown": unknown is None, "place": place,
           "lagna": astro.lagna(case["jd_ut"], place["lat"], place["lon"]), "lons": {p: b[p]["lon"] for p in CANON},
           "arcs": None, "touches": None, "indeterminate": frozenset(), "birth": (case["jd_ut"], case["jd_ut"])}
    if unknown is not None:
        u0, u1 = unknown["ctx"]["U0"], unknown["ctx"]["U1"]
        out["arcs"] = {p: {k: unknown["arcs"][p][k] for k in ("lo", "hi", "startLon", "endLon", "stations")}
                       for p in CANON}
        ctx = _Ctx(s, place)
        out["touches"] = {p: edge_touches(lambda t, p=p: ctx.position(p, t), out["arcs"][p], u0, u1) for p in CANON}
        out["indeterminate"] = frozenset(unknown["indeterminate"]) | frozenset(unknown["conditional"])
        out["birth"] = (u0, u1)
    return out


def _band_station(speed, a, b):
    """GO §5.1 step 4: the station in the band [a, b] (the 5 min before U0 or after U1), or None. There is one when the
    speeds at a and b are both nonzero and of opposite signs. It is bisected while b − a > 1 ms: with m the midpoint,
    a = m when the speed at m has the sign of the speed at the band's lower end, else b = m (a zero speed has neither
    sign). The station is the final midpoint."""
    va, vb = speed(a), speed(b)
    if va == 0 or vb == 0 or (va > 0) == (vb > 0):
        return None
    while b - a > BISECT_MS:
        m = (a + b) / 2
        vm = speed(m)
        if vm != 0 and (vm > 0) == (va > 0):
            a = m
        else:
            b = m
    return (a + b) / 2


def edge_touches(pos, arc, U0, U1):
    """GO §5.1 step 4 (D12, F10): (upper, lower), the touch {jdUt, retrograde} of the edge norm(arc.hi), resp.
    norm(arc.lo), or None. pos(t) is the chart's position function (λ, v) of GO §5.1 step 3; arc is UT-7.1(a)'s
    {startLon, endLon, stations}. The stations at the birth day are, in time order, one in [U0 − 5 min, U0], arc's
    stations and one in [U1, U1 + 5 min]. With u(λ) = startLon + wrap180(λ − startLon), u0 = startLon, u1 = u(endLon)
    and x_s = u(λ(s)): the upper edge is touched at the station of greatest x_s (the first on a tie) when
    x_s ≥ max(u0, u1) − ε, a retrograde station; the lower edge at the station of least x_s (the first on a tie) when
    x_s ≤ min(u0, u1) + ε, a direct one."""
    def speed(t):
        return pos(t)[1]

    before = _band_station(speed, U0 - TOUCH_BAND_DAYS, U0)
    after = _band_station(speed, U1, U1 + TOUCH_BAND_DAYS)
    stations = ([] if before is None else [before]) + list(arc["stations"]) + ([] if after is None else [after])
    if not stations:
        return None, None
    start = arc["startLon"]

    def u(lon):
        return start + panchanga.wrap180(lon - start)

    u0, u1 = start, u(arc["endLon"])
    xs = [(u(pos(t)[0]), t) for t in stations]
    x_hi, t_hi = max(xs, key=lambda e: e[0])  # max and min keep the first of equal keys: the first in time order
    x_lo, t_lo = min(xs, key=lambda e: e[0])
    upper = {"jdUt": t_hi, "retrograde": True} if x_hi >= max(u0, u1) - TOUCH_TOLERANCE_DEG else None
    lower = {"jdUt": t_lo, "retrograde": False} if x_lo <= min(u0, u1) + TOUCH_TOLERANCE_DEG else None
    return upper, lower


def _sign(lon):
    return transits.c_sign(lon)


# ---------------------------------------------------------------------------------------------
# GO §2 GO1 transitSignSpans
# ---------------------------------------------------------------------------------------------


def _initial_retro(body, v_geo, s):
    """GO §1 the ledger's initial retrograde state: Ma-Sa v_geo(t0) < 0; Su and Mo false; Ra and Ke true under
    core.nodes.alwaysRetrograde, else v_geo(t0) < 0."""
    if body in ("Su", "Mo"):
        return False
    if body in NODES and s["core.nodes.alwaysRetrograde"]:
        return True
    return v_geo < 0


def _body_spans(ctx, body, t0, t1):
    """GO §2.2 steps 1-3 for one body: {body, signs, vakra}."""
    s = ctx.s
    tr, stations, crossings = transits.scan(ctx, body, t0, t1, t0, t1, {"sign": transits.c_sign})
    sign, start, entered = _sign(tr.lon(t0)), t0, "open"
    signs = []
    for c in crossings["sign"]:
        if not t0 < c["jdUt"] < t1:
            continue
        if c["from"] != sign:
            raise TransitError("INTERNAL", "%s: a crossing from %d follows a span in %d" % (body, c["from"], sign))
        signs.append({"start": start, "end": c["jdUt"], "sign": sign, "enteredBy": entered, "leftBy": c["motion"]})
        sign, start, entered = c["to"], c["jdUt"], c["motion"]
    signs.append({"start": start, "end": t1, "sign": sign, "enteredBy": entered, "leftBy": "open"})

    retro = _initial_retro(body, tr.motion(t0), s)
    emitted = [] if body in NODES and s["core.nodes.alwaysRetrograde"] else [x for x in stations if t0 < x[0] < t1]
    vakra = []
    opened = t0 if retro else None
    for t, kind in emitted:
        if (kind == "retrograde") == retro:
            raise TransitError("INTERNAL", "%s: the station at %r does not alternate" % (body, t))
        retro = not retro
        if retro:
            opened = t
        else:
            vakra.append({"start": opened, "end": t})
            opened = None
    if opened is not None:
        vakra.append({"start": opened, "end": t1})
    return {"body": body, "signs": signs, "vakra": vakra}


def basis_of(s):
    """GO §2.2 step 4: the echoed basis."""
    return {"ayanamsa": s["core.ayanamsa.mode"], "nodes": s["core.nodes.type"],
            "topocentric": s["core.positions.topocentric"]}


def transit_sign_spans(s, place, bodies, t0, t1, signal=None):
    """GO §2 TransitSignSpans {start, end, basis, spans: [{body, signs, vakra}]} for `bodies`, in CANON order. `place`
    ({lat, lon, alt}) is read only under topocentric positions, as the observer. `bodies` is checked before the window
    (GO §2.1, the order of the checks)."""
    bodies = _check_bodies(bodies)
    transits.check_window(t0, t1)
    ctx = _Ctx(s, place, signal)
    return {"start": t0, "end": t1, "basis": basis_of(s), "spans": [_body_spans(ctx, b, t0, t1) for b in bodies]}


# ---------------------------------------------------------------------------------------------
# GO §3 GO2 gocaraAspectSpans
# ---------------------------------------------------------------------------------------------


def gocara_relation(body, sign, target):
    """GO §3.1, §4.3: 1 when `body` in `sign` occupies `target`, the aspected house when it aspects it, else None."""
    n = series.house_from(target, sign)
    return n if n == 1 or n in GOCARA_ASPECT_HOUSES[body] else None


def _aspect_record(body, target, signs):
    """GO §3.2 steps 3-4 on the body's GO1 sign spans."""
    occupy, aspect = [], []
    for sp in signs:
        n = gocara_relation(body, sp["sign"], target)
        if n == 1:
            occupy.append({"start": sp["start"], "end": sp["end"]})
        elif n is not None:
            aspect.append({"start": sp["start"], "end": sp["end"], "nth": n})
    return {"body": body, "targetSign": target, "occupy": occupy, "aspect": aspect, "tag": GO2_TAG,
            "source": GO2_SOURCE}


def _check_target(target_sign):
    if not _is_int_in(target_sign, 0, 11):
        raise _invalid("targetSign must be an integer 0..11, not %r" % (target_sign,))
    return int(target_sign)


def gocara_aspect_spans(s, place, body, target_sign, t0, t1, signal=None):
    """GO §3 GocaraAspectSpans {body, targetSign, occupy, aspect, tag, source}. `body`, then `targetSign`, then the
    window (GO §2.1, the order of the checks)."""
    if body not in GOCARA_ASPECT_HOUSES:
        raise _invalid("body must be 'Ju' or 'Sa', not %r" % (body,))
    target = _check_target(target_sign)
    transits.check_window(t0, t1)
    spans = transit_sign_spans(s, place, [body], t0, t1, signal)["spans"][0]
    return _aspect_record(body, target, spans["signs"])


# ---------------------------------------------------------------------------------------------
# GO §4 GO3 doubleTransitSpans, by GO §4.5's interval algebra
# ---------------------------------------------------------------------------------------------


def _check_double(x, reference, variant):
    if not _is_int_in(x, 1, 12):
        raise _invalid("x must be an integer 1..12, not %r" % (x,))
    if reference not in REFERENCES:
        raise _invalid("reference must be 'lagna' or 'moon', not %r" % (reference,))
    if variant not in VARIANT_NAMES:
        raise _invalid("variant must be 'x' or 'xOrLordSign', not %r" % (variant,))
    return int(x)


def double_transit_targets(natal, x, reference, variant):
    """GO §4.2 steps 3-5: the refusals of an unknown birth time, then [Sx] or [Sx, Ls] (one entry when equal)."""
    unknown = not natal["timeKnown"]
    if unknown and reference == "lagna":
        raise _invalid(MSG_LAGNA)
    if unknown and reference == "moon" and "bodies.Mo.sign" in natal["indeterminate"]:
        raise _invalid(MSG_MOON)
    r = _sign(natal["lagna"] if reference == "lagna" else natal["lons"]["Mo"])
    sx = (r + x - 1) % 12
    if variant == "x":
        return [sx]
    lord = SIGN_LORD[sx]
    if unknown and "bodies.%s.sign" % lord in natal["indeterminate"]:
        raise _invalid(MSG_LORD % lord)
    ls = _sign(natal["lons"][lord])
    return [sx] if ls == sx else [sx, ls]


def _merge(spans):
    """The maximal unions of half-open spans [(a, b)], sorted; spans that touch or overlap merge."""
    out = []
    for a, b in sorted(spans):
        if out and a <= out[-1][1]:
            out[-1] = (out[-1][0], max(out[-1][1], b))
        else:
            out.append((a, b))
    return out


def _intersect(p, q):
    """The intersection of two merged span lists, merged where its pieces touch."""
    out = []
    i = j = 0
    while i < len(p) and j < len(q):
        a, b = max(p[i][0], q[j][0]), min(p[i][1], q[j][1])
        if a < b:
            out.append((a, b))
        if p[i][1] < q[j][1]:
            i += 1
        else:
            j += 1
    return _merge(out)


def _held(record):
    """GO §4.5 step 1: the union of a GO2 reply's occupy and aspect spans."""
    return [(sp["start"], sp["end"]) for sp in record["occupy"] + record["aspect"]]


def interval_double_transit(targets, ju_signs, sa_signs):
    """GO §4.5: J = ∪_T J_T and S = ∪_T S_T (merged), spans = J ∩ S (merged)."""
    j = _merge([sp for t in targets for sp in _held(_aspect_record("Ju", t, ju_signs))])
    k = _merge([sp for t in targets for sp in _held(_aspect_record("Sa", t, sa_signs))])
    return [{"start": a, "end": b} for a, b in _intersect(j, k)]


def double_transit_spans(natal, s, x, reference, variant, t0, t1, signal=None):
    """GO §4 DoubleTransitSpans {spans, variant, unverified: true, source} for bhāva x counted from the natal Lagna or
    Moon. `natal` is natal_chart's; its place is the transits' observer under topocentric positions. `x`, `reference`
    and `variant`, then the window, then cancellation and the natal chart (GO §2.1, the order of the checks)."""
    x = _check_double(x, reference, variant)
    transits.check_window(t0, t1)
    if signal is not None and signal.aborted:  # GO §4.2 step 2: checked before the natal chart is read
        raise TransitError("CANCELLED", "cancelled")
    targets = double_transit_targets(natal, x, reference, variant)
    go1 = transit_sign_spans(s, natal["place"], ["Ju", "Sa"], t0, t1, signal)["spans"]
    return {"spans": interval_double_transit(targets, go1[0]["signs"], go1[1]["signs"]), "variant": variant,
            "unverified": True, "source": GO3_SOURCE}


# ---------------------------------------------------------------------------------------------
# GO §5 GO5 transitContacts
# ---------------------------------------------------------------------------------------------


def _finite(x):
    return not isinstance(x, bool) and isinstance(x, (int, float)) and math.isfinite(x)


def _check_points(points):
    """GO §5.2's refusals of `points`: not a list; an element that is not an object; a label other than As or a graha
    id of CANON; a lon not finite in [0, 360); a birth, when present, that is not a closed interval {start, end} of
    finite instants with start <= end; a touch, when present in a birth, that is not an object, whose jdUt is not a
    finite number in [start − 5 min, end + 5 min], or whose retrograde is not a bool. A key that is present holds a
    value: None is refused."""
    if not isinstance(points, list):
        raise _invalid("points must be a list, not %r" % (points,))
    for p in points:
        label = p.get("point") if isinstance(p, dict) else None
        if not isinstance(label, str) or label not in _POINT_RANK:
            raise _invalid("a point label must be 'As' or a graha id, not %r" % (label,))
        lon = p["lon"] if "lon" in p else None
        if not _finite(lon) or not 0 <= lon < 360:
            raise _invalid("a point longitude must be finite in [0, 360), not %r" % (lon,))
        if "birth" not in p:
            continue
        b = p["birth"]
        span = (b.get("start"), b.get("end")) if isinstance(b, dict) else (None, None)
        if not _finite(span[0]) or not _finite(span[1]) or span[0] > span[1]:
            raise _invalid("a time of birth must be a closed interval of finite instants, not %r" % (b,))
        if "touch" in b:
            touch = b["touch"]
            jd, retro = (touch.get("jdUt"), touch.get("retrograde")) if isinstance(touch, dict) else (None, None)
            if (not _finite(jd) or not span[0] - TOUCH_BAND_DAYS <= jd <= span[1] + TOUCH_BAND_DAYS
                    or not isinstance(retro, bool)):
                raise _invalid("a touch must be a station {jdUt, retrograde} within 5 min of the time of birth, not %r"
                               % (touch,))


def _at_point(crossings):
    """GO §5.2 step 3: the contacts among one arc classifier's crossings, the boundary at P itself (11 -> 0 direct,
    0 -> 11 retrograde), in time order."""
    return [c for c in crossings if (c["from"], c["to"]) in ((11, 0), (0, 11))]


def _passes(contacts):
    """GO §5.2 step 4: each contact, in time order, with its pass in the run of alternating contacts."""
    out = []
    for c in contacts:
        k = out[-1][1] + 1 if out and out[-1][0]["motion"] != c["motion"] else 1
        out.append((c, k))
    return out


def _touched_run(contacts, birth, lo, t1):
    """GO §5.2 step 5 (D12, F10): the run of a graha's own point whose birth carries a touch. The scan's crossings with
    T0 − 1 s <= jdUt <= T1 + 1 s or |jdUt − touch.jdUt| <= 10 min are dropped; in their place, when
    lo <= touch.jdUt <= t1, the pair at touch.jdUt is counted (direct then retrograde at a retrograde station,
    retrograde then direct otherwise), marked `pair`: never emitted."""
    touch = birth["touch"]
    tj = touch["jdUt"]
    kept = [c for c in contacts
            if not (birth["start"] - BIRTH_MARGIN <= c["jdUt"] <= birth["end"] + BIRTH_MARGIN
                    or abs(c["jdUt"] - tj) <= TOUCH_DROP_DAYS)]
    if lo <= tj <= t1:
        motions = ("direct", "retrograde") if touch["retrograde"] else ("retrograde", "direct")
        kept.extend({"jdUt": tj, "motion": m, "pair": True} for m in motions)
        kept.sort(key=lambda c: c["jdUt"])  # stable: the pair keeps its order
    return kept


def _contact_key(c):
    """GO §5.2 step 6: by jdUt, then the body in CANON, then the point (As first), then pointLon."""
    return (c["jdUt"], _RANK[c["body"]], _POINT_RANK[c["point"]], c["pointLon"])


def _contacts(ctx, bodies, points, t0, t1):
    lo = max(astro.JD_MIN, t0 - LOOKBACK_DAYS)
    out = []
    for body in bodies:
        for p in points:
            b0 = p["lon"]

            def arc(lon, b0=b0):
                return transits.c_arc(lon, b0)

            tr, stations, cr = transits.scan(ctx, body, lo, t1, t0, t1, {"arc": arc})
            contacts = _at_point(cr["arc"])
            # GO §5.2 step 5 (F2, F3, D9): a body whose longitude at t0 equals P bit for bit is on P at t0. Its first
            # crossing at P after t0, when retrograde and before its first located station after t0, is its departure:
            # the contact at t0, counted in the run, not emitted.
            departure = None
            if tr.lon(t0) == b0:
                first = next((c for c in contacts if c["jdUt"] > t0), None)
                next_station = min((t for t, _kind in stations if t > t0), default=math.inf)
                if first is not None and first["motion"] == "retrograde" and first["jdUt"] < next_station:
                    departure = first
            # GO §5.2 step 5 (F7, D11): the graha's own point with a time of birth [T0, T1]: its crossings of that point
            # with T0 − 1 s <= jdUt <= T1 + 1 s are its natal position, counted in the run, not emitted. When the birth
            # carries a touch (D12), the run is _touched_run's.
            birth = p.get("birth") if p["point"] == body else None
            if birth is not None and "touch" in birth:
                contacts = _touched_run(contacts, birth, lo, t1)
            for c, k in _passes(contacts):
                if not t0 < c["jdUt"] < t1 or c is departure or c.get("pair"):
                    continue
                if birth is not None and birth["start"] - BIRTH_MARGIN <= c["jdUt"] <= birth["end"] + BIRTH_MARGIN:
                    continue
                out.append({"body": body, "point": p["point"], "pointLon": b0, "jdUt": c["jdUt"],
                            "motion": c["motion"], "pass": k})
    out.sort(key=_contact_key)
    return out


def _dump_contact_key(c):
    """GO §8.1 dump order (F2, D10): the body in CANON, then the point (As first), then pointLon, then jdUt."""
    return (_RANK[c["body"]], _POINT_RANK[c["point"]], c["pointLon"], c["jdUt"])


def transit_contacts_at(s, place, bodies, points, t0, t1, signal=None):
    """GO §5.2: the contacts of `bodies` with `points` ([{point, lon, birth?}]: the label As or a graha id, each lon
    finite in [0, 360), birth a closed interval {start, end, touch?}, touch a station {jdUt, retrograde}) inside
    (t0, t1), with passes counted over the lookback [max(jdUtMin, t0 − 400), t1]. Counted, not emitted: a departure
    from P at t0, a graha's crossings of its own point within its time of birth ± 1 s and, for a point whose birth
    carries a touch, the pair at the station in place of the crossings near it. The bodies and the points are checked
    before the window, as GO §5.2 orders them."""
    bodies = _check_bodies(bodies)
    _check_points(points)
    transits.check_window(t0, t1)
    return _contacts(_Ctx(s, place, signal), bodies, points, t0, t1)


def _check_requested(requested):
    """GO §5.1 step 1: natalPoints non-empty, at most 10, no duplicate, each As or a graha id of CANON."""
    if (not isinstance(requested, list) or not requested or len(requested) > MAX_POINTS
            or any(not isinstance(p, str) or p not in _POINT_RANK for p in requested)
            or len(set(requested)) != len(requested)):
        raise _invalid("natalPoints %r" % (requested,))


def natal_points(natal, requested):
    """GO §5.1 steps 1, 3 and 4: the requested points' {point, lon, birth}, As first, then CANON. Under an unknown birth
    time As is refused and each graha gives the two edges of its day range, ascending, one when equal. Each graha's
    point carries the chart's time of birth, {start: T0, end: T1}: the chart instant twice, or the birth day U0, U1; the
    Lagna's carries none. An edge touched at a station (natal["touches"]) carries it as birth.touch; when the two edges
    are one point, it carries the upper edge's touch, or else the lower edge's."""
    _check_requested(requested)
    out = []
    for p in POINTS:
        if p not in requested:
            continue
        if p == "As":
            if not natal["timeKnown"]:
                raise _invalid(MSG_AS)
            out.append({"point": p, "lon": natal["lagna"]})
            continue
        birth = {"start": natal["birth"][0], "end": natal["birth"][1]}
        if natal["timeKnown"]:
            out.append({"point": p, "lon": natal["lons"][p], "birth": birth})
        else:
            upper_touch, lower_touch = natal["touches"][p]
            lower, upper = astro.norm(natal["arcs"][p]["lo"]), astro.norm(natal["arcs"][p]["hi"])
            if lower == upper:
                edges = [(lower, upper_touch if upper_touch is not None else lower_touch)]
            else:
                edges = sorted([(lower, lower_touch), (upper, upper_touch)], key=lambda e: e[0])
            for lon, touch in edges:
                b = dict(birth) if touch is None else dict(birth, touch=dict(touch))
                out.append({"point": p, "lon": lon, "birth": b})
    return out


def transit_contacts(natal, s, bodies, requested, t0, t1, signal=None):
    """GO §5 TransitContacts {contacts} of `bodies` with the natal points `requested`. `bodies`, then `natalPoints`,
    then the window, then cancellation and the natal chart (GO §2.1, the order of the checks; GO §5.1 steps 1-2)."""
    bodies = _check_bodies(bodies)
    _check_requested(requested)
    transits.check_window(t0, t1)
    if signal is not None and signal.aborted:
        raise TransitError("CANCELLED", "cancelled")
    points = natal_points(natal, requested)
    return {"contacts": transit_contacts_at(s, natal["place"], bodies, points, t0, t1, signal)}


# ---------------------------------------------------------------------------------------------
# GO §8 the `transit-spans-ext` cross-check section
# ---------------------------------------------------------------------------------------------


def _span_json(sp):
    return {"start_jd": sp["start"], "end_jd": sp["end"]}


def ext_section(case, s):
    """GO §8.1 for one case under settings s, or None when the window with GO5's lookback leaves the range."""
    t0 = case["jd_ut"]
    t1 = t0 + DUMP_WINDOW_DAYS
    if t0 - LOOKBACK_DAYS < astro.JD_MIN or t1 > astro.JD_MAX:
        return None
    natal = natal_chart(case, s)
    ctx = _Ctx(s, natal["place"])
    go1 = [_body_spans(ctx, b, t0, t1) for b in CANON]
    signs = {r["body"]: r["signs"] for r in go1}
    moon, lagna = _sign(natal["lons"]["Mo"]), _sign(natal["lagna"])
    aspects = [_aspect_record(b, t, signs[b]) for b in ("Ju", "Sa") for t in (moon, lagna)]
    doubles = []
    for x, reference, variant in DUMP_DOUBLE:
        spans = interval_double_transit(double_transit_targets(natal, x, reference, variant), signs["Ju"], signs["Sa"])
        doubles.append({"x": x, "reference": reference, "variant": variant, "spans": [_span_json(sp) for sp in spans],
                        "unverified": True, "source": GO3_SOURCE})
    bodies = _check_bodies(DUMP_CONTACT_BODIES)
    contacts = sorted(_contacts(ctx, bodies, natal_points(natal, list(POINTS)), t0, t1), key=_dump_contact_key)
    return {
        "window": {"start_jd": t0, "end_jd": t1},
        "sign_spans": {
            "basis": basis_of(s),
            "spans": [{"body": r["body"],
                       "signs": [{"start_jd": sp["start"], "end_jd": sp["end"], "sign": sp["sign"],
                                  "entered_by": sp["enteredBy"], "left_by": sp["leftBy"]} for sp in r["signs"]],
                       "vakra": [_span_json(sp) for sp in r["vakra"]]} for r in go1],
        },
        "aspect_spans": [{"body": a["body"], "target_sign": a["targetSign"],
                          "occupy": [_span_json(sp) for sp in a["occupy"]],
                          "aspect": [{"start_jd": sp["start"], "end_jd": sp["end"], "nth": sp["nth"]}
                                     for sp in a["aspect"]],
                          "tag": a["tag"], "source": a["source"]} for a in aspects],
        "double_transit": doubles,
        "contacts": [{"body": c["body"], "point": c["point"], "point_lon": c["pointLon"], "t_jd": c["jdUt"],
                      "motion": c["motion"], "pass": c["pass"]} for c in contacts],
    }


def transit_spans_ext(case):
    """ARCHITECTURE "Extension: transit-spans-ext" (GO §8): the case's window under its calc patch (dump.py has already
    nulled the section for any leaf outside VARIANTS) and its fixed ΔT."""
    s = settings()
    try:
        return ext_section(case, s)
    finally:
        astro.init()


def TOLERANCE(path):
    """GO §8.3: keys ending in `_jd` 1e-5 d; `point_lon` 1e-6°, circular; every other leaf exact (compare.py compares
    integers, booleans and strings exactly; no other leaf is a float)."""
    last = path[-1] if path else ""
    if isinstance(last, str):
        if last.endswith("_jd"):
            return 1e-5
        if last == "point_lon":
            return (1e-6, True)
    return 0.0
