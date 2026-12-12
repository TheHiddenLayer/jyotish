/**
 * The generated skies of test/ui/wheel-skies.test.ts and their audit (shared with probes). The nakṣatra wheel's graha rings over generated skies (HARD-PROBLEM PROTOCOL: a rule written over many seeded inputs,
 * never pinned instants alone). Converge-2 U5 found the transit layout correct only at the pinned instants: on the
 * 2026-02-17 eclipse with Aries at the top tVe stood 28.75 px inside Sagittarius (the ladder's last rung had no centre
 * rule), leaders ran to 72.9 px and pointers rode the Lagna line.
 *
 * Each case draws a sky with the constraints of the real one (Mercury within 28° of the Sun, Venus within 47°, Ketu
 * opposite Rāhu) and a high chance of a stellium (an eclipse season: the Moon and the nodes with the Sun; the slow
 * grahas joining it), over the two e2e charts and generated natal charts, both orientations and both directions, and
 * both retrograde-marker grammars. On every case, both rings:
 *
 * - every graha is drawn, and `ringFaults` finds nothing;
 * - every label's drawn box has its centre inside its own graha's sign (SIGN_CLEAR_PX inside wherever the sign holds its
 *   labels so: `LADDER` steps down to 2 px and 0 only where it cannot, and never past the boundary);
 * - (transits) every label within TRANSIT_SHIFT_CAP_DEG of its tick (a group's: the member its pointer reaches, of its bracket;
 *   of the Lagna line for a label beyond it; none for a label pressed against the line's clearance, its tick on the
 *   line's side of it), every leader LEADER_CAP_PX or shorter, no two leaders running as rails over RAIL_CAP_PX;
 * - no leader runs along the Lagna line: it leaves the line at RAIL_DEG or more until LEADER_LAGNA_CLEAR_PX clear of it,
 *   and stays clear; it never runs within RAIL_GAP_PX of it, near parallel, for more than RAIL_CAP_PX; a leader that
 *   crosses it (its label beyond the line, its graha in a sliver too narrow for it) crosses at LAGNA_CROSS_DEG or more.
 */
import {
  LABEL_HALF_H,
  LAGNA_CLEAR_PX,
  LAGNA_CROSS_DEG,
  LEADER_CAP_PX,
  LEADER_LAGNA_CLEAR_PX,
  RAIL_CAP_PX,
  RAIL_DEG,
  TRANSIT_SHIFT_CAP_DEG,
  WHEEL_C,
  WHEEL_R,
  lagnaRail,
  lagnaStart,
  natalRing,
  placeNatalRing,
  placeRing,
  railOf,
  ringFaults,
  ringStrokes,
  transitRing,
  wheelLonAt,
  wheelMarker,
  wheelPoint,
  type PlacedLabel,
  type Pointer,
  type RingItem,
  type Strokes,
  type WheelDirection,
  type WheelOrientation,
} from '../../src/renderer/src/model/wheel'

type Pt = readonly [number, number]

/** mulberry32: a small seeded generator (the cases are the same on every run). */
function rng(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const mod = (x: number): number => ((x % 360) + 360) % 360
const GRAHAS = ['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa', 'Ra', 'Ke'] as const
type G = (typeof GRAHAS)[number]

/**
 * A sky with the real one's constraints and a high chance of a stellium round the Sun: Mercury within 28°, Venus within
 * 47°; the Moon with the Sun on 40 % of skies (a new moon or an eclipse), the nodes on 40 % (an eclipse season, Ketu
 * opposite), each slow graha on 35 %.
 */
function sky(r: () => number): Record<G, number> {
  const u = (a: number, b: number): number => a + (b - a) * r()
  const Su = u(0, 360)
  const near = (p: number, w: number): number => (r() < p ? mod(Su + u(-w, w)) : u(0, 360))
  const Ra = near(0.4, 18)
  return { Su, Mo: near(0.4, 16), Ma: near(0.35, 22), Me: mod(Su + u(-28, 28)), Ju: near(0.35, 22), Ve: mod(Su + u(-47, 47)), Sa: near(0.35, 22), Ra, Ke: mod(Ra + 180) }
}

/** The app's label widths at 1440 without a marker (the U5 q1 probe: Inter 10 px, natal 600, transit 500 with its `t`). */
const NATAL_W: Record<string, number> = { As: 12.7, Su: 12.63, Mo: 15.31, Ma: 14.97, Me: 15.14, Ju: 11.92, Ve: 12.62, Sa: 12.25, Ra: 12.22, Ke: 12.55 }
const TRANSIT_W: Record<string, number> = { Su: 15.88, Mo: 18.59, Ma: 18.22, Me: 18.41, Ju: 15.18, Ve: 15.74, Sa: 15.42, Ra: 15.52, Ke: 15.77 }
/** R 600 in the bundled Inter at the 10 px floor and the chart's 0.6 px tracking (wheel.test.ts). */
const R10 = 6.53
/** The transit prefix `t` at 500, 10 px: no narrower than 3 px (a bare label here is at least as wide as the app's). */
export const T_MIN_PX = 3

const CHARTS: Record<string, Record<string, number>> = {
  'Chennai 1980': { As: 338.6414, Su: 331.0353, Mo: 306.4688, Me: 314.888, Ke: 304.3965, Ve: 15.63, Ra: 124.3965, Ma: 125.4672, Ju: 129.2847, Sa: 149.9946 },
  'Delhi 2000': { As: 76.338091, Su: 256.5157, Mo: 199.4705, Ma: 304.1101, Me: 248.0361, Ju: 1.3999, Ve: 217.7126, Sa: 16.5424, Ra: 101.1874, Ke: 281.1874 },
}

export interface Case {
  name: string
  o: WheelOrientation
  d: WheelDirection
  natal: RingItem<string>[]
  transit: RingItem<string>[]
  asc: number
}

const ORIENT: readonly [WheelOrientation, WheelDirection][] = [
  ['aries-top', 'anticlockwise'],
  ['aries-top', 'clockwise'],
  ['lagna-left', 'anticlockwise'],
  ['lagna-left', 'clockwise'],
]

export function cases(seed: number, n: number): Case[] {
  const r = rng(seed)
  const out: Case[] = []
  for (let k = 0; k < n; k++) {
    const [o, d] = ORIENT[k % 4]!
    const m = wheelMarker(r() < 0.75 ? 400 : 300, 2)
    const rW = m.lead + R10 + 0.6
    // Two in three cases over an e2e chart, the rest over a generated natal chart (a stellium as likely as in the sky).
    const which = k % 3
    const natalLons: Record<string, number> = which < 2 ? CHARTS[which === 0 ? 'Chennai 1980' : 'Delhi 2000']! : { As: r() * 360, ...sky(r) }
    const natalRetro = new Set(GRAHAS.filter((g) => ['Ma', 'Me', 'Ju', 'Ve', 'Sa'].includes(g) && r() < 0.3))
    const t = sky(r)
    const retro = new Set(GRAHAS.filter((g) => ['Ma', 'Me', 'Ju', 'Ve', 'Sa'].includes(g) && r() < 0.3))
    const asc = natalLons.As!
    out.push({
      name: `#${k} ${which === 0 ? 'Chennai 1980' : which === 1 ? 'Delhi 2000' : 'generated natal'} ${o} ${d} ${m.sup ? 'sup' : 'suffix'} (${GRAHAS.map((g) => `${g} ${t[g].toFixed(2)}${retro.has(g) ? 'R' : ''}`).join(', ')})`,
      o,
      d,
      asc,
      natal: Object.entries(natalLons).map(([g, lon]) => ({ item: g, lon, w: NATAL_W[g]! + (natalRetro.has(g as G) ? rW : 0), top: natalRetro.has(g as G) ? m.top : LABEL_HALF_H })),
      transit: GRAHAS.map((g) => {
        const w = TRANSIT_W[g]! + (retro.has(g) ? rW : 0)
        return { item: g, lon: t[g], w, bare: w - T_MIN_PX, top: retro.has(g) ? m.top : LABEL_HALF_H }
      }),
    })
  }
  return out
}

/**
 * Skies with a stellium of five to eight grahas in one sign (U5 f2: the 1962-02-04/05 aṣṭagraha, eight in Makara, over
 * a Makara Lagna put transit centres up to 18.56 px into the next sign, and `cases` draws so many in one sign only
 * rarely). The sign is drawn at random; its grahas are the Sun with any of the others that may stand there (Mercury and
 * Venus within their elongations of it, one node, the Moon and the slow grahas anywhere in it); the rest anywhere, Ketu
 * opposite Rāhu. Half the natal Lagnas stand in that sign (the Lagna line through the crowded sector), over the two e2e
 * charts and generated natal charts (whose own stellia may deepen the natal band and narrow the transit ring), every
 * orientation and direction, both marker grammars. A graha is retrograde where a real one can be, on 30 % of the skies
 * where it can: Mars, Jupiter and Saturn only 110° or more from the Sun (they station at elongations of about 136°,
 * 116° and 110° and stay retrograde through their opposition), Mercury and Venus only within 21° and 30° of it (they
 * station at about 18–21° and 28–29° and turn back through their inferior conjunction). So the stellium's own Mars,
 * Jupiter and Saturn, with the Sun, are never retrograde.
 */
export function stellia(seed: number, n: number): Case[] {
  const r = rng(seed)
  const u = (a: number, b: number): number => a + (b - a) * r()
  const out: Case[] = []
  for (let k = 0; k < n; k++) {
    const [o, d] = ORIENT[k % 4]!
    const m = wheelMarker(r() < 0.75 ? 400 : 300, 2)
    const rW = m.lead + R10 + 0.6
    const s0 = Math.floor(r() * 12) * 30
    const inSign = (): number => s0 + u(0.05, 29.95)
    const size = 5 + Math.floor(r() * 4)
    // The Sun, then the others in a random order until the stellium has its size; a node joins as one of them.
    const others = ['Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa', r() < 0.5 ? 'Ra' : 'Ke'].sort(() => r() - 0.5)
    const chosen = new Set(['Su', ...others.slice(0, size - 1)])
    const t: Record<string, number> = { Su: inSign() }
    for (const g of ['Mo', 'Ma', 'Ju', 'Sa']) t[g] = chosen.has(g) ? inSign() : u(0, 360)
    // Mercury within 28° of the Sun and Venus within 47°: inside the sign where chosen (the Sun is there), else outside it.
    const near = (g: string, w: number): number => {
      for (;;) {
        const x = chosen.has(g) ? inSign() : mod(t.Su! + u(-w, w))
        if (Math.abs(((x - t.Su! + 540) % 360) - 180) <= w && (chosen.has(g) || Math.floor(x / 30) * 30 !== s0)) return x
      }
    }
    t.Me = near('Me', 28)
    t.Ve = near('Ve', 47)
    const node = chosen.has('Ra') ? inSign() : chosen.has('Ke') ? mod(inSign() + 180) : u(0, 360)
    t.Ra = node
    t.Ke = mod(node + 180)
    const which = k % 3
    const natalLons: Record<string, number> = which < 2 ? { ...CHARTS[which === 0 ? 'Chennai 1980' : 'Delhi 2000']! } : { As: r() * 360, ...sky(r) }
    // Half the Lagnas in the crowded sign (the line through its sector).
    if (r() < 0.5) natalLons.As = inSign()
    const natalRetro = new Set(GRAHAS.filter((g) => ['Ma', 'Me', 'Ju', 'Ve', 'Sa'].includes(g) && r() < 0.3))
    const elong = (g: string): number => Math.abs(((t[g]! - t.Su! + 540) % 360) - 180)
    const canTurn = (g: string): boolean => (g === 'Me' ? elong(g) <= 21 : g === 'Ve' ? elong(g) <= 30 : elong(g) >= 110)
    const retro = new Set(GRAHAS.filter((g) => ['Ma', 'Me', 'Ju', 'Ve', 'Sa'].includes(g) && canTurn(g) && r() < 0.3))
    const asc = natalLons.As!
    out.push({
      name: `#${k} ${which === 0 ? 'Chennai 1980' : which === 1 ? 'Delhi 2000' : 'generated natal'} As ${asc.toFixed(2)} ${o} ${d} ${m.sup ? 'sup' : 'suffix'} (${GRAHAS.map((g) => `${g} ${t[g]!.toFixed(2)}${retro.has(g) ? 'R' : ''}`).join(', ')})`,
      o,
      d,
      asc,
      natal: Object.entries(natalLons).map(([g, lon]) => ({ item: g, lon, w: NATAL_W[g]! + (natalRetro.has(g as G) ? rW : 0), top: natalRetro.has(g as G) ? m.top : LABEL_HALF_H })),
      transit: GRAHAS.map((g) => {
        const w = TRANSIT_W[g]! + (retro.has(g) ? rW : 0)
        return { item: g, lon: t[g]!, w, bare: w - T_MIN_PX, top: retro.has(g) ? m.top : LABEL_HALF_H }
      }),
    })
  }
  return out
}

/**
 * The 1962-02-03/04/05 aṣṭagraha (eight grahas in Makara; Lahiri longitudes from pyswisseph, the reviewer's U5 q1
 * probe), Mercury retrograde, over both e2e charts with the Lagna moved through Makara (272° to 299°), every orientation
 * and direction, the R as a superscript.
 */
export function ashtagraha(): Case[] {
  const SKIES: Record<string, Record<string, number>> = {
    '1962-02-04 12:00': { Su: 291.6418, Mo: 281.3567, Ma: 278.4679, Me: 294.4666, Ju: 295.114, Ve: 293.5265, Sa: 280.3945, Ra: 114.8742, Ke: 294.8742 },
    '1962-02-05 06:00': { Su: 292.4025, Mo: 292.5988, Ma: 279.0509, Me: 293.5846, Ju: 295.2934, Ve: 294.4678, Sa: 280.4827, Ra: 114.8345, Ke: 294.8345 },
    '1962-02-03 18:00': { Su: 290.881, Mo: 270.2509, Ma: 277.8852, Me: 295.3139, Ju: 294.9347, Ve: 292.5851, Sa: 280.3063, Ra: 114.914, Ke: 294.914 },
  }
  const m = wheelMarker(400, 2)
  const rW = m.lead + R10 + 0.6
  const out: Case[] = []
  for (const [chart, natal0] of Object.entries(CHARTS))
    for (const As of [272, 276, 280, 284, 288, 292, 296, 299])
      for (const [o, d] of ORIENT)
        for (const [when, lons] of Object.entries(SKIES))
          out.push({
            name: `${chart} As ${As} ${o} ${d} ${when}`,
            o,
            d,
            asc: As,
            natal: Object.entries({ ...natal0, As }).map(([g, lon]) => ({ item: g, lon, w: NATAL_W[g]!, top: LABEL_HALF_H })),
            transit: GRAHAS.map((g) => {
              const w = TRANSIT_W[g]! + (g === 'Me' ? rW : 0)
              return { item: g, lon: lons[g]!, w, bare: w - T_MIN_PX, top: g === 'Me' ? m.top : LABEL_HALF_H }
            }),
          })
  return out
}

const distPtSeg = (p: Pt, a: Pt, b: Pt): number => {
  const dx = b[0] - a[0]
  const dy = b[1] - a[1]
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1)))
  return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy)
}
const signOf = (lon: number): number => Math.floor(mod(lon) / 30)
const turn = (a: number, b: number): number => {
  const x = mod(b - a)
  return x > 180 ? x - 360 : x
}

/** The distance between a segment and a box (0 where they meet). */
function segBoxDist(p: Pt, q: Pt, b: { x0: number; y0: number; x1: number; y1: number }): number {
  const inside = (x: Pt): boolean => x[0] >= b.x0 && x[0] <= b.x1 && x[1] >= b.y0 && x[1] <= b.y1
  if (inside(p) || inside(q)) return 0
  const cs: Pt[] = [
    [b.x0, b.y0],
    [b.x1, b.y0],
    [b.x1, b.y1],
    [b.x0, b.y1],
  ]
  const cross = (a: Pt, c: Pt, e: Pt, f: Pt): boolean => {
    const s = (u: Pt, v: Pt, w: Pt): number => (v[0] - u[0]) * (w[1] - u[1]) - (v[1] - u[1]) * (w[0] - u[0])
    return s(a, c, e) * s(a, c, f) < 0 && s(e, f, a) * s(e, f, c) < 0
  }
  for (let i = 0; i < 4; i++) if (cross(p, q, cs[i]!, cs[(i + 1) % 4]!)) return 0
  const segPt = (x: Pt, a: Pt, c: Pt): number => distPtSeg(x, a, c)
  return Math.min(...cs.map((c) => segPt(c, p, q)), ...[p, q].map((x) => Math.hypot(Math.max(b.x0 - x[0], 0, x[0] - b.x1), Math.max(b.y0 - x[1], 0, x[1] - b.y1))))
}

/** How far the drawn box's centre (not the text anchor: a raised marker lifts the box) stands inside its own sign. */
function centreMargin(l: PlacedLabel<string>, o: WheelOrientation, d: WheelDirection, asc: number): number {
  const cy = l.y + (LABEL_HALF_H - l.top) / 2
  const at = wheelLonAt([l.x, cy], o, d, asc)
  const s0 = signOf(l.lon) * 30
  const rr = Math.hypot(l.x - WHEEL_C, cy - WHEEL_C)
  const deg = Math.min(turn(s0, at), turn(at, s0 + 30))
  return rr * Math.sin((Math.max(-90, Math.min(90, deg)) * Math.PI) / 180)
}

/**
 * Where a leader crosses the Lagna line (its graha in the sliver between the line and its sign's boundary, the label
 * beyond the line in its own sign), the angle between them (degrees); null where it does not cross.
 */
function crossAngle(ptr: Pointer, l0: Pt, l1: Pt): number | null {
  const side = (p: Pt, a: Pt, b: Pt): number => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])
  if (side(ptr.t, l0, l1) * side(ptr.e, l0, l1) >= 0 || side(l0, ptr.t, ptr.e) * side(l1, ptr.t, ptr.e) >= 0) return null
  const a: Pt = [ptr.e[0] - ptr.t[0], ptr.e[1] - ptr.t[1]]
  const b: Pt = [l1[0] - l0[0], l1[1] - l0[1]]
  return (Math.asin(Math.min(1, Math.abs(a[0] * b[1] - a[1] * b[0]) / (Math.hypot(a[0], a[1]) * Math.hypot(b[0], b[1])))) * 180) / Math.PI
}

/**
 * The leader's worst breach of the Lagna rule: along the leader (s px from the tick's end), its distance from the line
 * must be at least min(LEADER_LAGNA_CLEAR_PX, its distance at the tick's end + s · sin RAIL_DEG). Returns the least
 * slack (negative: a breach), sampled every 0.25 px.
 */
function lagnaSlack(ptr: Pointer, l0: Pt, l1: Pt): number {
  const len = Math.hypot(ptr.e[0] - ptr.t[0], ptr.e[1] - ptr.t[1])
  const d0 = distPtSeg(ptr.t, l0, l1)
  let worst = Infinity
  for (let s = 0; s <= len + 1e-9; s += 0.25) {
    const f = Math.min(1, s / (len || 1))
    const x: Pt = [ptr.t[0] + (ptr.e[0] - ptr.t[0]) * f, ptr.t[1] + (ptr.e[1] - ptr.t[1]) * f]
    worst = Math.min(worst, distPtSeg(x, l0, l1) - Math.min(LEADER_LAGNA_CLEAR_PX, d0 + s * Math.sin((RAIL_DEG * Math.PI) / 180)))
  }
  return worst
}

export function audit(c: Case): string[] {
  const { o, d, asc } = c
  const out: string[] = []
  const { labels: natal, sep } = placeNatalRing(c.natal, o, d, asc, asc)
  const g = transitRing(sep)
  const transit = placeRing(c.transit, g, o, d, asc, asc)
  // The Lagna line as the wheel draws it: from the transit ring's inside, or from the separator where it withdrew from
  // a transit sign too crowded for it (`lagnaStart`, the ladder's last rung), to the nakṣatra ring.
  const l0 = wheelPoint(asc, lagnaStart(transit), o, d, asc)
  const l1 = wheelPoint(asc, WHEEL_R.nakInner, o, d, asc)
  const rings: { name: string; labels: PlacedLabel<string>[]; s: Strokes<PlacedLabel<string>>; items: RingItem<string>[]; caps: boolean }[] = [
    { name: 'natal', labels: natal, s: ringStrokes(natal, natalRing(sep), o, d, asc, asc, (l) => l.item === 'As'), items: c.natal, caps: false },
    { name: 'transit', labels: transit, s: ringStrokes(transit, g, o, d, asc, asc), items: c.transit, caps: true },
  ]
  for (const ring of rings) {
    const p = `${ring.name}:`
    const drawn = ring.labels.filter(Boolean).map((l) => l.item)
    if (drawn.length !== ring.items.length || ring.items.some((it) => !drawn.includes(it.item))) out.push(`${p} not every graha drawn (${drawn.join(' ')})`)
    for (const f of ringFaults(ring.labels, ring.s, asc, o, d, asc)) out.push(`${p} ${f}`)
    for (const l of ring.labels) {
      const m = centreMargin(l, o, d, asc)
      if (m < -1e-6) out.push(`${p} ${l.item} centre ${m.toFixed(2)} px inside its sign`)
    }
    const ptrs = ring.s.ticks.map((t) => ({ who: t.members.map((x) => x.item).join(''), t }))
    for (const { who, t } of ptrs) {
      const ptr = t.pointer
      if (!ptr) continue
      const cross = crossAngle(ptr, l0, l1)
      const slack = cross === null ? lagnaSlack(ptr, l0, l1) : 0
      if (cross !== null && cross < LAGNA_CROSS_DEG - 1e-6) out.push(`${p} ${who} leader crosses the Lagna line at ${cross.toFixed(1)}°`)
      if (slack < -1e-6) out.push(`${p} ${who} leader runs along the Lagna line (short by ${(-slack).toFixed(2)} px)`)
      const lr = lagnaRail(ptr, l0, l1)
      if (lr > RAIL_CAP_PX + 1e-6) out.push(`${p} ${who} leader runs as a rail of the Lagna line for ${lr.toFixed(1)} px`)
      if (!ring.caps) continue
      const lead = Math.hypot(ptr.e[0] - ptr.t[0], ptr.e[1] - ptr.t[1])
      if (lead > LEADER_CAP_PX + 1e-6) out.push(`${p} ${who} leader ${lead.toFixed(1)} px`)
      // Within the cap of its tick (its bracket): the member a group's pointer reaches (the group is read from its
      // bracket through that one pointer), else the shape (a shared tick's row) as one. A label beyond the Lagna line stands within the cap of the line; a
      // label pressed against the line's clearance, its tick on the line's side of it, as near as the line allows.
      const span = t.span ?? [t.lon, t.lon]
      const to = t.members.find((m) => m.pointed)
      const shapes: { geom: { x: number; y: number; w: number; top: number }; tick: number }[] = to
        ? [{ geom: to, tick: t.span ? to.lon : t.lon }]
        : [{ geom: t.members[0]!.row ?? t.members[0]!, tick: t.lon }]
      for (const { geom, tick } of shapes) {
        const b = { x0: geom.x - geom.w / 2, y0: geom.y - geom.top, x1: geom.x + geom.w / 2, y1: geom.y + LABEL_HALF_H }
        const lam = wheelLonAt([geom.x, geom.y], o, d, asc)
        const toLine = Math.sign(turn(lam, tick)) === Math.sign(turn(lam, asc))
        if (segBoxDist(l0, l1, b) < LAGNA_CLEAR_PX + 1 && toLine) continue
        const beyond = Math.abs(mod(lam - asc) - mod(tick - asc)) >= 180
        const [a0, a1] = beyond ? [asc, asc] : span
        const inSpan = turn(a0, lam) >= 0 && turn(lam, a1) >= 0
        const shift = inSpan ? 0 : Math.min(Math.abs(turn(a0, lam)), Math.abs(turn(a1, lam)))
        if (shift > TRANSIT_SHIFT_CAP_DEG + 1e-6) out.push(`${p} ${who} ${shift.toFixed(1)}° from its tick`)
      }
    }
    if (ring.caps)
      for (let i = 0; i < ptrs.length; i++)
        for (let j = i + 1; j < ptrs.length; j++) {
          const a = ptrs[i]!.t.pointer
          const b = ptrs[j]!.t.pointer
          if (!a || !b) continue
          const rl = railOf(a, b)
          if (rl > RAIL_CAP_PX + 1e-6) out.push(`${p} ${ptrs[i]!.who} × ${ptrs[j]!.who} rails ${rl.toFixed(1)} px`)
        }
  }
  return out
}

