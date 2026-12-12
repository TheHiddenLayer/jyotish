/**
 * Engine series (INSTRUMENTS §1.12, INSTRUMENTS-PORT §4.4; docs/spec/redesign/IK.md §3). The engine samples a body
 * uniformly with its value and derivative and declares the series' maximum error; the kit interpolates between two
 * samples by cubic Hermite, and only there: no extrapolation, no value from a speed alone. A series whose declared
 * error is over 0.01° (or is not a size: negative, NaN), whose instants, values or rates are not finite numbers, or
 * whose step is too long for the nearest-difference unwrap, is refused and the instrument fails closed (`Withheld`,
 * check `Series`).
 */
import { decimalText } from './format'
import { wrap180, wrap360 } from './frames'

/** The largest declared error the kit accepts (INSTRUMENTS §1.12). */
export const MAX_ERROR_DEG = 0.01

/**
 * Whether a declared maximum error is one the kit draws to: a size (a finite number, not negative) no larger than
 * MAX_ERROR_DEG. NaN, a negative figure and one over the limit all fail. The series' refusal and the `Series` check
 * (checks.ts) hold this one rule.
 */
export function maxErrorOk(maxErrorDeg: number): boolean {
  return Number.isFinite(maxErrorDeg) && maxErrorDeg >= 0 && maxErrorDeg <= MAX_ERROR_DEG
}

/**
 * Uniform samples: t0 (JD UT) and step (days), n samples of a value and its rate per day. IC's `LonPatch`
 * (`lon` / `speed`) and `ElongPatch` (`e` / `eRate`) map onto it field for field (`lonSamples`, `elongSamples`).
 */
export interface Samples {
  t0: number
  stepDays: number
  n: number
  value: readonly number[]
  rate: readonly number[]
}

export function lonSamples(p: { t0: number; stepDays: number; n: number; lon: readonly number[]; speed: readonly number[] }): Samples {
  return { t0: p.t0, stepDays: p.stepDays, n: p.n, value: p.lon, rate: p.speed }
}

export function elongSamples(p: { t0: number; stepDays: number; n: number; e: readonly number[]; eRate: readonly number[] }): Samples {
  return { t0: p.t0, stepDays: p.stepDays, n: p.n, value: p.e, rate: p.eRate }
}

/** Why a series was refused (the `Series` check's words, with its numbers). */
export type SeriesRefusal =
  | { kind: 'maxError'; maxErrorDeg: number }
  | { kind: 'unwrap'; t: number; turnDeg: number }
  | { kind: 'shape'; detail: string }

export type SeriesResult = { ok: true; series: Series } | { ok: false; refusal: SeriesRefusal }

/** A series the kit reads: the value at an instant inside it, null outside (never extrapolated) or at a non-finite instant. */
export interface Series {
  readonly kind: 'angle' | 'scalar'
  readonly start: number
  readonly end: number
  at(t: number): number | null
}

/** The refusal in words (the `Series` check's withheld text). */
export function refusalText(r: SeriesRefusal): string {
  if (r.kind === 'maxError') {
    // a check's figures (IK §7): at most 12 decimals, U+2212, never in exponent notation
    if (!Number.isFinite(r.maxErrorDeg)) return `the engine series declares a maximum error that is not a finite number (${String(r.maxErrorDeg)})`
    const e = decimalText(r.maxErrorDeg, 12)
    return r.maxErrorDeg > MAX_ERROR_DEG
      ? `the engine series declares a maximum error of ${e}°, over the ${MAX_ERROR_DEG}° the instrument draws to`
      : `the engine series declares a maximum error of ${e}°, which is not a size`
  }
  if (r.kind === 'unwrap') return `the engine series turns ${decimalText(r.turnDeg, 1)}° in one step, too far to interpolate`
  return `the engine series is malformed: ${r.detail}`
}

/** Cubic Hermite between (0, ya, va·h) and (1, yb, vb·h) at s in [0, 1]. */
export function hermite(s: number, h: number, ya: number, yb: number, va: number, vb: number): number {
  const s2 = s * s
  const s3 = s2 * s
  return (2 * s3 - 3 * s2 + 1) * ya + (s3 - 2 * s2 + s) * h * va + (-2 * s3 + 3 * s2) * yb + (s3 - s2) * h * vb
}

function check(patches: readonly Samples[], maxErrorDeg: number, angle: boolean): SeriesRefusal | null {
  // a declared error is a size: NaN, a negative figure and one over the limit are all refused (IK.md §3)
  if (!maxErrorOk(maxErrorDeg)) return { kind: 'maxError', maxErrorDeg }
  if (patches.length === 0) return { kind: 'shape', detail: 'no samples' }
  for (const p of patches) {
    if (!(p.n >= 2) || p.value.length !== p.n || p.rate.length !== p.n) return { kind: 'shape', detail: `a patch of ${p.n} samples has ${p.value.length} values and ${p.rate.length} rates` }
    if (!Number.isFinite(p.t0) || !Number.isFinite(p.stepDays) || !(p.stepDays > 0)) return { kind: 'shape', detail: `a patch starts at ${p.t0} with a step of ${p.stepDays} days` }
    const bad = p.value.findIndex((v, j) => !Number.isFinite(v) || !Number.isFinite(p.rate[j]!))
    if (bad >= 0) return { kind: 'shape', detail: `sample ${bad} of the patch at ${p.t0} is not a finite number (${p.value[bad]}, rate ${p.rate[bad]})` }
    if (!angle) continue
    // The unwrap by the nearest difference holds while no step turns half a circle (|rate|·step < 180°).
    for (let j = 0; j < p.n; j++) {
      const turn = Math.abs(p.rate[j]!) * p.stepDays
      if (!(turn < 180)) return { kind: 'unwrap', t: p.t0 + j * p.stepDays, turnDeg: turn }
    }
  }
  return null
}

function build(kind: 'angle' | 'scalar', patches: readonly Samples[]): Series {
  const sorted = [...patches].sort((a, b) => a.t0 - b.t0)
  const endOf = (p: Samples): number => p.t0 + (p.n - 1) * p.stepDays
  return {
    kind,
    start: sorted[0]!.t0,
    end: Math.max(...sorted.map(endOf)),
    at(t: number): number | null {
      if (!Number.isFinite(t)) return null
      for (const p of sorted) {
        const tEnd = endOf(p)
        if (t < p.t0 || t > tEnd) continue
        const j = Math.min(Math.floor((t - p.t0) / p.stepDays), p.n - 2)
        const ta = p.t0 + j * p.stepDays
        const s = (t - ta) / p.stepDays
        const ya = p.value[j]!
        const yb = kind === 'angle' ? ya + wrap180(p.value[j + 1]! - ya) : p.value[j + 1]!
        const y = hermite(s, p.stepDays, ya, yb, p.rate[j]!, p.rate[j + 1]!)
        return kind === 'angle' ? wrap360(y) : y
      }
      return null
    },
  }
}

/** An angle series (longitude, elongation): Hermite on the nearest-difference unwrap, the result in [0°, 360°). */
export function angleSeries(patches: readonly Samples[], maxErrorDeg: number): SeriesResult {
  const r = check(patches, maxErrorDeg, true)
  return r ? { ok: false, refusal: r } : { ok: true, series: build('angle', patches) }
}

/** A scalar series (a sum, a phase, a rate): Hermite without the wrap. */
export function scalarSeries(patches: readonly Samples[], maxErrorDeg: number): SeriesResult {
  const r = check(patches, maxErrorDeg, false)
  return r ? { ok: false, refusal: r } : { ok: true, series: build('scalar', patches) }
}

/** A closed range of degrees; for an angle, unwrapped (`lo` may be under −180 and `hi` over 180). */
export interface DegRange {
  lo: number
  hi: number
}

/** The instants in (0, 1) where the cubic Hermite piece has a turning point: the real roots of H′(s) (IK.md §3). */
function turningPoints(h: number, ya: number, yb: number, va: number, vb: number): number[] {
  const A = 6 * (ya - yb) + 3 * h * (va + vb)
  const B = 6 * (yb - ya) - 2 * h * (2 * va + vb)
  const C = h * va
  const roots: number[] = []
  if (A === 0) {
    if (B !== 0) roots.push(-C / B)
  } else {
    const disc = B * B - 4 * A * C
    if (disc >= 0) {
      // both roots without cancellation: q = −(B ± √disc)/2 with the sign of B, then q/A and C/q
      const q = B >= 0 ? -0.5 * (B + Math.sqrt(disc)) : -0.5 * (B - Math.sqrt(disc))
      roots.push(q / A)
      if (q !== 0) roots.push(C / q)
    }
  }
  return roots.filter((s) => s > 0 && s < 1)
}

/**
 * The range of an angle series over the closed window [start, end], widened by its declared error (IR-SKY §3.9;
 * IK.md §3): the interpolant at both ends, at every sample strictly inside and at every turning point of a cubic piece
 * strictly inside, unwrapped in time order from wrap180 of the value at `start`. Null when the series is refused, the
 * window is not a finite [start ≤ end], or some instant of it lies outside every patch (nothing is extrapolated).
 */
export function angleRange(patches: readonly Samples[], maxErrorDeg: number, start: number, end: number): DegRange | null {
  if (check(patches, maxErrorDeg, true) !== null) return null
  if (!Number.isFinite(start) || !Number.isFinite(end) || start > end) return null
  const sorted = [...patches].sort((a, b) => a.t0 - b.t0)
  // the window is inside the series: the patches, taken in t0 order, reach from start to end without a gap
  let reached = -Infinity
  for (const p of sorted) {
    if (p.t0 > Math.max(reached, start)) break
    reached = Math.max(reached, p.t0 + (p.n - 1) * p.stepDays)
  }
  if (!(reached >= end)) return null
  const series = build('angle', sorted)
  const times = [start]
  for (const p of sorted) {
    for (let j = 0; j < p.n; j++) {
      const t = p.t0 + j * p.stepDays
      if (t > start && t < end) times.push(t)
      if (j === p.n - 1) continue
      const ya = p.value[j]!
      for (const s of turningPoints(p.stepDays, ya, ya + wrap180(p.value[j + 1]! - ya), p.rate[j]!, p.rate[j + 1]!)) {
        const tx = t + s * p.stepDays
        if (tx > start && tx < end) times.push(tx)
      }
    }
  }
  times.push(end)
  times.sort((a, b) => a - b)
  // every instant of [start, end] is inside a patch (checked above), so the interpolant has a value at each
  const values = times.map((t) => series.at(t)!)
  let v = wrap180(values[0]!)
  let lo = v
  let hi = v
  for (const e of values.slice(1)) {
    v += wrap180(e - v)
    lo = Math.min(lo, v)
    hi = Math.max(hi, v)
  }
  return { lo: lo - maxErrorDeg, hi: hi + maxErrorDeg }
}

/**
 * The range of |wrap180(x)| as x runs over the arc [r.lo, r.hi] of unwrapped degrees (IR-SKY §3.9; IK.md §3): least
 * 0 when the arc holds a multiple of 360°, greatest 180 when it holds an odd multiple of 180°; otherwise the smaller
 * and the larger of the two ends' values.
 */
export function absRange(r: DegRange): DegRange {
  const a = Math.abs(wrap180(r.lo))
  const b = Math.abs(wrap180(r.hi))
  const holdsZero = Math.ceil(r.lo / 360) * 360 <= r.hi
  const holds180 = Math.ceil((r.lo - 180) / 360) * 360 + 180 <= r.hi
  return { lo: holdsZero ? 0 : Math.min(a, b), hi: holds180 ? 180 : Math.max(a, b) }
}

// ---------------------------------------------------------------------------------------------- windows and keys

/** A half-open window [start, end) in JD UT. */
export interface Window {
  start: number
  end: number
}

/** What the kit fetches for a visible window: the window and one more on each side, so a pan or scrub stays drawn. */
export function fetchWindow(visible: Window): Window {
  const w = visible.end - visible.start
  return { start: visible.start - w, end: visible.end + w }
}

/** Whether a fetched window still covers a visible one (else fetch again). */
export function covers(fetched: Window, visible: Window): boolean {
  return fetched.start <= visible.start && fetched.end >= visible.end
}

/** Canonical JSON (object keys sorted), so equal settings hash equally whatever their key order. */
export function canonicalJson(v: unknown): string {
  if (v === null || typeof v !== 'object') return JSON.stringify(v) ?? 'null'
  if (Array.isArray(v)) return `[${v.map(canonicalJson).join(',')}]`
  const o = v as Record<string, unknown>
  return `{${Object.keys(o)
    .sort()
    .filter((k) => o[k] !== undefined)
    .map((k) => `${JSON.stringify(k)}:${canonicalJson(o[k])}`)
    .join(',')}}`
}

/** FNV-1a (32-bit) of the settings' canonical JSON, as 8 hex digits: the cache's settings part. */
export function settingsHash(settings: unknown): string {
  const s = canonicalJson(settings)
  let h = 0x811c9dc5
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 0x01000193) >>> 0
  }
  return h.toString(16).padStart(8, '0')
}

/** The cache key of a body's series: tab, settings hash, body and the fetched window (INSTRUMENTS-PORT §4.4). */
export function seriesKey(tabId: string, hash: string, body: string, w: Window): string {
  return `series|${tabId}|${hash}|${body}|${w.start}|${w.end}`
}
