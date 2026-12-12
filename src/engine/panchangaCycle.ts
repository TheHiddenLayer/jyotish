/**
 * PA2 + PA4: the tithi, nakṣatra and yoga cycles around an instant, their sunrises with kṣaya and vṛddhi, and the
 * karaṇa table (docs/spec/redesign/IR-PA.md; INSTRUMENTS-PORT §5.3, §5.4). Owner IR-PA.
 *
 * - The angles are geocentric and sidereal on the calendar basis C = `calendarSettings(settings)` (IR-PA §0,
 *   panchanga §2.5): E = norm(λM − λS), λM and Y = norm(λM + λS). The three records depend only on the instant and C,
 *   never on the place or the sunrise settings (IR-PA §2.8 I7).
 * - The sunrises are the canonical R(n) of astro-core §6.4 for the place and `core.sunrise.*`; an element counts the
 *   sunrises whose udaya index is its own (IR-PA §2.5), and its kṣaya and vṛddhi need a classified record (§2.6).
 * - The roots are panchanga §9.1's (`angleCrossingAfter`, `angleCrossingBefore`; STEP 0.25 d, refined to 0.01 s).
 */
import type {
  CalcSettings,
  CycleElement,
  CycleRecord,
  CycleSunrise,
  GeoPosition,
  JdUt,
  KaranaName,
  PanchangaCycle,
  PanchangaCycleRequest,
  Place,
} from '@shared/types'
import { JD_UT_MAX, JD_UT_MIN } from '@shared/constants'
import { effectiveCalendarAyanamsa } from '@shared/settings'
import { canonicalSunrise, sunriseWindowOf, vedicDayIndex } from './ephemeris'
import { dateLineShift, norm, placeGeo } from './math'
import {
  angleCrossingAfter,
  angleCrossingBefore,
  calendarSettings,
  elementEnd,
  elementIndexFromAngle,
  elementStart,
  elongation,
  karanaName,
  sunMoonAt,
  yogaAngle,
  type PanchangaElement,
} from './panchanga'
import { isBhadra } from './panchangaPeriods'
import { effectiveOffsetFn, ianaZone, TimeError } from './time'
import { civilDateOfJdn, utcMsOfJdUt } from './time/civil'
import { TransitError, type CancelSignal } from './transits'

/** The three limbs that have a cycle record (IR-PA §2.1). */
export type CycleLimb = 'tithi' | 'nakshatra' | 'yoga'

export const CYCLE_LIMBS: readonly CycleLimb[] = ['tithi', 'nakshatra', 'yoga']

/** IR-PA §2.1: N_X and the boundary β(i) of each limb (β(N_X) = 360 ≡ 0). */
const LIMB: Readonly<Record<CycleLimb, { count: number; boundary: (i: number) => number }>> = {
  tithi: { count: 30, boundary: (i) => 12 * i },
  nakshatra: { count: 27, boundary: (i) => (40 * i) / 3 },
  yoga: { count: 27, boundary: (i) => (40 * i) / 3 },
}

/**
 * IR-PA §1: the days of ephemeris the entry needs on each side of the instant (29.9 d of tithi cycle, 2 d of sunrise
 * windows and 33.5 d of Sun-sign search, 65.4 d in all, rounded up).
 */
export const PANCHANGA_CYCLE_REACH_DAYS = 70

/** IR-PA §1: whether the entry accepts `jdUt` (70 days of ephemeris on each side). */
export function panchangaCycleInRange(jdUt: JdUt): boolean {
  return !(jdUt - PANCHANGA_CYCLE_REACH_DAYS < JD_UT_MIN || jdUt + PANCHANGA_CYCLE_REACH_DAYS > JD_UT_MAX)
}

/** The element types of `CycleSunrise.nearBoundary` (IR-PA §2.4). */
type NearElement = Exclude<PanchangaElement, 'pada'>

/**
 * IR-PA §2.4: the element types in their order, each with its span S (degrees) and, for the allowed shortcut, the
 * bound ρ on its angle's daily motion: 17°/d for E, λM and Y (λM moves at most 15.41°/d, Y under 16.5°/d), 1.1°/d
 * for λS.
 */
const NEAR_ELEMENTS: readonly { el: NearElement; span: number; rate: number }[] = [
  { el: 'tithi', span: 12, rate: 17 },
  { el: 'nakshatra', span: 40 / 3, rate: 17 },
  { el: 'yoga', span: 40 / 3, rate: 17 },
  { el: 'karana', span: 6, rate: 17 },
  { el: 'moonRashi', span: 30, rate: 17 },
  { el: 'sunRashi', span: 30, rate: 1.1 },
]

/** The three angles at one instant on C (IR-PA §2.4). */
interface Angles {
  sun: number
  moon: number
  elong: number
  yogaSum: number
}

function anglesAt(t: JdUt, C: CalcSettings): Angles {
  const { sun, moon } = sunMoonAt(t, C)
  return { sun, moon, elong: elongation(sun, moon), yogaSum: yogaAngle(sun, moon) }
}

/** The angle an element is read from (panchanga §2.2). */
function angleOf(el: NearElement, a: Angles): number {
  switch (el) {
    case 'tithi':
    case 'karana':
      return a.elong
    case 'nakshatra':
    case 'moonRashi':
      return a.moon
    case 'yoga':
      return a.yogaSum
    case 'sunRashi':
      return a.sun
  }
}

/** IR-PA §2.1 cycle(X, t): the elements of limb X from the last boundary β(0) at or before t to the next one. */
function cycleSpans(limb: CycleLimb, t: JdUt, C: CalcSettings): { start: JdUt; end: JdUt; elements: { index: number; start: JdUt; end: JdUt }[] } {
  const { count, boundary } = LIMB[limb]
  const b: JdUt[] = [angleCrossingBefore(limb, 0, t, C)]
  for (let i = 1; i <= count; i++) b.push(angleCrossingAfter(limb, boundary(i), b[i - 1] as JdUt, C))
  const at = (i: number): JdUt => {
    const v = b[i]
    if (v === undefined) throw new Error(`panchangaCycle: ${limb} boundary ${i} is missing`)
    return v
  }
  const elements = Array.from({ length: count }, (_, i) => ({ index: i, start: at(i), end: at(i + 1) }))
  return { start: at(0), end: at(count), elements }
}

/** Options of the entry: cancellation, and the dump's fixed clock for the date labels (IR-PA §8). */
export interface PanchangaCycleOptions {
  signal?: CancelSignal
  /** The date labels read this fixed UTC offset (minutes) instead of the place's clock (IR-PA §2.4, §8). */
  fixedOffsetMinutes?: number
}

/** The cycle with each record's classification (IR-PA §2.6) by limb: each equals that record's `classified`. */
export interface PanchangaCycleDetail {
  cycle: PanchangaCycle
  classified: Readonly<Record<CycleLimb, boolean>>
}

function cancelled(signal: CancelSignal | undefined): void {
  if (signal?.aborted === true) throw new TransitError('CANCELLED', 'The pañcāṅga cycle was cancelled')
}

function isoDateOfJdn(jdn: number): string {
  const d = civilDateOfJdn(jdn)
  return `${String(d.year).padStart(4, '0')}-${String(d.month).padStart(2, '0')}-${String(d.day).padStart(2, '0')}`
}

/** IR-PA §3: the 60 karaṇas under `fixedOrder`, their Viṣṭi (Bhadrā) entries and the four fixed ones (SS 2.67–2.69). */
function karanaTable(fixedOrder: CalcSettings['panchanga']['karana']['fixedOrder']): PanchangaCycle['karana'] {
  const k = Array.from({ length: 60 }, (_, i) => i)
  return {
    fixedOrder,
    names: k.map((i): KaranaName => karanaName(i, fixedOrder)),
    vishti: k.map(isBhadra), // 1 ≤ k ≤ 56 and (k − 1) mod 7 = 6: k = 7, 14, … 56 (panchanga §15.13)
    fixed: k.map((i) => i === 0 || i >= 57),
  }
}

/**
 * IR-PA §2: the cycle record of (place, settings, jdUt) with the classification of each record. Refuses an instant
 * within 70 days of either end of the ephemeris (INVALID_INPUT, §1); polls `opts.signal` before each cycle's root chain
 * and before each sunrise search (CANCELLED).
 */
export function panchangaCycleDetail(place: Place, settings: CalcSettings, jdUt: JdUt, opts: PanchangaCycleOptions = {}): PanchangaCycleDetail {
  if (!panchangaCycleInRange(jdUt)) {
    throw new TimeError('INVALID_INPUT', 'request.jdUt: the pañcāṅga cycle needs 70 days of ephemeris on each side of the instant')
  }
  const { signal } = opts
  const C = calendarSettings(settings)
  const geo: GeoPosition = placeGeo(place)
  const lon = place.lon

  // §2.1 the three records (place-independent).
  const spans = {} as Record<CycleLimb, ReturnType<typeof cycleSpans>>
  for (const limb of CYCLE_LIMBS) {
    cancelled(signal)
    spans[limb] = cycleSpans(limb, jdUt, C)
  }

  // §2.3 the candidate windows w(T0) − 1 … w(T1) + 1, each R(n) searched once.
  const T0 = Math.min(...CYCLE_LIMBS.map((l) => spans[l].start))
  const T1 = Math.max(...CYCLE_LIMBS.map((l) => spans[l].end))
  const sunriseMemo = new Map<number, JdUt | null>()
  const R = (n: number): JdUt | null => {
    const hit = sunriseMemo.get(n)
    if (hit !== undefined) return hit
    cancelled(signal)
    const r = canonicalSunrise(n, geo, settings)
    sunriseMemo.set(n, r)
    return r
  }
  const nLo = sunriseWindowOf(T0, lon) - 1
  const nHi = sunriseWindowOf(T1, lon) + 1
  for (let n = nLo; n <= nHi; n++) R(n)

  // §2.4 the angles and udaya indices at a candidate, read once.
  const angleMemo = new Map<number, Angles>()
  const anglesOf = (n: number, r: JdUt): Angles => {
    const hit = angleMemo.get(n)
    if (hit !== undefined) return hit
    const a = anglesAt(r, C)
    angleMemo.set(n, a)
    return a
  }
  const udayaOf = (limb: CycleLimb, a: Angles): number => elementIndexFromAngle(limb, angleOf(limb, a))

  // §2.6 classified(record): every Vedic day meeting [start, end) has a sunrise and a next sunrise.
  const classifiedRecord = (start: JdUt, end: JdUt): boolean => {
    const p = vedicDayIndex(start, geo, settings)
    if (p === null) return false
    for (let n = p + 1; ; n++) {
      const r = R(n)
      if (r === null) return false
      if (r >= end) return true
    }
  }

  // §2.5 each element's sunrises: the candidates of windows w(s_i) − 1 … w(e_i) + 1 whose udaya index is i.
  const counted = new Set<number>()
  const classified = {} as Record<CycleLimb, boolean>
  const records = {} as Record<CycleLimb, CycleRecord>
  for (const limb of CYCLE_LIMBS) {
    const sp = spans[limb]
    const isClassified = classifiedRecord(sp.start, sp.end)
    classified[limb] = isClassified
    const elements = sp.elements.map((e): CycleElement => {
      const sunrises: JdUt[] = []
      for (let n = sunriseWindowOf(e.start, lon) - 1; n <= sunriseWindowOf(e.end, lon) + 1; n++) {
        const r = R(n)
        if (r === null || udayaOf(limb, anglesOf(n, r)) !== e.index) continue
        sunrises.push(r)
        counted.add(n)
      }
      return {
        index: e.index,
        start: e.start,
        end: e.end,
        sunrises,
        kshaya: isClassified && sunrises.length === 0,
        vriddhi: isClassified && sunrises.length >= 2,
      }
    })
    records[limb] = { start: sp.start, end: sp.end, classified: isClassified, elements }
  }

  // §2.4 the date label's clock: the case's fixed offset (§8), or the place's clock in force at each sunrise.
  const thr = settings.panchanga.nearBoundarySeconds
  const shiftAt = ((): ((r: JdUt) => number) => {
    if (opts.fixedOffsetMinutes !== undefined) {
      const k = dateLineShift(opts.fixedOffsetMinutes, lon)
      return () => k
    }
    const F = effectiveOffsetFn(ianaZone(place.tz), lon, settings.core.time.lmtPolicy, place.lat)
    return (r) => dateLineShift(F(utcMsOfJdUt(r, settings.core.time.jdConversion)), lon)
  })()

  // §2.4 nearBoundary: X is listed iff an end of the element holding at R lies within thr of R. Skipped when R(n + 1)
  // is NONE (the day check needs sr0 and sr1), and, by the allowed shortcut, when the angle at R is too far from both
  // boundaries of its element to reach either within thr + 1 s.
  const nearBoundaryAt = (n: number, r: JdUt, a: Angles): string[] => {
    if (R(n + 1) === null) return []
    const out: string[] = []
    for (const { el, span, rate } of NEAR_ELEMENTS) {
      const angle = norm(angleOf(el, a))
      const i = elementIndexFromAngle(el, angle)
      const reach = (rate * (thr + 1)) / 86400
      if (Math.min(angle - i * span, (i + 1) * span - angle) >= reach) continue
      const s = elementStart(el, i, r, C)
      const e = elementEnd(el, i, r, C)
      if (Math.abs(s - r) * 86400 < thr || Math.abs(e - r) * 86400 < thr) out.push(`${el}:sunrise`)
    }
    return out
  }

  // §2.3 the list: every candidate in [T0, T1), and every candidate an element counts, ascending.
  const sunrises: CycleSunrise[] = []
  for (let n = nLo; n <= nHi; n++) {
    const r = R(n)
    if (r === null || !((r >= T0 && r < T1) || counted.has(n))) continue
    const a = anglesOf(n, r)
    sunrises.push({
      jdUt: r,
      date: isoDateOfJdn(n + shiftAt(r)),
      elong: a.elong,
      moonLon: a.moon,
      yogaSum: a.yogaSum,
      udaya: { tithi: udayaOf('tithi', a), nakshatra: udayaOf('nakshatra', a), yoga: udayaOf('yoga', a) },
      nearBoundary: thr > 0 ? nearBoundaryAt(n, r, a) : [],
    })
  }

  const cycle: PanchangaCycle = {
    jdUt,
    calendarAyanamsa: effectiveCalendarAyanamsa(settings),
    sunriseDefinition: settings.core.sunrise.definition,
    polarUndefined: !(classified.tithi && classified.nakshatra && classified.yoga),
    tithi: records.tithi,
    nakshatra: records.nakshatra,
    yoga: records.yoga,
    sunrises,
    newMoons: [records.tithi.start, records.tithi.end],
    karana: karanaTable(settings.panchanga.karana.fixedOrder),
  }
  return { cycle, classified }
}

/** IPC `jyotish:panchangaCycle` (IC §3 row 3): the cycle record of IR-PA §2 and the karaṇa table of §3. */
export function panchangaCycle(req: PanchangaCycleRequest, opts: { signal?: CancelSignal } = {}): PanchangaCycle {
  return panchangaCycleDetail(req.place, req.settings, req.jdUt, { signal: opts.signal }).cycle
}
