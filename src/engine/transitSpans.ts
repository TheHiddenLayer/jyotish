/**
 * GO1 sign spans, GO2 gocara aspect spans, GO3 double-transit spans and GO5 transit contacts (docs/spec/redesign/IR-GO.md
 * §1–§5; INSTRUMENTS-PORT §5.3, §5.4). Owner IR-GO.
 *
 * Every boundary comes from the transit ledger's own scan (`scanTransits`, transits §3.2–§3.5, IR-GO §1, §11 D1), so a
 * span end is, bit for bit, the ledger's crossing at that boundary and a `vakra` end its station. GO1 and GO2 read only
 * the place and the settings, never the birth instant (§11 D2). GO3 and GO5 read the natal chart, computed as
 * `transitLedger` computes it. The relation and the span algebra of GO2 and GO3 are the shared pure module
 * src/shared/astro/doubleTransit.ts (D24).
 */
import type {
  CalcSettings,
  ChartResult,
  DoubleTransitSpans,
  DoubleTransitSpansRequest,
  GocaraAspectSpans,
  GocaraAspectSpansRequest,
  GrahaArc,
  JdUt,
  Place,
  PlanetId,
  SeriesBasis,
  SignSpan,
  Span,
  TransitContact,
  TransitContacts,
  TransitContactsRequest,
  TransitSignSpans,
  TransitSignSpansRequest,
} from '@shared/types'
import { PLANET_IDS } from '@shared/types'
import { SIGN_LORD } from '@shared/constants'
import { doubleTransitSpansOf, doubleTransitTargets, gocaraRelation } from '@shared/astro/doubleTransit'
import { computeChart } from './chart'
import { ephemerisRange, siderealPosition } from './ephemeris'
import { norm, placeGeo, wrap180 } from './math'
import { checkWindow, ONE_MS_DAYS, scanTransits, TransitError, type CancelSignal, type TransitScan } from './transits'

/** IR-GO §3.2 step 4: the rule line of every GO2 reply (exact; compared exactly in the dump). */
const GOCARA_ASPECT_SOURCE =
  'BPHS 26.2–5 (graha dṛṣṭi, whole sign: Jupiter the 5th, 7th and 9th; Saturn the 3rd, 7th and 10th); aspect in transit as K. N. Rao teaches it [modern]; IR-GO §3'

/** IR-GO §4.3: the rule line of every GO3 reply, the same for both variants (exact; compared exactly in the dump). */
const DOUBLE_TRANSIT_SOURCE =
  "K. N. Rao's double transit (Ups and Downs in Career, Vani Publications, 1993; the rule as two of his readers state it, the book not read) [unverified]; X or its lord's sign [modern · unverified]; aspects BPHS 26.2–5; IR-GO §4"

/**
 * IR-GO §5.1 step 4 (D12): the station in the birth day, or within `TOUCH_BAND_DAYS` of it, at which a graha touches an
 * edge of its day range; `retrograde` at the upper edge (the day's greatest longitude), not at the lower one.
 */
export interface ContactTouch {
  jdUt: JdUt
  retrograde: boolean
}

/**
 * A natal point of GO5 (IR-GO §5.1): its label, the longitude whose crossings are its contacts and, for a graha's own
 * point, its time of birth (§5.2 step 5, D11). A point without `birth` is a plain longitude.
 */
export interface ContactPoint {
  point: PlanetId | 'As'
  lon: number
  /**
   * The time of birth, a closed interval [start, end] in JD UT (not a half-open `Span`): the chart instant under a known
   * time (start = end), the birth day [U0, U1] under an unknown one, with the station at which the graha touches this
   * edge when it does (D12), within `TOUCH_BAND_DAYS` of [start, end].
   */
  birth?: { start: JdUt; end: JdUt; touch?: ContactTouch }
}

/**
 * IR-GO §5.2 step 1: GO5's lookback in days. Passes are counted from this long before the window, so every run of
 * alternating contacts with a point must fit in it for every run in the window to be seen whole: a run lies within its
 * loop's shadow, and the longest shadow is Saturn's, 336.5 d (§5.3 item 4).
 */
export const CONTACT_LOOKBACK_DAYS = 400

/** IR-GO §5.1: the natal points in their order, the Lagna first, then the grahas in canonical order. */
const POINT_ORDER: readonly (PlanetId | 'As')[] = ['As', ...PLANET_IDS]

/** IR-GO §5.2 step 5 (D11): 1 s in days, the margin of a graha's own passage at birth on each side of its time of birth. */
const BIRTH_MARGIN_DAYS = 1 / 86_400

/**
 * IR-GO §5.1 step 4 (D12, fix round 5): 5 min in days. A station this close outside the birth day touches an edge too.
 * Closer than that to a station, a planet's speed at the day's end can be under 5.6e-6 °/d (Saturn's least |v′| times
 * 5 min), and SE's noise can move the scan's crossing at that end by more than D11's 1 s.
 */
export const TOUCH_BAND_DAYS = 5 / 1440

/**
 * IR-GO §5.2 step 5 (D12, fix round 5): 10 min in days. The scan's crossings of a touched edge this close to the touch
 * are dropped: they hold SE's noise band about the station and, for a station up to 5 min outside the birth day, the
 * day's end and its mirror about the station.
 */
export const TOUCH_DROP_DAYS = 10 / 1440

/**
 * IR-GO §5.1 step 4 (D12, fix round 5): 1e-9°, the tolerance of the comparison of a station's longitude with the
 * longitudes at the day's ends, far over SE's noise near a station (s.d. 7.5e-12°).
 */
const TOUCH_TOLERANCE_DEG = 1e-9

const invalid = (message: string): TransitError => new TransitError('INVALID_INPUT', message)

/** IR-GO §4.2 step 2, §5.1 step 2 (transits §1.4): an aborted signal stops before the natal chart with CANCELLED. */
function checkCancel(signal: CancelSignal | undefined): void {
  if (signal !== undefined && signal.aborted) throw new TransitError('CANCELLED', 'The transit computation was cancelled')
}

/** IR-GO §4.3: the shared module's RangeError can only come from the engine's own inputs, so it is INTERNAL. */
function shared<T>(f: () => T): T {
  try {
    return f()
  } catch (e) {
    if (e instanceof RangeError) throw new TransitError('INTERNAL', e.message)
    throw e
  }
}

/** IR-GO §2.1: 1 … 9 distinct graha ids, returned in canonical order. */
function checkBodies(bodies: unknown, entry: string): PlanetId[] {
  if (!Array.isArray(bodies) || bodies.length === 0 || bodies.length > PLANET_IDS.length) {
    throw invalid(`${entry}: bodies must list 1 to 9 grahas`)
  }
  const seen = new Set<PlanetId>()
  for (const b of bodies as unknown[]) {
    if (!PLANET_IDS.includes(b as PlanetId)) throw invalid(`${entry}: unknown body ${String(b)}`)
    if (seen.has(b as PlanetId)) throw invalid(`${entry}: body ${String(b)} is listed twice`)
    seen.add(b as PlanetId)
  }
  return PLANET_IDS.filter((b) => seen.has(b))
}

function isObject(x: unknown): x is Record<string, unknown> {
  return typeof x === 'object' && x !== null
}

function isSign(x: unknown): x is number {
  return typeof x === 'number' && Number.isInteger(x) && x >= 0 && x <= 11
}

// ---------------------------------------------------------------------------------------------------
// GO1 transitSignSpans (IR-GO §2)
// ---------------------------------------------------------------------------------------------------

/** IR-GO §2.2 step 4: the basis of the reply. */
function basisOf(settings: CalcSettings): SeriesBasis {
  return { ayanamsa: settings.core.ayanamsa.mode, nodes: settings.core.nodes.type, topocentric: settings.core.positions.topocentric }
}

/** IR-GO §2.2 steps 2–3: one body's sign spans and `vakra` from its scan of [t0, t1]. */
function bodySpans(scan: TransitScan, t0: JdUt, t1: JdUt, settings: CalcSettings): TransitSignSpans['spans'][number] {
  const body = scan.body
  const signs: SignSpan[] = []
  let start = t0
  let sign = scan.initial.sign
  let enteredBy: SignSpan['enteredBy'] = 'open'
  for (const c of scan.crossings[0] ?? []) {
    if (!(t0 < c.jdUt && c.jdUt < t1)) continue
    if (c.from !== sign) throw new TransitError('INTERNAL', `transitSignSpans: ${body} leaves sign ${c.from} at ${c.jdUt} while in sign ${sign}`)
    signs.push({ start, end: c.jdUt, sign, enteredBy, leftBy: c.motion })
    start = c.jdUt
    sign = c.to
    enteredBy = c.motion
  }
  signs.push({ start, end: t1, sign, enteredBy, leftBy: 'open' })

  // §2.2 step 3: the ledger's retrograde state (§1): its initial state, toggled at each station it emits (none for the
  // nodes when they are always retrograde)
  const vakra: Span[] = []
  let openAt: JdUt | null = scan.initial.retrograde ? t0 : null
  const emits = !((body === 'Ra' || body === 'Ke') && settings.core.nodes.alwaysRetrograde)
  if (emits) {
    for (const s of scan.stations) {
      if (!(t0 < s.jdUt && s.jdUt < t1)) continue
      // each emitted station turns away from the current state: a retrograde one while direct, a direct one while vakra
      if (s.retrograde === (openAt !== null)) throw new TransitError('INTERNAL', `transitSignSpans: ${body} stations do not alternate at ${s.jdUt}`)
      if (openAt === null) openAt = s.jdUt
      else {
        vakra.push({ start: openAt, end: s.jdUt })
        openAt = null
      }
    }
  }
  if (openAt !== null) vakra.push({ start: openAt, end: t1 })
  return { body, signs, vakra }
}

/** IR-GO §2.2: GO1 of `bodies` (already checked) over [t0, t1) with `settings`, `place` the topocentric observer. */
function signSpans(settings: CalcSettings, place: Place, bodies: readonly PlanetId[], t0: JdUt, t1: JdUt, signal: CancelSignal | undefined): TransitSignSpans {
  const scans = scanTransits(settings, place, bodies, t0, t0, t1, { kind: 'sign' }, { signal })
  return { start: t0, end: t1, basis: basisOf(settings), spans: scans.map((s) => bodySpans(s, t0, t1, settings)) }
}

/** The sign spans of `body` in a GO1 reply that lists it (INTERNAL when it does not). */
export function signsOf(go1: TransitSignSpans, body: PlanetId): SignSpan[] {
  const entry = go1.spans.find((s) => s.body === body)
  if (entry === undefined) throw new TransitError('INTERNAL', `transitSignSpans: no spans for ${body}`)
  return entry.signs
}

/**
 * IPC `transitSignSpans` (GO1, IR-GO §2): each requested graha's signs over [startJdUt, endJdUt), one span from each
 * sign crossing to the next (a retrograde exit and its re-entry are separate spans), and its retrograde spans. Reads the
 * settings and, under topocentric positions, `input.place`; never the birth instant.
 */
export function transitSignSpans(req: TransitSignSpansRequest, opts: { signal?: CancelSignal } = {}): TransitSignSpans {
  const bodies = checkBodies(req.bodies, 'transitSignSpans')
  return signSpans(req.settings, req.input.place, bodies, req.startJdUt, req.endJdUt, opts.signal)
}

// ---------------------------------------------------------------------------------------------------
// GO2 gocaraAspectSpans (IR-GO §3)
// ---------------------------------------------------------------------------------------------------

/** IR-GO §3.2 steps 3–4: GO1's spans of `body` that occupy or aspect `targetSign`, unchanged and in order. */
export function gocaraAspectSpansOf(body: 'Ju' | 'Sa', targetSign: number, signs: readonly SignSpan[]): GocaraAspectSpans {
  const occupy: Span[] = []
  const aspect: GocaraAspectSpans['aspect'] = []
  for (const s of signs) {
    const n = shared(() => gocaraRelation(body, s.sign, targetSign))
    if (n === 1) occupy.push({ start: s.start, end: s.end })
    else if (n !== null) aspect.push({ start: s.start, end: s.end, nth: n })
  }
  return { body, targetSign, occupy, aspect, tag: 'modern', source: GOCARA_ASPECT_SOURCE }
}

/**
 * IPC `gocaraAspectSpans` (GO2, IR-GO §3): the spans in which transiting Jupiter or Saturn occupies `targetSign` or
 * aspects it with its whole-sign dṛṣṭi (Jupiter the 5th, 7th and 9th; Saturn the 3rd, 7th and 10th), tagged modern.
 */
export function gocaraAspectSpans(req: GocaraAspectSpansRequest, opts: { signal?: CancelSignal } = {}): GocaraAspectSpans {
  const body: unknown = req.body
  if (body !== 'Ju' && body !== 'Sa') throw invalid(`gocaraAspectSpans: body must be 'Ju' or 'Sa'`)
  if (!isSign(req.targetSign)) throw invalid('gocaraAspectSpans: targetSign must be a sign index 0..11')
  const go1 = signSpans(req.settings, req.input.place, [body], req.startJdUt, req.endJdUt, opts.signal)
  return gocaraAspectSpansOf(body, req.targetSign, signsOf(go1, body))
}

// ---------------------------------------------------------------------------------------------------
// GO3 doubleTransitSpans (IR-GO §4)
// ---------------------------------------------------------------------------------------------------

/**
 * IR-GO §4.2 steps 3–5: the target signs of bhāva `x` from the natal chart. Under an unknown birth time the request is
 * refused when a sign it reads changes during the birth date (step 3); otherwise those signs hold all day.
 */
export function doubleTransitTargetsOf(natal: ChartResult, x: number, reference: 'lagna' | 'moon', variant: 'x' | 'xOrLordSign'): number[] {
  const unknown = natal.input.timeKnown === false
  const indeterminate = natal.indeterminate ?? []
  if (unknown && reference === 'lagna') throw invalid('doubleTransitSpans: the birth time is unknown, so the Lagna is not known')
  if (unknown && reference === 'moon' && indeterminate.includes('bodies.Mo.sign')) {
    throw invalid('doubleTransitSpans: the birth time is unknown and the Moon changes sign during the birth date')
  }
  const refSign = reference === 'lagna' ? natal.lagna.sign : natal.bodies.Mo.sign
  const xSign = (refSign + x - 1) % 12
  const lord = SIGN_LORD[xSign] as PlanetId
  if (unknown && variant === 'xOrLordSign' && indeterminate.includes(`bodies.${lord}.sign`)) {
    throw invalid(`doubleTransitSpans: the birth time is unknown and ${lord}'s sign changes during the birth date`)
  }
  return shared(() => doubleTransitTargets(xSign, variant, natal.bodies[lord].sign))
}

/** IR-GO §4.3: the reply for `targets` from GO1's sign spans of Jupiter and Saturn over one window. */
export function doubleTransitReply(variant: 'x' | 'xOrLordSign', targets: readonly number[], ju: readonly SignSpan[], sa: readonly SignSpan[]): DoubleTransitSpans {
  const spans = shared(() => doubleTransitSpansOf(ju, sa, targets))
  return { spans, variant, unverified: true, source: DOUBLE_TRANSIT_SOURCE }
}

/**
 * IPC `doubleTransitSpans` (GO3, IR-GO §4): the spans in which transiting Jupiter and Saturn both occupy or aspect the
 * sign of bhāva `x` counted from the natal Lagna or Moon (variant `'x'`), or each that sign or its lord's natal sign
 * (`'xOrLordSign'`). Always `unverified`: the source book was not read.
 */
export function doubleTransitSpans(req: DoubleTransitSpansRequest, opts: { signal?: CancelSignal } = {}): DoubleTransitSpans {
  const { x, reference, variant } = req
  if (typeof x !== 'number' || !Number.isInteger(x) || x < 1 || x > 12) throw invalid('doubleTransitSpans: x must be a house number 1..12')
  if (reference !== 'lagna' && reference !== 'moon') throw invalid(`doubleTransitSpans: reference must be 'lagna' or 'moon'`)
  if (variant !== 'x' && variant !== 'xOrLordSign') throw invalid(`doubleTransitSpans: variant must be 'x' or 'xOrLordSign'`)
  checkWindow(req.startJdUt, req.endJdUt)
  checkCancel(opts.signal)
  const natal = computeChart(req.input, req.settings, { sensitivity: false })
  const targets = doubleTransitTargetsOf(natal, x, reference, variant)
  const go1 = signSpans(natal.settings, natal.input.place, ['Ju', 'Sa'], req.startJdUt, req.endJdUt, opts.signal)
  return doubleTransitReply(variant, targets, signsOf(go1, 'Ju'), signsOf(go1, 'Sa'))
}

// ---------------------------------------------------------------------------------------------------
// GO5 transitContacts (IR-GO §5)
// ---------------------------------------------------------------------------------------------------

/** IR-GO §5.1 step 1: 1 … 10 distinct points of `{'As'} ∪ CANON`, returned in their order (As, then CANON). */
function checkNatalPoints(points: unknown): (PlanetId | 'As')[] {
  if (!Array.isArray(points) || points.length === 0 || points.length > POINT_ORDER.length) {
    throw invalid('transitContacts: natalPoints must list 1 to 10 points')
  }
  const seen = new Set<PlanetId | 'As'>()
  for (const p of points as unknown[]) {
    if (!POINT_ORDER.includes(p as PlanetId | 'As')) throw invalid(`transitContacts: unknown natal point ${String(p)}`)
    if (seen.has(p as PlanetId | 'As')) throw invalid(`transitContacts: natal point ${String(p)} is listed twice`)
    seen.add(p as PlanetId | 'As')
  }
  return POINT_ORDER.filter((p) => seen.has(p))
}

/**
 * IR-GO §5.1 step 4 (D12, fix round 5): the station of a speed that is nonzero at `a` and at `b` with opposite signs, by
 * bisection to 1 ms (the midpoint of the last bracket); none when the signs at `a` and `b` agree or one is zero.
 */
function bandStation(speed: (t: JdUt) => number, a: JdUt, b: JdUt): JdUt[] {
  const va = Math.sign(speed(a))
  const vb = Math.sign(speed(b))
  if (va === 0 || vb === 0 || va === vb) return []
  while (b - a > ONE_MS_DAYS) {
    const m = (a + b) / 2
    if (Math.sign(speed(m)) === va) a = m
    else b = m
  }
  return [(a + b) / 2]
}

/**
 * IR-GO §5.1 step 4 (D12): the stations at which graha `p` touches the upper and the lower edge of its day range `arc`
 * over the birth day `day`, in UT-7.1(a)'s unwrapped coordinates. The stations are UT-7.1(a)'s and one within
 * `TOUCH_BAND_DAYS` before and after the day; an edge is touched at the station with the extreme longitude (the first
 * on a tie) when that longitude reaches both ends of the day, within `TOUCH_TOLERANCE_DEG`.
 */
function edgeTouches(natal: ChartResult, p: PlanetId, arc: GrahaArc, day: Span): { upper?: ContactTouch; lower?: ContactTouch } {
  const geo = placeGeo(natal.input.place)
  const at = (t: JdUt): ReturnType<typeof siderealPosition> => siderealPosition(t, p, natal.settings, geo)
  const speed = (t: JdUt): number => at(t).speedLon
  const u = (lon: number): number => arc.startLon + wrap180(lon - arc.startLon)
  const u0 = arc.startLon
  const u1 = u(arc.endLon)
  const stations = [...bandStation(speed, day.start - TOUCH_BAND_DAYS, day.start), ...arc.stations, ...bandStation(speed, day.end, day.end + TOUCH_BAND_DAYS)]
  let upper: { s: JdUt; x: number } | undefined
  let lower: { s: JdUt; x: number } | undefined
  for (const s of stations) {
    const x = u(at(s).lon)
    if (upper === undefined || x > upper.x) upper = { s, x }
    if (lower === undefined || x < lower.x) lower = { s, x }
  }
  return {
    ...(upper !== undefined && upper.x >= Math.max(u0, u1) - TOUCH_TOLERANCE_DEG ? { upper: { jdUt: upper.s, retrograde: true } } : {}),
    ...(lower !== undefined && lower.x <= Math.min(u0, u1) + TOUCH_TOLERANCE_DEG ? { lower: { jdUt: lower.s, retrograde: false } } : {}),
  }
}

/**
 * IR-GO §5.1 steps 3–4: the longitudes of the natal points (checked, in their order). With a known birth time, the
 * chart's Lagna and graha longitudes, each graha's born at the chart instant. With an unknown one the Lagna is refused,
 * and each graha gives the two edges of its day range (UT-8), in ascending longitude, one when they are equal, each
 * born over the birth day, an edge touched at a station in or next to the day with that station (D12).
 */
export function natalContactPoints(natal: ChartResult, points: readonly (PlanetId | 'As')[]): ContactPoint[] {
  const unknown = natal.input.timeKnown === false
  const out: ContactPoint[] = []
  for (const p of points) {
    if (p === 'As') {
      if (unknown) throw invalid('transitContacts: the birth time is unknown, so the Lagna is not a natal point')
      out.push({ point: 'As', lon: natal.lagna.lon })
    } else if (!unknown) out.push({ point: p, lon: natal.bodies[p].lon, birth: { start: natal.time.jdUt, end: natal.time.jdUt } })
    else {
      const day = natal.unknownTime?.window
      const arc = natal.unknownTime?.arcs[p]
      if (day === undefined || arc === undefined) throw new TransitError('INTERNAL', `transitContacts: the unknown-time chart has no day range for ${p}`)
      const { upper, lower } = edgeTouches(natal, p, arc, day)
      const edge = (lon: number, touch: ContactTouch | undefined): ContactPoint => ({
        point: p,
        lon,
        birth: { start: day.start, end: day.end, ...(touch !== undefined ? { touch } : {}) },
      })
      const lo = edge(norm(arc.lo), lower)
      const hi = edge(norm(arc.hi), upper)
      if (lo.lon === hi.lon) out.push(edge(lo.lon, upper ?? lower))
      else out.push(...(lo.lon < hi.lon ? [lo, hi] : [hi, lo]))
    }
  }
  return out
}

/** IR-GO §5.2: a point's time of birth, when present, is a finite closed interval, its touch a station within `TOUCH_BAND_DAYS` of it. */
function checkBirth(birth: unknown, label: string): void {
  if (birth === undefined) return
  if (!isObject(birth) || !(Number.isFinite(birth['start']) && Number.isFinite(birth['end']) && (birth['start'] as number) <= (birth['end'] as number))) {
    throw invalid(`transitContactsAt: the time of birth of point ${label} is not a finite span`)
  }
  const touch = birth['touch']
  if (touch === undefined) return
  if (!isObject(touch) || typeof touch['retrograde'] !== 'boolean' || !Number.isFinite(touch['jdUt'])) {
    throw invalid(`transitContactsAt: the touch of point ${label} is not a station {jdUt, retrograde}`)
  }
  const t = touch['jdUt'] as number
  if (t < (birth['start'] as number) - TOUCH_BAND_DAYS || t > (birth['end'] as number) + TOUCH_BAND_DAYS) {
    throw invalid(`transitContactsAt: the touch of point ${label} lies more than 5 min outside its time of birth`)
  }
}

/** IR-GO §5.2 step 6: by instant, then the body in canonical order, then the point (As, then CANON), then its longitude. */
function compareContacts(a: TransitContact, b: TransitContact): number {
  return (
    a.jdUt - b.jdUt ||
    PLANET_IDS.indexOf(a.body) - PLANET_IDS.indexOf(b.body) ||
    POINT_ORDER.indexOf(a.point) - POINT_ORDER.indexOf(b.point) ||
    a.pointLon - b.pointLon
  )
}

/**
 * IR-GO §5.2: the contacts of `bodies` with the longitudes `points` over [startJdUt, endJdUt): each crossing of a point
 * itself, in either direction, with its pass, its position in the run of alternating contacts. Passes are counted from
 * 400 days before the window (clipped at the ephemeris start), so a run under way at the window start keeps its
 * numbering. A contact at the window start, such as a retrograde body leaving its own natal position when the window
 * starts at birth, and a graha's crossing of its own point at its time of birth are counted in their run but not
 * listed; at an edge it touches at a station in or next to its time of birth, the pair at the station is counted
 * instead of the scan's crossings there. `settings` and `place` are the scan's (the place is the topocentric observer).
 */
export function transitContactsAt(
  settings: CalcSettings,
  place: Place,
  bodies: readonly PlanetId[],
  points: readonly ContactPoint[],
  startJdUt: JdUt,
  endJdUt: JdUt,
  opts: { signal?: CancelSignal } = {},
): TransitContacts {
  const followed = checkBodies(bodies, 'transitContactsAt')
  if (!Array.isArray(points)) throw invalid('transitContactsAt: points must be a list')
  for (const p of points as unknown[]) {
    if (!isObject(p)) throw invalid(`transitContactsAt: point ${String(p)} is not an object`)
    if (!POINT_ORDER.includes(p['point'] as PlanetId | 'As')) throw invalid(`transitContactsAt: unknown point label ${String(p['point'])}`)
    const lon = p['lon']
    if (!(typeof lon === 'number' && lon >= 0 && lon < 360)) throw invalid(`transitContactsAt: point longitude ${String(lon)} is not in [0, 360)`)
    checkBirth(p['birth'], String(p['point']))
  }
  checkWindow(startJdUt, endJdUt)
  const lo = Math.max(ephemerisRange().jdUtMin, startJdUt - CONTACT_LOOKBACK_DAYS)
  const scans = scanTransits(settings, place, followed, lo, startJdUt, endJdUt, { kind: 'arc', b0: points.map((p) => p.lon) }, opts)
  const contacts: TransitContact[] = []
  for (const scan of scans) {
    const nextStation = scan.stations.find((h) => h.jdUt > startJdUt)?.jdUt ?? Number.POSITIVE_INFINITY
    points.forEach((p, i) => {
      // §5.2 steps 3–4: arc(P) changes 11 → 0 (direct) or 0 → 11 (retrograde) exactly where the body passes P
      const atPoint = (scan.crossings[i] ?? []).filter((c) => (c.from === 11 && c.to === 0) || (c.from === 0 && c.to === 11))
      // §5.2 step 5 (F2, F3, D9): a body on P at t0, bit for bit, is at its natal position there. Moving retrograde, it
      // departs: its first crossing at P after t0, retrograde and before its next located station. The departure is
      // the contact at t0, counted in the run but not emitted.
      const first = scan.initial.lon === p.lon ? atPoint.find((c) => c.jdUt > startJdUt) : undefined
      const departure = first !== undefined && first.motion === 'retrograde' && first.jdUt < nextStation ? first : undefined
      // §5.2 step 5 (D11): a graha's own point is where it stands at birth, so its crossings of that point within the
      // time of birth, widened by 1 s for the scan's reporting delay, are counted in the run but not emitted
      const birth = p.point === scan.body ? p.birth : undefined
      const atBirth = (t: JdUt): boolean => birth !== undefined && birth.start - BIRTH_MARGIN_DAYS <= t && t <= birth.end + BIRTH_MARGIN_DAYS
      let run: { jdUt: JdUt; motion: TransitContact['motion']; listed: boolean }[] = atPoint.map((c) => ({
        jdUt: c.jdUt,
        motion: c.motion,
        listed: startJdUt < c.jdUt && c.jdUt < endJdUt && c !== departure && !atBirth(c.jdUt),
      }))
      // §5.2 step 5 (D12): at an edge touched at a station in or next to the time of birth the scan reports a pair
      // of crossings or none, as the grid's phase and SE's noise decide; the run drops its crossings within the time
      // of birth and within 10 min of the station, and counts the pair at the station instead
      const touch = birth?.touch
      if (touch !== undefined) {
        run = run.filter((c) => !atBirth(c.jdUt) && Math.abs(c.jdUt - touch.jdUt) > TOUCH_DROP_DAYS)
        if (lo <= touch.jdUt && touch.jdUt <= endJdUt) {
          const pair: TransitContact['motion'][] = touch.retrograde ? ['direct', 'retrograde'] : ['retrograde', 'direct']
          const at = run.findIndex((c) => c.jdUt > touch.jdUt)
          run.splice(at < 0 ? run.length : at, 0, ...pair.map((motion) => ({ jdUt: touch.jdUt, motion, listed: false })))
        }
      }
      let previous: TransitContact['motion'] | null = null
      let pass = 0
      for (const c of run) {
        pass = previous !== null && c.motion !== previous ? pass + 1 : 1
        previous = c.motion
        if (c.listed) contacts.push({ body: scan.body, point: p.point, pointLon: p.lon, jdUt: c.jdUt, motion: c.motion, pass })
      }
    })
  }
  contacts.sort(compareContacts)
  return { contacts }
}

/** IR-GO §5.1–§5.2 against an already computed natal chart, with its settings snapshot and its place as the observer. */
export function transitContactsFrom(
  natal: ChartResult,
  bodies: readonly PlanetId[],
  natalPoints: readonly (PlanetId | 'As')[],
  startJdUt: JdUt,
  endJdUt: JdUt,
  opts: { signal?: CancelSignal } = {},
): TransitContacts {
  const points = natalContactPoints(natal, checkNatalPoints(natalPoints))
  return transitContactsAt(natal.settings, natal.input.place, bodies, points, startJdUt, endJdUt, opts)
}

/**
 * IPC `transitContacts` (GO5, IR-GO §5): each instant a transiting graha passes a natal point (the Lagna or a graha;
 * under an unknown birth time both edges of each graha's day range), with its direction and its pass number.
 */
export function transitContacts(req: TransitContactsRequest, opts: { signal?: CancelSignal } = {}): TransitContacts {
  const bodies = checkBodies(req.bodies, 'transitContacts')
  const natalPoints = checkNatalPoints(req.natalPoints)
  checkWindow(req.startJdUt, req.endJdUt)
  checkCancel(opts.signal)
  const natal = computeChart(req.input, req.settings, { sensitivity: false })
  return transitContactsFrom(natal, bodies, natalPoints, req.startJdUt, req.endJdUt, opts)
}
