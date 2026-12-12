/**
 * Ashtottari dasha, 108 years (spec dashas §4; BPHS 46.17-22, PVR §17.2).
 */
import type { CalcSettings, ChartWarning, DashaCalendarZone, DashaPeriod, DashaTree, JdUt, PlanetId, SignIndex } from '@shared/types'
import { SIGN_LORD } from '@shared/constants'
import { countSigns, norm } from '@engine/math'
import {
  type ChildSpec,
  type DashaEphemeris,
  DashaError,
  expandRecursive,
  indexOrThrow,
  layoutMahadashas,
  makeContext,
  nakshatraFraction,
  rotate,
  yearModelWarnings,
} from './common'
import { nakshatraTimeFraction, timeFractionInArc } from './balance'
import { type SeedSpan, seedSensitivity } from './sensitivity'
import { NAKSHATRA_SPAN_DEG } from './vimshottari'

/** spec dashas §4.1 (BPHS 46.17-20): ASH_ORDER = [SU, MO, MA, ME, SA, JU, RA, VE]. */
export const ASH_ORDER: readonly PlanetId[] = ['Su', 'Mo', 'Ma', 'Me', 'Sa', 'Ju', 'Ra', 'Ve']
/** spec dashas §4.1: SU 6, MO 15, MA 8, ME 17, SA 10, JU 19, RA 12, VE 21; Σ = 108. Ketu has no dasha. */
export const ASH_YEARS: Readonly<Partial<Record<PlanetId, number>>> = { Su: 6, Mo: 15, Ma: 8, Me: 17, Sa: 10, Ju: 19, Ra: 12, Ve: 21 }
export const ASH_TOTAL = 108

export function ashYears(p: PlanetId): number {
  const y = ASH_YEARS[p]
  if (y === undefined) throw new DashaError('INVALID_INPUT', `ashtottari: ${p} has no dasha (BPHS 46.17-20)`)
  return y
}

export interface AshGroup {
  /** lord */
  L: PlanetId
  /** 0-based position of the nakshatra within the lord's group */
  k: number
  /** group size (3 or 4) */
  c: number
}

/** spec dashas §4.2 complete group table (27-nakshatra scheme `arc27`), indexed by nakshatra 0..26. */
export const ASH_GROUP: readonly AshGroup[] = [
  { L: 'Ra', k: 2, c: 4 }, // 1 Ashwini
  { L: 'Ra', k: 3, c: 4 }, // 2 Bharani
  { L: 'Ve', k: 0, c: 3 }, // 3 Krittika
  { L: 'Ve', k: 1, c: 3 }, // 4 Rohini
  { L: 'Ve', k: 2, c: 3 }, // 5 Mrigashira
  { L: 'Su', k: 0, c: 4 }, // 6 Ardra
  { L: 'Su', k: 1, c: 4 }, // 7 Punarvasu
  { L: 'Su', k: 2, c: 4 }, // 8 Pushya
  { L: 'Su', k: 3, c: 4 }, // 9 Ashlesha
  { L: 'Mo', k: 0, c: 3 }, // 10 Magha
  { L: 'Mo', k: 1, c: 3 }, // 11 Purva Phalguni
  { L: 'Mo', k: 2, c: 3 }, // 12 Uttara Phalguni
  { L: 'Ma', k: 0, c: 4 }, // 13 Hasta
  { L: 'Ma', k: 1, c: 4 }, // 14 Chitra
  { L: 'Ma', k: 2, c: 4 }, // 15 Swati
  { L: 'Ma', k: 3, c: 4 }, // 16 Vishakha
  { L: 'Me', k: 0, c: 3 }, // 17 Anuradha
  { L: 'Me', k: 1, c: 3 }, // 18 Jyeshtha
  { L: 'Me', k: 2, c: 3 }, // 19 Mula
  { L: 'Sa', k: 0, c: 3 }, // 20 Purva Ashadha
  { L: 'Sa', k: 1, c: 3 }, // 21 Uttara Ashadha
  { L: 'Sa', k: 2, c: 3 }, // 22 Shravana
  { L: 'Ju', k: 0, c: 3 }, // 23 Dhanishtha
  { L: 'Ju', k: 1, c: 3 }, // 24 Shatabhisha
  { L: 'Ju', k: 2, c: 3 }, // 25 Purva Bhadrapada
  { L: 'Ra', k: 0, c: 4 }, // 26 Uttara Bhadrapada
  { L: 'Ra', k: 1, c: 4 }, // 27 Revati
]

/**
 * spec dashas §4.2 `bphs28Abhijit` Saturn-group part boundaries (BPHS 46.21-22 Abhijit clause):
 * P.Ashadha [253°20', 266°40'), U.Ashadha padas 1-3 [266°40', 276°40'), Abhijit [276°40', 280°53'20"),
 * Shravana remainder [280°53'20", 293°20'); each part = ¼ of Saturn's 10 years.
 */
export const ABHIJIT_BOUNDS: readonly number[] = [253 + 1 / 3, 266 + 2 / 3, 276 + 2 / 3, 280 + 8 / 9, 293 + 1 / 3]

/** Part index j with b[j] ≤ λ < b[j+1], clamped to 0..3 (λ is already known to be in the Saturn group by index). */
export function abhijitPart(lon: number): number {
  const x = norm(lon)
  for (let j = 3; j >= 0; j--) {
    if (x >= (ABHIJIT_BOUNDS[j] as number)) return j
  }
  return 0 // [IMPL] float guard: nakshatra index said Saturn group but λ is an ulp below b[0]
}

export interface AshtottariStart {
  lord: PlanetId
  /** Elapsed fraction of the lord's whole arc (or 4 parts) at birth. */
  elapsed: number
  /** The balance span the elapsed fraction runs over (dashas §1.8). */
  span: SeedSpan
}

/**
 * spec dashas §4.2: first lord and elapsed fraction.
 * arc27 (DEFAULT, PVR §17.2.1): elapsed = (k + frac) / c over the lord's whole 3- or 4-nakshatra arc.
 * bphs28Abhijit: for the Saturn group only, elapsed = (j + (λ − b[j]) / (b[j+1] − b[j])) / 4.
 * balanceMethod = time: frac := bhayat/bhabhog of the janma nakshatra (or of the Saturn part), BPHS 46.21-22.
 */
export function ashtottariStart(
  moonLon: number,
  settings: CalcSettings,
  jdBirthUt: JdUt,
  eph: DashaEphemeris | undefined,
): AshtottariStart & { nak: number } {
  const { nak, frac } = nakshatraFraction(moonLon) // spec dashas §0.2
  const g = ASH_GROUP[nak]
  if (g === undefined) throw new DashaError('INTERNAL', 'ASH_GROUP index')
  const timeMethod = settings.dasha.dasha.balanceMethod === 'time'
  if (timeMethod && eph === undefined) throw new DashaError('INVALID_INPUT', 'dasha.balanceMethod = time needs the Moon ephemeris')
  if (g.L === 'Sa' && settings.dasha.ashtottari.nakshatraScheme === 'bphs28Abhijit') {
    const x = norm(moonLon)
    const j = abhijitPart(x)
    const a = ABHIJIT_BOUNDS[j] as number
    const b = ABHIJIT_BOUNDS[j + 1] as number
    let f: number
    let span: SeedSpan
    if (timeMethod && eph !== undefined) {
      const tf = timeFractionInArc(eph, jdBirthUt, a, b)
      f = tf.elapsed
      span = { basis: 'abhijitPart', method: 'time', seed: 'moon', spanDeg: null, spanDays: 4 * tf.bhabhog } // §1.8
    } else {
      f = (x - a) / (b - a)
      if (f < 0) f = 0 // [IMPL] float guards at the group edges (index-based group membership wins)
      if (f >= 1) f = 1 - Number.EPSILON
      span = { basis: 'abhijitPart', method: 'longitude', seed: 'moon', spanDeg: 4 * (b - a), spanDays: null } // §1.8
    }
    return { lord: 'Sa', elapsed: (j + f) / 4, nak, span }
  }
  if (timeMethod && eph !== undefined) {
    const tf = nakshatraTimeFraction(eph, jdBirthUt, nak)
    const span: SeedSpan = { basis: 'ashtottariGroup', method: 'time', seed: 'moon', spanDeg: null, spanDays: g.c * tf.bhabhog }
    return { lord: g.L, elapsed: (g.k + tf.elapsed) / g.c, nak, span }
  }
  const span: SeedSpan = { basis: 'ashtottariGroup', method: 'longitude', seed: 'moon', spanDeg: g.c * NAKSHATRA_SPAN_DEG, spanDays: null }
  return { lord: g.L, elapsed: (g.k + frac) / g.c, nak, span }
}

/**
 * spec dashas §4.3 antardasha order: `dashaLord` (DEFAULT, BPHS 51.2) first child = parent lord;
 * `nextLord` (PVR §17.2.2) first child = next lord, parent's own last. Durations ∝ years, total 108; the same rule
 * is applied recursively at deeper levels [IMPL by extension of BPHS 51.1].
 */
export function ashtottariChildrenFor(settings: CalcSettings): (parent: DashaPeriod) => { children: ChildSpec[]; total: number } {
  const shift = settings.dasha.ashtottari.antardashaStart === 'nextLord' ? 1 : 0
  return (parent) => {
    const k0 = indexOrThrow(ASH_ORDER, parent.key as PlanetId, 'ashtottari') + shift
    const children = rotate(ASH_ORDER, k0).map((r) => ({ key: r, weight: ashYears(r) }))
    return { children, total: ASH_TOTAL }
  }
}

// ---------------------------------------------------------------------------------------------------
// Applicability (spec dashas §4.4) — a flag only, never used to hide data
// ---------------------------------------------------------------------------------------------------

export interface AshtottariApplicabilityInput {
  lagnaSign: SignIndex
  /** D1 sign of every graha (only Ra and the lagna lord are read by rahuFromLagnaLord). */
  signs: Readonly<Record<PlanetId, SignIndex>>
  /** Panchanga paksha at birth (pakshaDayNight only). */
  paksha?: 'shukla' | 'krishna' | null
  /** Day/night birth (pakshaDayNight only); null when sunrise/sunset is undefined (polar). */
  dayNight?: 'day' | 'night' | null
}

/** spec dashas §4.4: kendra/trikona counts {1, 4, 7, 10, 5, 9} from the lagna lord to Rahu. */
const KENDRA_TRIKONA = new Set([1, 4, 7, 10, 5, 9])

export function ashtottariApplicability(
  inp: AshtottariApplicabilityInput,
  settings: CalcSettings,
  warnings: ChartWarning[],
): { applicable: boolean | null; rule: string } {
  const rule = settings.dasha.ashtottari.applicability
  switch (rule) {
    case 'always':
      return { applicable: true, rule } // spec dashas §4.4, PVR §17.2.3 view (1)
    case 'rahuFromLagnaLord': {
      // spec dashas §4.4, BPHS 46.17-20 / PVR §17.2.3 view (2): Rahu not in Lagna and in a kendra or trikona from
      // the lagna lord. LL = single Parashari lord (Sc → MA, Aq → SA); count is inclusive (conjunction = 1).
      const ll = SIGN_LORD[inp.lagnaSign]
      if (ll === undefined) throw new DashaError('INVALID_INPUT', `invalid lagna sign ${inp.lagnaSign}`)
      const ra = inp.signs.Ra
      const applicable = ra !== inp.lagnaSign && KENDRA_TRIKONA.has(countSigns(inp.signs[ll], ra))
      return { applicable, rule }
    }
    case 'pakshaDayNight': {
      // spec dashas §4.4, BPHS-S 46.23 / PVR §17.2.3 view (3): (day AND Krishna) OR (night AND Shukla).
      if (inp.dayNight === null || inp.dayNight === undefined || inp.paksha === null || inp.paksha === undefined) {
        warnings.push({
          code: 'UNVERIFIED_RULE',
          severity: 'warning',
          message: "Aṣṭottarī applicability (pakṣa and a day or night birth) is not determined: the birth's day or night, or its pakṣa, is not known.",
          source: 'dashas §4.4',
        })
        return { applicable: null, rule }
      }
      const applicable = (inp.dayNight === 'day' && inp.paksha === 'krishna') || (inp.dayNight === 'night' && inp.paksha === 'shukla')
      return { applicable, rule }
    }
  }
}

export interface AshtottariInput extends AshtottariApplicabilityInput {
  jdBirthUt: JdUt
  moonLon: number
  /** The chart's calendar zone; required when `dasha.yearLength = "calendarYear"` (dashas §1.2.2). */
  calendarZone?: DashaCalendarZone
}

/** spec dashas §4 algorithm. The engine always computes Ashtottari (§4.4). */
export function ashtottari(input: AshtottariInput, settings: CalcSettings, eph?: DashaEphemeris, eagerLevels = 2): DashaTree {
  const ctx = makeContext('ashtottari', input.jdBirthUt, settings, eph, input.calendarZone)
  const warnings: ChartWarning[] = []
  const st = ashtottariStart(input.moonLon, settings, input.jdBirthUt, eph)
  const years0 = ashYears(st.lord)
  const k0 = indexOrThrow(ASH_ORDER, st.lord, 'ashtottari')
  const yd = ctx.yearDays
  const startJd = input.jdBirthUt - st.elapsed * years0 * yd // spec dashas §4.2: start = jdBirthUt − elapsed × years × yd
  const startY = -(st.elapsed * years0)
  const maxAge = settings.dasha.dasha.maxAgeYears
  const periods = layoutMahadashas(
    ctx,
    startY,
    startJd,
    (i) => {
      const L = ASH_ORDER[(k0 + i) % 8] as PlanetId
      return { key: L, years: ashYears(L), cycle: 1 + Math.floor(i / 8) }
    },
    (endY) => endY >= maxAge, // spec dashas §1.5
  )
  expandRecursive(ctx, periods, Math.min(eagerLevels, ctx.maxLevels) - 1, ashtottariChildrenFor(settings))
  const app = ashtottariApplicability(input, settings, warnings)
  yearModelWarnings(ctx, warnings)
  if (settings.dasha.ashtottari.applicability === 'pakshaDayNight') {
    warnings.push({
      code: 'UNVERIFIED_RULE',
      severity: 'info',
      message: 'Aṣṭottarī pakṣa/day-night applicability: BPHS translations attach verse 46.23 to different daśās.',
      source: 'dashas §4.4, §8 item 9',
    })
  }
  return {
    system: 'ashtottari',
    yearDays: yd,
    yearLength: ctx.yearLength,
    ...(ctx.calendar === null ? {} : { calendarZone: { ...ctx.calendar.zone } }),
    levelsComputed: Math.min(eagerLevels, ctx.maxLevels),
    maxLevels: ctx.maxLevels,
    seedLon: norm(input.moonLon),
    seedNakshatra: st.nak,
    elapsedAtBirth: st.elapsed,
    balanceYears: (1 - st.elapsed) * years0,
    periods,
    applicable: app.applicable,
    applicabilityRule: app.rule,
    jdBirthUt: input.jdBirthUt,
    warnings,
    seedSensitivity: seedSensitivity(ctx, eph, periods, st.span, years0, eph?.moon(input.jdBirthUt).speed ?? null), // §1.8
  }
}
