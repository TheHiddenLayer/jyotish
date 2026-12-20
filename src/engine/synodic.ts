/**
 * SU1: a graha's synodic cycle with the Sun around an instant (docs/spec/redesign/IR-SU.md §1–§2; INSTRUMENTS-PORT
 * §5.3, §5.4). Owner IR-SU.
 *
 * The elongation e = signedDiff(λ_P, λ_Su) (chart frame) is sampled on the grid of integer JD UT. On each grid interval
 * a change of `e ≥ 0` is a conjunction or an opposition, a change of the geocentric motion predicate is a station, and
 * for Mercury and Venus a change of the sign of the geocentric elongation rate is a greatest elongation in longitude
 * (§2.2). The cycle runs from the latest start-kind conjunction at or before the request instant to the next one
 * (§2.3). Combustion entries and exits are found on the pieces between grid points and events, each piece with the orb
 * of its motion (§2.4). Every instant is the reference bisection of a fixed bracket to 1 ms (§0.2), so every request
 * instant of one cycle gets the same reply, `legAt` aside.
 */
import type {
  CalcSettings,
  ElongSense,
  GeoPosition,
  JdUt,
  PlanetId,
  SynodicArc,
  SynodicCycle,
  SynodicCycleRequest,
  SynodicEvent,
  SynodicLeg,
} from '@shared/types'
import { combustionOrbs } from './dignity'
import { ephemerisRange, siderealPosition, type RawEcliptic } from './ephemeris'
import { placeGeo, signedDiff } from './math'
import { assertCalcSettings } from './settings'
import { CANCEL_CHECK_EVALS, ONE_MS_DAYS, TransitError, type CancelSignal } from './transits'

/** §1: the grahas with a synodic cycle, in the order of the cross-check section (§8.1). */
export const SYNODIC_BODIES = ['Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa'] as const satisfies readonly PlanetId[]
export type SynodicBody = (typeof SYNODIC_BODIES)[number]

/** §2.8. */
export const SYNODIC_SOURCE =
  'IR-SU §2: elongation from the Sun in the chart frame · combustion astro-core §7.2 (Sūrya Siddhānta 9.2–9.9, 10.1) · stations transits §2–§3'

type Kind = SynodicEvent['kind']

/** §2.5: the order of events at one instant. */
const TIE = { flip: 0, conjunction: 1, elongation: 2, station: 3, orbSwitch: 4 } as const

/** An event found by §2.2 or §2.4; `k` is the left grid point of the grid interval it was found in. */
interface Found {
  t: number
  kind: Kind
  tie: number
  k: number
}

/** The events of §2.2 in one grid interval: at most one of each kind. */
interface IntervalEvents {
  conjunction: Found | null
  station: Found | null
  elongation: Found | null
}

/** e and λ_P at an instant, both in the chart frame (§0.3). */
interface Elong {
  e: number
  lon: number
}

/** A grid point: its elongation and the §2.1 predicates `retro` (false for the Moon) and `rising` (Me and Ve only). */
interface GridPoint extends Elong {
  retro: boolean
  rising: boolean
}

/** A span of an arc before its elongations are read. */
interface Span {
  kind: SynodicArc['kind']
  t0: number
  t1: number
  clipStart: boolean
  clipEnd: boolean
}

const isInner = (body: SynodicBody): boolean => body === 'Me' || body === 'Ve'

function cancelled(): TransitError {
  return new TransitError('CANCELLED', 'The synodic cycle was cancelled')
}

function internal(message: string): TransitError {
  return new TransitError('INTERNAL', `synodicCycle: ${message}`)
}

/** §1: Su, Ra and Ke are refused. */
function synodicBody(p: PlanetId): SynodicBody {
  const body = SYNODIC_BODIES.find((b) => b === p)
  if (body === undefined) {
    throw new TransitError('INVALID_INPUT', `The synodic cycle is defined for the Moon, Mars, Mercury, Jupiter, Venus and Saturn, not for ${String(p)}`)
  }
  return body
}

/** §0.2 `refine`: the reference bisection of [a, b] for a predicate whose value at a is `pa`; returns the right end. */
function bisect(a: number, b: number, pa: boolean, pred: (t: number) => boolean): number {
  let lo = a
  let hi = b
  while (hi - lo > ONE_MS_DAYS) {
    const m = (lo + hi) / 2
    if (pred(m) === pa) lo = m
    else hi = m
  }
  return hi
}

/**
 * §4.1 (SCOPE C3, C29): the sense of a graha's leg over the series window [S, E], for SU2's `ElongationSeries.sense` of
 * each of SU1's six grahas. `points` are the sample instants of the step-1 grid of IR-SKY §2.1 over [S, E] in order (a
 * patch end shared by two patches may repeat); `rate(t)` is the geocentric r at t (§0.2). Each pair of points whose
 * `rising` differs holds one turn, found by §0.2's `refine` as SU1 finds a greatest elongation (§2.2 item 3), so on
 * integer pairs the turns are SU1's, bit for bit. Only Mercury and Venus turn: the Moon's r stays positive and that
 * of Mars, Jupiter and Saturn negative over the whole range (§4.1).
 */
export function legSense(S: number, E: number, points: readonly number[], rate: (t: number) => number): ElongSense {
  const rising = (t: number): boolean => rate(t) > 0
  const senseOf = (up: boolean): ElongSense['atStart'] => (up ? 'east' : 'west')
  const ts = points.filter((t, i) => i === 0 || t !== points[i - 1])
  const up = ts.map(rising)
  let atStart = senseOf(up[0] === true)
  const turns: ElongSense['turns'] = []
  for (let i = 0; i + 1 < ts.length; i += 1) {
    const a = up[i] === true
    const b = up[i + 1] === true
    if (a === b) continue
    const g = bisect(ts[i] as number, ts[i + 1] as number, a, rising)
    if (g <= S) atStart = senseOf(b)
    else if (g < E) turns.push({ jdUt: g, sense: senseOf(b) })
  }
  return { atStart, turns }
}

/**
 * The ephemeris access of one request (§0.2, §0.3): positions in the chart frame (topocentric under
 * `core.positions.topocentric`, with the chart's place as the observer), speeds geocentric; every evaluation is
 * counted for the cancel flag (§1), and every grid point is checked against the ephemeris range.
 */
function makeSky(body: SynodicBody, req: SynodicCycleRequest, signal: CancelSignal | undefined) {
  const settings = req.settings
  const topocentric = settings.core.positions.topocentric
  const geo: GeoPosition | null = topocentric ? placeGeo(req.input.place) : null
  const geocentric: CalcSettings = topocentric
    ? { ...settings, core: { ...settings.core, positions: { ...settings.core.positions, topocentric: false } } }
    : settings
  const inner = isInner(body)
  const range = ephemerisRange()
  const gridMin = Math.ceil(range.jdUtMin)
  const gridMax = Math.floor(range.jdUtMax)
  let evals = 0
  const call = (t: number, b: 'Su' | SynodicBody, frame: 'chart' | 'geocentric'): RawEcliptic => {
    evals += 1
    if (evals % CANCEL_CHECK_EVALS === 0 && signal?.aborted === true) throw cancelled()
    return frame === 'chart' ? siderealPosition(t, b, settings, geo) : siderealPosition(t, b, geocentric, null)
  }
  const elongs = new Map<number, Elong>()
  /** e(t) and λ_P(t) (memoized: grid points, bisection ends and event instants are read again). */
  const elong = (t: number): Elong => {
    const hit = elongs.get(t)
    if (hit !== undefined) return hit
    const p = call(t, body, 'chart')
    const s = call(t, 'Su', 'chart')
    const x: Elong = { e: signedDiff(p.lon, s.lon), lon: p.lon }
    elongs.set(t, x)
    return x
  }
  const grid = new Map<number, GridPoint>()
  /** §2.2: a grid point inside the ephemeris range (§1), with its predicates; under geocentric settings 2 calls. */
  const gridPoint = (k: number): GridPoint => {
    const hit = grid.get(k)
    if (hit !== undefined) return hit
    if (k < gridMin || k > gridMax) {
      throw new TransitError(
        'DATE_OUT_OF_RANGE',
        `The synodic cycle of ${body} at JD_UT ${req.jdUt} reaches beyond the ephemeris range JD_UT ${range.jdUtMin}..${range.jdUtMax}`,
      )
    }
    const p = call(k, body, 'chart')
    const s = call(k, 'Su', 'chart')
    const x: Elong = { e: signedDiff(p.lon, s.lon), lon: p.lon }
    elongs.set(k, x)
    // astro-core §7.1: the Moon is never retrograde, so its speed is not read; only Me and Ve need the Sun's (§2.1)
    const vP = body === 'Mo' ? null : (topocentric ? call(k, body, 'geocentric') : p).speedLon
    const vS = inner ? (topocentric ? call(k, 'Su', 'geocentric') : s).speedLon : null
    const g: GridPoint = { ...x, retro: vP !== null && vP < 0, rising: vP !== null && vS !== null && vP - vS > 0 }
    grid.set(k, g)
    return g
  }
  return {
    elong,
    gridPoint,
    /** §2.1 `retro`: vgeo(t, P) < 0. */
    retroAt: (t: number): boolean => call(t, body, 'geocentric').speedLon < 0,
    /** §2.1 `rising`: r(t) = vgeo(t, P) − vgeo(t, Su) > 0. */
    risingAt: (t: number): boolean => call(t, body, 'geocentric').speedLon - call(t, 'Su', 'geocentric').speedLon > 0,
  }
}

/**
 * SU1 (IPC `synodicCycle`, IR-SU §1–§2): the synodic cycle of `req.body` containing `req.jdUt`. Reads only the
 * settings, the body, the instant and (under topocentric settings) `req.input.place`, so a known and an unknown birth
 * time get the same reply (§4).
 */
export function synodicCycle(req: SynodicCycleRequest, opts: { signal?: CancelSignal } = {}): SynodicCycle {
  assertCalcSettings(req.settings)
  const body = synodicBody(req.body)
  const jdUt: JdUt = req.jdUt
  if (!Number.isFinite(jdUt)) throw new TransitError('INVALID_INPUT', 'The synodic cycle needs a finite instant')
  if (opts.signal?.aborted === true) throw cancelled()
  const settings = req.settings
  const inner = isInner(body)
  const sky = makeSky(body, req, opts.signal)
  const { elong, gridPoint } = sky

  // §2.2: the events of one grid interval, each kind independently of the others
  const intervals = new Map<number, IntervalEvents>()
  const analyse = (k: number): IntervalEvents => {
    const hit = intervals.get(k)
    if (hit !== undefined) return hit
    const a = gridPoint(k)
    const b = gridPoint(k + 1)
    let conjunction: Found | null = null
    if ((a.e >= 0) !== (b.e >= 0)) {
      let kind: Kind
      if (Math.abs(a.e) < 90) kind = inner ? (b.e >= 0 ? 'conjSup' : 'conjInf') : 'conj'
      else if (inner) throw internal(`${body} passes opposition between JD_UT ${k} and ${k + 1}`)
      else kind = 'opposition'
      conjunction = { t: bisect(k, k + 1, a.e >= 0, (t) => elong(t).e >= 0), kind, tie: TIE.conjunction, k }
    }
    const station: Found | null =
      a.retro !== b.retro
        ? { t: bisect(k, k + 1, a.retro, sky.retroAt), kind: b.retro ? 'stationRetro' : 'stationDirect', tie: TIE.station, k }
        : null
    const elongation: Found | null =
      a.rising !== b.rising
        ? { t: bisect(k, k + 1, a.rising, sky.risingAt), kind: a.rising ? 'maxElongEast' : 'maxElongWest', tie: TIE.elongation, k }
        : null
    const out = { conjunction, station, elongation }
    intervals.set(k, out)
    return out
  }

  // §2.3: the cycle [start, end) around jdUt; K and E are the grid intervals holding start and end
  const startKind: Kind = inner ? 'conjSup' : 'conj'
  const findConjunction = (accept: (t: number) => boolean, step: 1 | -1): Found => {
    for (let k = Math.floor(jdUt); ; k += step) {
      const c = analyse(k).conjunction
      if (c !== null && c.kind === startKind && accept(c.t)) return c
    }
  }
  const first = findConjunction((t) => t <= jdUt, -1)
  const next = findConjunction((t) => t > jdUt, 1)
  const start = first.t
  const end = next.t
  const K = first.k
  const E = next.k

  const found: Found[] = []
  for (let k = K; k <= E; k += 1) {
    const iv = analyse(k)
    for (const f of [iv.conjunction, iv.elongation, iv.station]) if (f !== null && f.t >= start && f.t < end) found.push(f)
  }

  // §2.4 item 2: pieces between start, end, the grid points and the §2.2 events inside the cycle; a piece's motion is
  // that of its grid interval on its side of the interval's station
  const cuts = [start, end, ...found.map((f) => f.t)]
  for (let k = K + 1; k <= E; k += 1) if (k > start && k < end) cuts.push(k)
  cuts.sort((x, y) => x - y)
  const pieces: [number, number][] = []
  for (let i = 1; i < cuts.length; i += 1) {
    const a = cuts[i - 1] as number
    const b = cuts[i] as number
    if (a < b) pieces.push([a, b])
  }
  const retro = pieces.map(([a, b]): boolean => {
    const k = Math.floor(a)
    const s = analyse(k).station
    return s === null || b <= s.t ? gridPoint(k).retro : gridPoint(k + 1).retro
  })

  // §2.4 items 1–7: asta and udaya under the longitude measure only
  const combust: Found[] = []
  let combustAtStart = false
  if (settings.core.combustion.measure === 'longitude') {
    const orbs = combustionOrbs(body, settings)
    const orbOf = (retro: boolean): number => (retro ? orbs.retrograde : orbs.direct)
    const C = (t: number, o: number): boolean => Math.abs(elong(t).e) < o
    pieces.forEach(([a, b], i) => {
      const o = orbOf(retro[i] === true)
      const ca = C(a, o)
      const cb = C(b, o)
      if (i === 0) combustAtStart = ca
      if (ca === cb) return
      const t = bisect(a, b, ca, (x) => C(x, o))
      if (t < end) combust.push({ t, kind: cb ? 'asta' : 'udaya', tie: TIE.flip, k: Math.floor(a) })
    })
    for (const s of found) {
      if (s.tie !== TIE.station) continue
      const o1 = orbOf(gridPoint(s.k).retro)
      const o2 = orbOf(gridPoint(s.k + 1).retro)
      if (C(s.t, o1) !== C(s.t, o2)) combust.push({ t: s.t, kind: C(s.t, o2) ? 'asta' : 'udaya', tie: TIE.orbSwitch, k: s.k })
    }
  }

  // §2.5: the event list, its order and ids
  const all = [...found, ...combust].sort((x, y) => x.t - y.t || x.tie - y.tie)
  const counts = new Map<Kind, number>()
  const events: SynodicEvent[] = all.map((f) => {
    const n = counts.get(f.kind) ?? 0
    counts.set(f.kind, n + 1)
    const x = elong(f.t)
    return { id: `${body}.${K}.${f.kind}.${n}`, jdUt: f.t, e: x.e, lon: x.lon, kind: f.kind }
  })

  // §2.6: the legs
  const leg = (name: SynodicLeg['leg'], t0: number, t1: number, sense: SynodicLeg['sense']): SynodicLeg => {
    const e0 = elong(t0).e
    const e1 = elong(t1).e
    const n = events.filter((x) => x.kind === 'opposition' && x.jdUt >= t0 && x.jdUt < t1).length
    return { leg: name, t0, t1, e0, e1, sweep: e1 - e0 + 360 * n * (sense === 'east' ? 1 : -1), sense }
  }
  let legs: SynodicLeg[]
  let legAt: SynodicCycle['legAt']
  let bounds: number[] = []
  if (inner) {
    const east = events.filter((x) => x.kind === 'maxElongEast')
    const west = events.filter((x) => x.kind === 'maxElongWest')
    const gE = east[0]?.jdUt
    const gW = west[0]?.jdUt
    if (east.length !== 1 || west.length !== 1 || gE === undefined || gW === undefined || !(start < gE && gE < gW && gW < end)) {
      throw internal(`the ${body} cycle from JD_UT ${start} has ${east.length} eastern and ${west.length} western greatest elongations out of order`)
    }
    legs = [leg('far', start, gE, 'east'), leg('near', gE, gW, 'west'), leg('far', gW, end, 'east')]
    legAt = jdUt < gE || jdUt >= gW ? 'far' : 'near'
    bounds = [gE, gW]
  } else {
    legs = [leg(null, start, end, body === 'Mo' ? 'east' : 'west')]
    legAt = null
  }

  // §2.7: asta arcs from C(start) and the asta / udaya events, vakra arcs from the first piece's motion and the stations
  const spans: Span[] = []
  const follow = (kind: Span['kind'], openKind: Kind, closeKind: Kind, atStart: boolean): void => {
    // §2.7 pairing: an arc opens at an opening event and closes at the next closing event (the two alternate by
    // construction); an arc open at `start` began before the cycle (clipStart), one still open at `end` continues past
    // it (clipEnd)
    let open: { t0: number; clipStart: boolean } | null = atStart ? { t0: start, clipStart: true } : null
    for (const x of events) {
      if (x.kind === openKind && open === null) open = { t0: x.jdUt, clipStart: false }
      else if (x.kind === closeKind && open !== null) {
        spans.push({ kind, t0: open.t0, t1: x.jdUt, clipStart: open.clipStart, clipEnd: false })
        open = null
      }
    }
    if (open !== null) spans.push({ kind, t0: open.t0, t1: end, clipStart: open.clipStart, clipEnd: true })
  }
  if (settings.core.combustion.measure === 'longitude') follow('asta', 'asta', 'udaya', combustAtStart)
  follow('vakra', 'stationRetro', 'stationDirect', retro[0] === true)
  // §2.7: cut at the leg ends (Me, Ve) so that every arc lies in one leg; a cut is not a clip
  const cut = bounds.reduce(
    (list, g) => list.flatMap((s) => (s.t0 < g && g < s.t1 ? [{ ...s, t1: g, clipEnd: false }, { ...s, t0: g, clipStart: false }] : [s])),
    spans,
  )
  const arcs: SynodicArc[] = cut
    .filter((s) => s.t0 < s.t1)
    .sort((x, y) => x.t0 - y.t0 || (x.kind === y.kind ? 0 : x.kind === 'asta' ? -1 : 1))
    .map((s) => ({ kind: s.kind, t0: s.t0, t1: s.t1, e0: elong(s.t0).e, e1: elong(s.t1).e, clipStart: s.clipStart, clipEnd: s.clipEnd }))

  return { body, start, end, legs, events, arcs, legAt, source: SYNODIC_SOURCE }
}
