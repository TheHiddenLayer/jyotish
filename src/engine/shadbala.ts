/**
 * Shadbala, Ishta/Kashta phala and Bhava bala — docs/spec/strength.md Part B (BPHS ch. 26–28).
 *
 * Two layers:
 * - a pure formula layer (`computeStrengthFromInput` and the per-component functions) that takes a `StrengthInput`
 *   record (sidereal/tropical longitudes, latitudes, Asc, MC, Sun hour angle, sunrise/sunset, JD) and never touches
 *   the ephemeris — this is what the spec's §B12 input tables exercise;
 * - an ephemeris adapter (`strengthInputFromEphemeris`, `computeStrength`) that builds the input from Swiss Ephemeris.
 *
 * Units: virupas (1 rupa = 60 virupas). IEEE doubles, no intermediate rounding (strength §0).
 * Every DISPUTED / alternative rule is selected by its `settings.strength.*` key (strength §B11).
 */
import type {
  BhavaBalaRow,
  CalcSettings,
  ChartWarning,
  GeoPosition,
  PlanetId,
  SevenPlanetId,
  ShadbalaPlanet,
  StarPlanetId,
  StrengthResult,
  StrengthSettings,
  VargaKey,
} from '@shared/types'
import { SEVEN_PLANET_IDS, STAR_PLANET_IDS } from '@shared/types'
import { EXALTATION, MOOLATRIKONA, SIGN_LORD, VARA_LORDS } from '@shared/constants'
import { countSigns, mod, norm, partIndex, signedDiff, splitLongitude, varaOfSunrise, wrap180 } from './math'
import { compoundRelation, naturalRelation, temporalRelation } from './dignity'
import { vargaSign } from './vargas'
import { DEFAULT_CALC_SETTINGS } from './settings'
import {
  bhavaOf,
  bodyPositions,
  equalMadhyaBhavas,
  equatorialPosition,
  hinduDayAt,
  lagnaAndMc,
  sripatiBhavas,
  sweDeltaTSeconds,
  trueObliquity,
} from './ephemeris'

type SB = StrengthSettings['shadbala']
type Nature = 1 | -1

const DEG = Math.PI / 180

function at<T>(arr: readonly T[], i: number): T {
  const v = arr[i]
  if (v === undefined) throw new RangeError(`shadbala: index ${i} out of range`)
  return v
}

// ---------------------------------------------------------------------------------------------------
// §0 conventions
// ---------------------------------------------------------------------------------------------------

/** spec strength §0 fold(x): norm360, then 360 − x if > 180 (BPHS 27 vv. 1–2, 7, 10–11). Range [0, 180]. */
export function fold(x: number): number {
  const y = norm(x)
  return y > 180 ? 360 - y : y
}

/** Normalise to (−180, 180] (strength §B3.1 norm180). */
export function norm180(x: number): number {
  const y = norm(x)
  return y > 180 ? y - 360 : y
}

// ---------------------------------------------------------------------------------------------------
// §B0.3 Benefic / malefic nature
// ---------------------------------------------------------------------------------------------------

/** spec strength §B0.3: waxing iff 0 ≤ norm360(λMo − λSu) < 180 (exactly 180 = waning). */
export function isMoonWaxing(lonSu: number, lonMo: number): boolean {
  return norm(lonMo - lonSu) < 180
}

/**
 * spec strength §B0.3 nature of each of the seven grahas: Ju, Ve benefic; Su, Ma, Sa malefic; Moon by paksha;
 * Mercury by `common.mercuryRule` (DEFAULT majority of co-tenants in Mercury's D1 sign, PVR via PYJ; tie →
 * `mercuryTieRule`; `anyMalefic` = Santhanam's literal "conjunct a malefic").
 */
export function planetNatures(lons: Record<PlanetId, number>, common: StrengthSettings['common']): Record<SevenPlanetId, Nature> {
  const moon: Nature = isMoonWaxing(lons.Su, lons.Mo) ? 1 : -1
  const fixed: Record<Exclude<SevenPlanetId, 'Me'>, Nature> = { Su: -1, Mo: moon, Ma: -1, Ju: 1, Ve: 1, Sa: -1 }
  const meSign = splitLongitude(lons.Me).sign
  const candidates: { id: PlanetId; nature: Nature }[] = (['Su', 'Mo', 'Ma', 'Ju', 'Ve', 'Sa'] as const).map((id) => ({ id, nature: fixed[id] }))
  if (common.nodesCountForMercury) candidates.push({ id: 'Ra', nature: -1 }, { id: 'Ke', nature: -1 })
  const co = candidates.filter((c) => splitLongitude(lons[c.id]).sign === meSign)
  const benefics = co.filter((c) => c.nature === 1).length
  const malefics = co.length - benefics
  let me: Nature
  if (common.mercuryRule === 'anyMalefic') {
    me = malefics > 0 ? -1 : 1 // Santhanam's note to BPHS 27.10–11: malefic "when conjunct a malefic"
  } else if (malefics > benefics) {
    me = -1
  } else if (benefics > malefics || co.length === 0) {
    me = 1
  } else {
    // tie with both counts > 0
    if (common.mercuryTieRule === 'benefic') me = 1
    else if (common.mercuryTieRule === 'malefic') me = -1
    else {
      // 'nearest' (V.P. Jain as cited in PYJ; UNVERIFIED primary): nature of the co-tenant nearest in longitude
      let best = Infinity
      let natures = new Set<Nature>()
      for (const c of co) {
        const d = Math.abs(signedDiff(lons[c.id], lons.Me))
        if (d < best) {
          best = d
          natures = new Set([c.nature])
        } else if (d === best) natures.add(c.nature)
      }
      if (natures.size !== 1) throw new Error('Mercury nature: nearest co-tenants are equidistant with opposite natures (strength §B0.3)')
      me = [...natures][0] ?? 1
    }
  }
  return { ...fixed, Me: me }
}

// ---------------------------------------------------------------------------------------------------
// §B0.4 Drishti (aspect value) in virupas
// ---------------------------------------------------------------------------------------------------

/** spec strength §B0.4 base value D(a), bands lower-inclusive / upper-exclusive (BPHS 26.6–8). */
export function baseDrishti(a0: number): number {
  const a = norm(a0)
  if (a < 30) return 0
  if (a < 60) return (a - 30) / 2
  if (a < 90) return a - 60 + 15
  if (a < 120) return (120 - a) / 2 + 30
  if (a < 150) return 150 - a // BPHS-S1 vv. 6–8 "deduct it from 5 signs"
  if (a < 180) return 2 * (a - 150)
  if (a < 300) return (300 - a) / 2
  return 0
}

/**
 * spec strength §B0.4 aspect value of `aspecting` on a point at a = norm360(λ_aspected − λ_aspecting).
 * - `bphsAdditive` (DEFAULT, DISPUTED): Santhanam's notes to ch. 26 — Ma +15 in [90,120)∪[210,240); Ju +30 in
 *   [120,150)∪[240,270); Sa +45 in [60,90)∪[270,300).
 * - `bphsVerse`: BPHS 26.9–12 replacement curves (Ju "+45" per Santhanam; BPHS-G prints 15).
 * - `pvrOverride`: PyJHora `__drik_bala_calc_1_pvr` (source UNVERIFIED), capped to [0, 60].
 */
export function drishtiValue(a0: number, aspecting: SevenPlanetId, model: StrengthSettings['drishti']['specialModel']): number {
  const a = norm(a0)
  const base = baseDrishti(a)
  if (model === 'bphsAdditive') {
    if (aspecting === 'Ma' && ((a >= 90 && a < 120) || (a >= 210 && a < 240))) return base + 15
    if (aspecting === 'Ju' && ((a >= 120 && a < 150) || (a >= 240 && a < 270))) return base + 30
    if (aspecting === 'Sa' && ((a >= 60 && a < 90) || (a >= 270 && a < 300))) return base + 45
    return base
  }
  if (model === 'bphsVerse') {
    if (aspecting === 'Sa') {
      // BPHS 26.9–10
      if (a >= 30 && a < 60) return 2 * (a - 30)
      if (a >= 60 && a < 90) return 60 - (a - 60) / 2
      if (a >= 240 && a < 270) return a - 240 + 30
      if (a >= 270 && a < 300) return 2 * (300 - a)
    } else if (aspecting === 'Ma') {
      // BPHS 26.11
      if (a >= 60 && a < 90) return 1.5 * (a - 60) + 15
      if (a >= 90 && a < 120) return 60 - (a - 90)
      if (a >= 180 && a < 210) return 60
      if (a >= 210 && a < 240) return 60 - (a - 210)
    } else if (aspecting === 'Ju') {
      // BPHS 26.12
      if (a >= 90 && a < 120) return (a - 90) / 2 + 45
      if (a >= 210 && a < 240) return (a - 210) / 2 + 45
      if (a >= 120 && a < 150) return 60 - (a - 120)
      if (a >= 240 && a < 270) return 60 - (a - 240)
    }
    return base
  }
  // pvrOverride (PYJ __drik_bala_calc_1_pvr, literal)
  let v = base
  if (aspecting === 'Sa') {
    if (a >= 30 && a < 60) v = 2 * (a - 30)
    else if (a >= 60 && a < 90) v = 45 + 0.5 * (90 - a)
    else if (a >= 270 && a < 300) v = 2 * (300 - a)
  } else if (aspecting === 'Ma') {
    if (a >= 90 && a < 120) v = 45 + 0.5 * (a - 90)
    else if (a >= 120 && a < 150) v = 2 * (150 - a)
    else if (a >= 210 && a < 240) v = 270 - a
  } else if (aspecting === 'Ju') {
    if (a >= 90 && a < 120) v = 45 + 0.5 * (a - 90)
    else if (a >= 120 && a < 150) v = 2 * (150 - a)
    else if (a >= 210 && a < 240) v = 45 + 0.5 * (a - 210)
  }
  return Math.min(60, Math.max(0, v))
}

// ---------------------------------------------------------------------------------------------------
// §B1 Sthana bala
// ---------------------------------------------------------------------------------------------------

/** spec strength §B1.1 uchcha = fold(λ − debilitation)/3 (BPHS 27.1–2); debilitation = exaltation + 180 (§B0.1). */
export function uchchaBala(p: SevenPlanetId, lon: number): number {
  return fold(lon - EXALTATION[p].debilAbs) / 3
}

/** The seven vargas of Saptavargaja bala (strength §B1.2, BPHS 27.2–4). */
export const SAPTAVARGA_KEYS: readonly VargaKey[] = ['D1', 'D2', 'D3', 'D7', 'D9', 'D12', 'D30']

/**
 * Varga signs for Saptavargaja are the Parashari defaults of BPHS ch. 6 (strength §B1.2 table) regardless of the
 * user's varga-method settings, so vargas.ts is called with its DEFAULT varga settings.
 */
const PARASHARI_VARGA_SETTINGS: CalcSettings = DEFAULT_CALC_SETTINGS

/** Varga sign of a longitude for one of the seven Saptavargaja vargas (strength §B1.2; vargas.md defaults). */
export function saptavargaSign(lon: number, key: VargaKey): number {
  return vargaSign(lon, key, PARASHARI_VARGA_SETTINGS)
}

const SAPTAVARGA_POINTS: Readonly<Record<SB['saptavargaja']['points'], Record<'mt' | 'own' | 'greatFriend' | 'friend' | 'neutral' | 'enemy' | 'greatEnemy', number>>> = {
  bphs: { mt: 45, own: 30, greatFriend: 20, friend: 15, neutral: 10, enemy: 4, greatEnemy: 2 }, // BPHS 27.2–4
  raman: { mt: 45, own: 30, greatFriend: 22.5, friend: 15, neutral: 7.5, enemy: 3.75, greatEnemy: 1.875 }, // Raman (UNVERIFIED)
}

/** spec strength §B0.1 Moolatrikona by degree span [from, to) in the MT sign. */
export function inMoolatrikona(p: SevenPlanetId, lon: number): boolean {
  const { sign, deg } = splitLongitude(lon)
  const mt = MOOLATRIKONA[p]
  return sign === mt.sign && deg >= mt.from && deg < mt.to
}

/**
 * spec strength §B1.2 Saptavargaja bala of planet p. `lons` are the D1 sidereal longitudes of the seven grahas.
 * Returns the total and the per-varga points in the order D1, D2, D3, D7, D9, D12, D30.
 */
export function saptavargaja(p: SevenPlanetId, lons: Record<SevenPlanetId, number>, s: SB['saptavargaja']): { total: number; byVarga: number[] } {
  const pts = SAPTAVARGA_POINTS[s.points]
  const d1Signs = {} as Record<SevenPlanetId, number>
  for (const q of SEVEN_PLANET_IDS) d1Signs[q] = splitLongitude(lons[q]).sign
  const byVarga: number[] = []
  for (const key of SAPTAVARGA_KEYS) {
    const vs = saptavargaSign(lons[p], key)
    const L = at(SIGN_LORD, vs)
    let score: number
    const mtSign = MOOLATRIKONA[p].sign
    const isMt =
      s.moolatrikonaScope === 'd1Degrees'
        ? key === 'D1' && inMoolatrikona(p, lons[p]) // DEFAULT: degree-based MT, D1 only
        : s.moolatrikonaScope === 'd1Sign'
          ? key === 'D1' && vs === mtSign // PYJ behaviour
          : vs === mtSign // allVargasSign
    if (isMt) score = pts.mt
    else if (L === p) score = pts.own // own sign ("swavarga")
    else {
      // compound relation p → L; temporary part from D1 signs (DEFAULT) or the same varga (eachVarga)
      const sp = s.temporalBasis === 'd1' ? d1Signs[p] : vs
      const sl = s.temporalBasis === 'd1' ? d1Signs[L] : saptavargaSign(lons[L], key)
      score = pts[compoundRelation(naturalRelation(p, L), temporalRelation(sp, sl))]
    }
    byVarga.push(score)
  }
  return { total: byVarga.reduce((a, b) => a + b, 0), byVarga }
}

/** spec strength §B1.3 Ojayugmarasyamsa (BPHS 27.4½): D1 and D9 sign; Mo/Ve 15 in even, others 15 in odd. */
export function ojayugmaBala(p: SevenPlanetId, lon: number): number {
  let v = 0
  for (const s of [splitLongitude(lon).sign, saptavargaSign(lon, 'D9')]) {
    const odd = s % 2 === 0 // strength §0: odd sign ⇔ 0-based index even
    if (p === 'Mo' || p === 'Ve' ? !odd : odd) v += 15
  }
  return v
}

/** spec strength §B1.4 Kendradi (BPHS 27.5): kendra 60, panaphara 30, apoklima 15 by house 1..12. */
export function kendradiBala(house: number): number {
  const h = mod(house - 1, 12) + 1
  if (h % 3 === 1) return 60 // 1, 4, 7, 10
  if (h % 3 === 2) return 30 // 2, 5, 8, 11
  return 15 // 3, 6, 9, 12
}

/**
 * spec strength §B1.5 Drekkana (BPHS 27.6): k = floor(d/10). BPHS: male (Su, Ma, Ju) k=0, female (Mo, Ve) k=1,
 * neuter (Me, Sa) k=2. Raman: male 0, neuter 1, female 2.
 */
export function drekkanaBala(p: SevenPlanetId, lon: number, order: SB['drekkanaOrder']): number {
  const k = partIndex(splitLongitude(lon).deg, 3)
  const male = p === 'Su' || p === 'Ma' || p === 'Ju'
  const female = p === 'Mo' || p === 'Ve'
  const want = male ? 0 : female ? (order === 'bphs' ? 1 : 2) : order === 'bphs' ? 2 : 1
  return k === want ? 15 : 0
}

// ---------------------------------------------------------------------------------------------------
// §B2 Dig bala
// ---------------------------------------------------------------------------------------------------

/** spec strength §B2 Dig bala (BPHS 27.7–7½): fold(λ − zeroPoint)/3. `reference` cusps (Asc, MC) or equalHouse. */
export function digBala(p: SevenPlanetId, lon: number, asc: number, mc: number, reference: SB['dig']['reference']): number {
  const MC = reference === 'cusps' ? mc : norm(asc - 90)
  const IC = norm(MC + 180)
  const desc = norm(asc + 180)
  const zero = p === 'Su' || p === 'Ma' ? IC : p === 'Ju' || p === 'Me' ? desc : p === 'Mo' || p === 'Ve' ? MC : asc
  return fold(lon - zero) / 3
}

// ---------------------------------------------------------------------------------------------------
// §B3 Kala bala
// ---------------------------------------------------------------------------------------------------

/**
 * spec strength §B3.1 Natonnata (BPHS 27.8–9): H = Sun's hour angle (deg, 0 at upper transit).
 * Mo, Ma, Sa: |H|/3; Su, Ju, Ve: 60 − |H|/3; Me: 60.
 */
export function natonnataBala(p: SevenPlanetId, hourAngle: number): number {
  const h = Math.abs(norm180(hourAngle))
  if (p === 'Me') return 60
  if (p === 'Mo' || p === 'Ma' || p === 'Sa') return h / 3
  return 60 - h / 3
}

/** spec strength §B3.1 `localMean` time basis: H = 15·(LMT_hours − 12), LMT from JD_UT and east longitude. */
export function localMeanHourAngle(jdUt: number, lonEast: number): number {
  const x = jdUt + 0.5 + lonEast / 360
  const hours = (x - Math.floor(x)) * 24
  return norm180(15 * (hours - 12))
}

/**
 * spec strength §B3.2 Paksha (BPHS 27.10–11): x = fold(λMo − λSu)/3; benefic x, malefic 60 − x. The Moon follows
 * `paksha.moonMode` (DISPUTED; DEFAULT byNature). Doubling of the Moon's value (`sunMoonCheshta = raman`) is applied
 * by the caller.
 */
export function pakshaBala(p: SevenPlanetId, lonSu: number, lonMo: number, nature: Nature, moonMode: SB['paksha']['moonMode']): number {
  const x = fold(lonMo - lonSu) / 3
  if (p === 'Mo' && moonMode === 'alwaysBenefic') return x
  return nature === 1 ? x : 60 - x
}

/** spec strength §B3.3 tribhaga period/part (BPHS 27.12): day sr..ss, night ss..next sr, each split in three. */
export function tribhagaPart(t: number, sunrise: number, sunset: number, nextSunrise: number): { period: 'day' | 'night'; part: number } {
  if (!(sunrise <= t && t < nextSunrise && sunrise < sunset && sunset < nextSunrise)) {
    throw new RangeError('tribhaga: the instant must lie in [sunrise, nextSunrise) of its Vedic day')
  }
  const day = t < sunset // a birth exactly at sunset is night part 0
  const start = day ? sunrise : sunset
  const len = day ? sunset - sunrise : nextSunrise - sunset
  const part = Math.min(2, Math.floor((t - start) / (len / 3)))
  return { period: day ? 'day' : 'night', part }
}

const TRIBHAGA_LORDS: Readonly<Record<'day' | 'night', readonly SevenPlanetId[]>> = {
  day: ['Me', 'Su', 'Sa'], // BPHS 27.12
  night: ['Mo', 'Ve', 'Ma'],
}

/** spec strength §B3.3: lord of the current part 60; Jupiter always 60; others 0. */
export function tribhagaBala(p: SevenPlanetId, tp: { period: 'day' | 'night'; part: number }): number {
  if (p === 'Ju') return 60
  return at(TRIBHAGA_LORDS[tp.period], tp.part) === p ? 60 : 0
}

/** spec strength §B3.4: civil days from creation to the Kali epoch, 452.75 × 1,577,917,828 (SS 1.24, 1.34–1.39, 1.46). */
export const N_KALI = 714_402_296_627
/** spec strength §B3.4: civil day number of the Kali epoch (18 Feb 3102 BCE Julian, a Friday). */
export const JDN_KALI = 588_466

/**
 * spec strength §B3.4 (SS 1.51–52): creation ahargana of the civil date at the place (LMT, midnight-based) and the
 * year (abda) and month (masa) lords. `elapsed` (DEFAULT) vs `inclusive` count is DISPUTED.
 */
export function aharganaLords(
  jdUt: number,
  lonEast: number,
  count: SB['abdaMasa']['aharganaCount'],
  dateLineShift = 0,
): { ahargana: number; weekday: number; abda: SevenPlanetId; masa: SevenPlanetId } {
  // Civil date at the place = LMT date + the date-line shift (astro-core §6.2 Review log 10; 0 almost everywhere).
  const jdnLocal = Math.floor(jdUt + 0.5 + lonEast / 360) + dateLineShift
  const A = N_KALI + (jdnLocal - JDN_KALI)
  const weekday = mod(A, 7) // 0 = Sunday
  if (count === 'elapsed') {
    // weekday of the first day of the current 360-day year / 30-day month
    return { ahargana: A, weekday, abda: at(VARA_LORDS, mod(A - mod(A, 360), 7)), masa: at(VARA_LORDS, mod(A - mod(A, 30), 7)) }
  }
  const A1 = A + 1 // "inclusive" count (Raman Table I as encoded in PYJ; Burgess's 1860 ahargana)
  return {
    ahargana: A,
    weekday,
    abda: at(VARA_LORDS, mod(Math.floor(A1 / 360) * 360, 7)),
    masa: at(VARA_LORDS, mod(Math.floor(A1 / 30) * 30, 7)),
  }
}

/** Chaldean hora order Sa → Ju → Ma → Su → Ve → Me → Mo (strength §B3.4). */
export const CHALDEAN: readonly SevenPlanetId[] = ['Sa', 'Ju', 'Ma', 'Su', 'Ve', 'Me', 'Mo']

/**
 * spec strength §B3.4 hora index and lord: the first hora after sunrise belongs to the vara lord.
 * `equal` (DEFAULT): k = floor((t − sunrise)·24). `unequal`: 12 day horas of (ss − sr)/12, 12 night horas.
 */
export function horaLordAt(
  t: number,
  sunrise: number,
  sunset: number,
  nextSunrise: number,
  varaLord: SevenPlanetId,
  mode: SB['hora']['mode'],
): { index: number; lord: SevenPlanetId } {
  let k: number
  if (mode === 'equal') k = Math.floor((t - sunrise) * 24)
  else if (t < sunset) k = Math.min(11, Math.floor((t - sunrise) / ((sunset - sunrise) / 12)))
  else k = 12 + Math.min(11, Math.floor((t - sunset) / ((nextSunrise - sunset) / 12)))
  return { index: k, lord: at(CHALDEAN, mod(CHALDEAN.indexOf(varaLord) + k, 7)) }
}

/** spec strength §B3.4 Raman kranti table (PYJ `declination_of_planets`): ε fixed at 24° → δ = asin(sin 24° sin λ). */
export function declination24(tropLon: number): number {
  return Math.asin(Math.sin(24 * DEG) * Math.sin(norm(tropLon) * DEG)) / DEG
}

/** spec strength §B3.5 BPHS khanda K(b): piecewise-linear through (0,0), (30,45), (60,78), (90,90). */
export function khanda(bhuja: number): number {
  if (bhuja <= 30) return (bhuja * 45) / 30
  if (bhuja <= 60) return 45 + ((bhuja - 30) * 33) / 30
  return 78 + ((bhuja - 60) * 12) / 30
}

/** True apparent declination from tropical ecliptic λ, β and true obliquity ε (degrees). */
export function eclipticToDeclination(tropLon: number, lat: number, eps: number): number {
  const l = tropLon * DEG
  const b = lat * DEG
  const e = eps * DEG
  return Math.asin(Math.sin(b) * Math.cos(e) + Math.cos(b) * Math.sin(e) * Math.sin(l)) / DEG
}

/**
 * spec strength §B3.5 Ayana bala (BPHS 27.15–17), single value (the Sun's doubling is done by the caller under
 * `sunMoonCheshta = raman`). Su, Ma, Ju, Ve: north adds; Mo, Sa: south adds; Me: always adds.
 */
export function ayanaBala(
  p: SevenPlanetId,
  tropLon: number,
  method: SB['ayana']['method'],
  lat = 0,
  trueObliq = 23.44,
): number {
  const sign = p === 'Mo' || p === 'Sa' ? -1 : 1
  if (method === 'ramanTable24') {
    const d = declination24(tropLon)
    return ((24 + (p === 'Me' ? Math.abs(d) : sign * d)) * 60) / 48
  }
  if (method === 'bphsKhanda') {
    const l = norm(tropLon)
    const r = l % 180
    const bhuja = r > 90 ? 180 - r : r // distance from the nearest equinox
    const north = l < 180
    const K = khanda(bhuja)
    const s = p === 'Me' ? 1 : north ? sign : -sign
    return (90 + s * K) / 3
  }
  // trueDeclination: Santhanam's note "(23°27′ ± declination) × 1.2793" with ε_true; no clamping (strength §B3.5)
  const d = eclipticToDeclination(tropLon, lat, trueObliq)
  return ((trueObliq + (p === 'Me' ? Math.abs(d) : sign * d)) * 60) / (2 * trueObliq)
}

// ---------------------------------------------------------------------------------------------------
// §B4 Cheshta bala
// ---------------------------------------------------------------------------------------------------

/** spec strength §B4 MEEUS Table 31.A mean longitudes (deg, mean equinox of date): a + bT + cT² + dT³. */
const MEAN_ELEMENTS: Readonly<Record<'Me' | 'Ve' | 'Earth' | 'Ma' | 'Ju' | 'Sa', readonly [number, number, number, number]>> = {
  Me: [252.250906, 149474.0722491, 0.00030397, 0.000000018],
  Ve: [181.979801, 58519.2130302, 0.0003106, 0.000000015],
  Earth: [100.466449, 36000.7698231, 0.00030368, 0.000000021],
  Ma: [355.433275, 19141.6964746, 0.00031097, 0.000000015],
  Ju: [34.351484, 3036.3027889, 0.00022374, 0.000000025],
  Sa: [50.077471, 1223.5110141, 0.00051952, -0.000000003],
}

/** Mean heliocentric longitude (tropical, equinox of date) at JD_TT (strength §B4). */
export function meanLongitude(body: keyof typeof MEAN_ELEMENTS, jdTt: number): number {
  const T = (jdTt - 2451545.0) / 36525
  const [a, b, c, d] = MEAN_ELEMENTS[body]
  return norm(a + b * T + c * T * T + d * T * T * T)
}

/**
 * spec strength §B4 cheshta kendra (BPHS 27.24–25): CK = fold(seeghrocha − circularMean(madhya, sphuta)), all angles
 * tropical. Superior (Ma, Ju, Sa): madhya = mean planet, seeghrocha = mean Sun. Inferior (Me, Ve): madhya = mean Sun,
 * seeghrocha = mean planet. Bala = CK/3.
 */
export function cheshtaKendra(p: StarPlanetId, tropLon: number, jdTt: number): number {
  const meanSun = norm(meanLongitude('Earth', jdTt) + 180)
  const meanPlanet = meanLongitude(p, jdTt)
  const inferior = p === 'Me' || p === 'Ve'
  const madhya = inferior ? meanSun : meanPlanet
  const seeghrocha = inferior ? meanPlanet : meanSun
  const avg = norm(madhya + wrap180(tropLon - madhya) / 2) // circular mean — never (m + t)/2 naively
  return fold(seeghrocha - avg)
}

// ---------------------------------------------------------------------------------------------------
// §B5 Naisargika, §B6 Drik
// ---------------------------------------------------------------------------------------------------

/** spec strength §B5 Naisargika (BPHS 27.14): 60·k/7, Sa 1, Ma 2, Me 3, Ju 4, Ve 5, Mo 6, Su 7 (exact fractions). */
export const NAISARGIKA: Readonly<Record<SevenPlanetId, number>> = {
  Su: (60 * 7) / 7,
  Mo: (60 * 6) / 7,
  Ve: (60 * 5) / 7,
  Ju: (60 * 4) / 7,
  Me: (60 * 3) / 7,
  Ma: (60 * 2) / 7,
  Sa: (60 * 1) / 7,
}

/**
 * spec strength §B6 / §B9.2 aspect sum on a point at `lon` from the seven grahas (excluding `exclude`):
 * Σ nature(Y)·w(Y)·D(norm360(lon − λY), Y), w = 1 for Ju/Me when `jupiterMercuryFull` (BPHS 27.19), else ¼.
 */
export function drishtiOnPoint(
  lon: number,
  lons: Record<SevenPlanetId, number>,
  nature: Record<SevenPlanetId, Nature>,
  s: Pick<StrengthSettings, 'drishti'> & { shadbala: Pick<SB, 'drik'> },
  exclude: SevenPlanetId | null,
): number {
  let sum = 0
  for (const Y of SEVEN_PLANET_IDS) {
    if (Y === exclude) continue
    const w = s.shadbala.drik.jupiterMercuryFull && (Y === 'Ju' || Y === 'Me') ? 1 : 1 / 4
    sum += nature[Y] * w * drishtiValue(norm(lon - lons[Y]), Y, s.drishti.specialModel)
  }
  return sum
}

// ---------------------------------------------------------------------------------------------------
// §B7 Required strength, §B8 Ishta/Kashta
// ---------------------------------------------------------------------------------------------------

/** spec strength §B7 required Shadbala pinda (BPHS 27.32–33), virupas; `sun5` sets the Sun to 300 (PYJ / Raman). */
export function requiredShadbala(p: SevenPlanetId, req: SB['required']): number {
  const t: Record<SevenPlanetId, number> = { Su: 390, Mo: 360, Ma: 300, Me: 420, Ju: 390, Ve: 330, Sa: 300 }
  return p === 'Su' && req === 'sun5' ? 300 : t[p]
}

/** spec strength §B7 component minimums (BPHS 27.34–36), display only. */
export const COMPONENT_MINIMUMS: Readonly<Record<SevenPlanetId, { sthana: number; dig: number; kala: number; cheshta: number; ayana: number }>> = {
  Ju: { sthana: 165, dig: 35, kala: 50, cheshta: 112, ayana: 30 },
  Me: { sthana: 165, dig: 35, kala: 50, cheshta: 112, ayana: 30 },
  Su: { sthana: 165, dig: 35, kala: 50, cheshta: 112, ayana: 30 },
  Mo: { sthana: 133, dig: 50, kala: 30, cheshta: 100, ayana: 40 },
  Ve: { sthana: 133, dig: 50, kala: 30, cheshta: 100, ayana: 40 },
  Ma: { sthana: 96, dig: 30, kala: 40, cheshta: 67, ayana: 20 },
  Sa: { sthana: 96, dig: 30, kala: 40, cheshta: 67, ayana: 20 },
}

/**
 * spec strength §B8: `geometric` (DEFAULT) Ishta = √(U·C), Kashta = √((60−U)(60−C)); `bphsRashmi` Ishta = (U+C)/2,
 * Kashta = 60 − Ishta. A negative radicand (possible only when C leaves 0..60 under `ayana.method = trueDeclination`)
 * gives 0 and is reported through `onNegative`.
 */
export function ishtaKashta(U: number, C: number, method: StrengthSettings['ishtaKashta']['method'], onNegative?: () => void): { ishta: number; kashta: number } {
  if (method === 'bphsRashmi') {
    const ishta = (U + C) / 2
    return { ishta, kashta: 60 - ishta }
  }
  const a = U * C
  const b = (60 - U) * (60 - C)
  if ((a < 0 || b < 0) && onNegative) onNegative()
  return { ishta: Math.sqrt(Math.max(0, a)), kashta: Math.sqrt(Math.max(0, b)) }
}

// ---------------------------------------------------------------------------------------------------
// §B9 Bhava bala
// ---------------------------------------------------------------------------------------------------

/** spec strength §B9.3 dig class of a bhava madhya (BPHS 27.26–29). */
export function bhavaDigClass(madhya: number): BhavaBalaRow['digClass'] {
  const { sign, deg } = splitLongitude(madhya)
  if (sign === 2 || sign === 5 || sign === 6 || sign === 10) return 'nara' // Ge, Vi, Li, Aq
  if (sign === 8) return deg < 15 ? 'nara' : 'chatushpada' // Sg [0,15) nara, [15,30) chatushpada
  if (sign === 0 || sign === 1 || sign === 4) return 'chatushpada' // Ar, Ta, Le
  if (sign === 9) return deg < 15 ? 'chatushpada' : 'jalachara' // Cp [0,15) chatushpada, [15,30) jalachara
  if (sign === 3 || sign === 7) return 'keeta' // Cn, Sc
  return 'jalachara' // Pi
}

/** spec strength §B9.3 bhava dig bala: fold(m − ref)/3, ref Desc / Nadir / Asc / MC by class. */
export function bhavaDigBala(madhya: number, asc: number, mc: number): number {
  const c = bhavaDigClass(madhya)
  const ref = c === 'nara' ? norm(asc + 180) : c === 'chatushpada' ? norm(mc + 180) : c === 'keeta' ? asc : mc
  return fold(madhya - ref) / 3
}

const SIRSHODAYA = new Set([2, 4, 5, 6, 7, 10]) // Ge, Le, Vi, Li, Sc, Aq (strength §B9.4)
const PRISHTODAYA = new Set([0, 1, 3, 8, 9]) // Ar, Ta, Cn, Sg, Cp

/** spec strength §B9.2 / §B9.4 day/night addition (BPHS 27.30–31). */
export function bhavaDayNight(madhyaSign: number, cls: 'day' | 'night' | 'twilight', twilightSigns: StrengthSettings['bhavaBala']['twilightSigns']): number {
  if (cls === 'day') return SIRSHODAYA.has(madhyaSign) ? 15 : 0
  if (cls === 'night') return PRISHTODAYA.has(madhyaSign) ? 15 : 0
  const dual = twilightSigns === 'dual' ? [2, 5, 8, 11] : [11]
  return dual.includes(madhyaSign) ? 15 : 0
}

/**
 * spec strength §B9.1 bhava madhyas and sandhis (index 0..11 = bhava 1..12).
 * - `sripati` (DEFAULT): Porphyry madhyas (madhya 1 = Asc, 10 = MC, quadrants trisected), sandhi = midpoint.
 * - `equalFromLagna`: madhya_h = Asc + 30(h−1), sandhis ±15°.
 * - `wholeSign` [IMPL — not defined in the spec]: bhava h = the whole sign (lagnaSign + h − 1); madhya = the Asc degree
 *   in that sign (= equalFromLagna madhya, which always lies in that sign).
 */
export function bhavaMadhyas(asc: number, mc: number, system: StrengthSettings['bhavaBala']['bhavaSystem']): { madhyas: number[]; sandhis: number[] } {
  if (system === 'sripati') return sripatiBhavas(asc, mc)
  const eq = equalMadhyaBhavas(asc)
  if (system === 'equalFromLagna') return eq
  const ls = splitLongitude(asc).sign
  return { madhyas: eq.madhyas, sandhis: Array.from({ length: 12 }, (_, h) => mod(ls + h, 12) * 30) }
}

// ---------------------------------------------------------------------------------------------------
// Whole-chart formula layer
// ---------------------------------------------------------------------------------------------------

export interface StrengthPlanetInput {
  /** Sidereal longitude (deg). */
  lon: number
  /** Geocentric ecliptic latitude (deg); used by yuddha and `ayana.method = trueDeclination`. */
  lat: number
  /** Tropical (sayana) longitude (deg); used by Ayana, Cheshta and the ch. 28 Sun cheshta. */
  tropicalLon: number
}

/** Everything the strength formulas need (strength §B12 "Inputs" table). */
export interface StrengthInput {
  jdUt: number
  /** Terrestrial Time (for the Meeus mean longitudes of Cheshta bala). */
  jdTt: number
  /** `dateLineShift`: astro-core §6.2 Review log 10 (civil date = LMT date + k); absent = 0. */
  geo: { lat: number; lon: number; dateLineShift?: number }
  /** Su..Sa, Ra, Ke. Nodes are needed only for Mercury's nature and ashtakavarga occupancy. */
  planets: Record<PlanetId, StrengthPlanetInput>
  /** Sidereal ascendant and MC (deg). */
  asc: number
  mc: number
  /** Sun's local apparent hour angle H (deg, + west, 0 at upper transit) — strength §B3.1. */
  sunHourAngle: number
  /** True obliquity of date (deg); used only by `ayana.method = trueDeclination`. */
  obliquity: number
  /** Sunrise starting the Vedic day containing jdUt, the sunset after it and the next sunrise; null if polar. */
  sunrise: number | null
  sunset: number | null
  nextSunrise: number | null
}

function reservedProblem(s: StrengthSettings): string | null {
  if (s.shadbala.cheshta.meanModel !== 'meeus') return 'cheshta.meanModel = suryaSiddhanta is reserved and not specified (strength §B4)'
  if (s.shadbala.cheshta.method !== 'kendra') return 'cheshta.method = motionState is reserved and not specified (strength §B4)'
  return null
}

function unverifiedWarnings(s: StrengthSettings, warnings: ChartWarning[]): void {
  const add = (message: string, source: string): void => {
    warnings.push({ code: 'UNVERIFIED_RULE', severity: 'info', message, source })
  }
  if (s.shadbala.saptavargaja.points === 'raman') add('Saptavargaja: Raman points (UNVERIFIED against the book)', 'strength §B1.2')
  if (s.shadbala.drekkanaOrder === 'raman') add('Drekkana bala: Raman gender order (attribution UNVERIFIED)', 'strength §B1.5')
  if (s.shadbala.kendradi.houseBasis === 'bhava') add('Kendradi bala by bhava (Raman attribution UNVERIFIED)', 'strength §B1.4')
  if (s.shadbala.yuddha.method === 'ramanDiameter') add('Yuddha bala: diameter method (attribution UNVERIFIED, not recommended)', 'strength §B3.6')
  if (s.shadbala.yuddha.victor === 'higherLongitude') add('Yuddha victor by higher longitude (primary source UNVERIFIED)', 'strength §B3.6')
  if (s.drishti.specialModel === 'pvrOverride') add('Drishti model pvrOverride (source UNVERIFIED)', 'strength §B0.4')
  if (s.ishtaKashta.method === 'bphsRashmi') add('Ishta/Kashta: rasmi average (interpretation, UNVERIFIED)', 'strength §B8')
  if (s.bhavaBala.bhavaSystem === 'wholeSign') add('Bhava bala on whole-sign bhavas: madhya = lagna degree in each sign (not defined in the spec)', 'strength §B9.1')
}

/** Birth-time class for Bhava bala (strength §B9.2, §B9.4): twilight = within `twilightMinutes` of sunrise or sunset. */
export function birthTimeClass(t: number, sunrise: number, sunset: number, nextSunrise: number, twilightMinutes: number): 'day' | 'night' | 'twilight' {
  const w = twilightMinutes / 1440
  // [IMPL] "within" = strictly less than the window
  if (Math.abs(t - sunrise) < w || Math.abs(t - sunset) < w || Math.abs(t - nextSunrise) < w) return 'twilight'
  return sunrise <= t && t < sunset ? 'day' : 'night'
}

/** Shadbala + Ishta/Kashta + Bhava bala from a prepared input (strength Part B). */
export function computeStrengthFromInput(input: StrengthInput, settings: CalcSettings, warnings: ChartWarning[] = []): StrengthResult {
  const S = settings.strength
  const sb = S.shadbala
  const { jdUt, jdTt, geo, planets, asc, mc } = input

  if (input.sunrise === null || input.sunset === null || input.nextSunrise === null) {
    warnings.push({
      code: 'SUNRISE_POLAR',
      severity: 'warning',
      message: 'Shadbala and Bhava bala are undefined: no sunrise/sunset at this place and date (Tribhaga, Vara, Hora need them)',
      source: 'strength §B3.3–B3.4',
    })
    return { shadbala: null, bhavaBala: null, context: null }
  }
  const sr = input.sunrise
  const ss = input.sunset
  const nsr = input.nextSunrise

  const reserved = reservedProblem(S)
  if (reserved !== null) {
    warnings.push({ code: 'UNVERIFIED_RULE', severity: 'error', message: `Shadbala not computed: ${reserved}`, source: 'strength §B4, §B11' })
    return { shadbala: null, bhavaBala: null, context: null }
  }
  unverifiedWarnings(S, warnings)

  const lonsAll = {} as Record<PlanetId, number>
  for (const p of Object.keys(planets) as PlanetId[]) lonsAll[p] = planets[p].lon
  const lons = {} as Record<SevenPlanetId, number>
  for (const p of SEVEN_PLANET_IDS) lons[p] = planets[p].lon

  const nature = planetNatures(lonsAll, S.common)

  // Bhavas (B9.1) for Bhava bala, per `bhavaBala.bhavaSystem`.
  const bh = bhavaMadhyas(asc, mc, S.bhavaBala.bhavaSystem)
  // Kendradi under houseBasis = bhava always uses the Sripati bhava (strength §B1.4), whatever the Bhava-bala system.
  const kendradiSandhis = sb.kendradi.houseBasis === 'bhava' ? bhavaMadhyas(asc, mc, 'sripati').sandhis : null
  const ascSign = splitLongitude(asc).sign

  // Kala context
  const H = sb.natonnata.timeBasis === 'apparent' ? input.sunHourAngle : localMeanHourAngle(jdUt, geo.lon)
  const tp = tribhagaPart(jdUt, sr, ss, nsr)
  const lords = aharganaLords(jdUt, geo.lon, sb.abdaMasa.aharganaCount, geo.dateLineShift ?? 0)
  // Vedic day begins at local sunrise (strength §B3.4); vara of the canonical sunrise (astro-core §6.2 Review log 10)
  const varaLord = at(VARA_LORDS, varaOfSunrise(sr, geo.lon, geo.dateLineShift))
  const hora = horaLordAt(jdUt, sr, ss, nsr, varaLord, sb.hora.mode)
  const raman = sb.sunMoonCheshta === 'raman'

  type PartialBala = Omit<ShadbalaPlanet, 'yuddha' | 'kala' | 'total' | 'rupas' | 'required' | 'ratio' | 'ishta' | 'kashta'>
  const part = {} as Record<SevenPlanetId, PartialBala>
  const singleAyana = {} as Record<SevenPlanetId, number>
  const singlePaksha = {} as Record<SevenPlanetId, number>

  for (const p of SEVEN_PLANET_IDS) {
    const lon = lons[p]
    const pin = planets[p]
    // §B1 Sthana
    const uchcha = uchchaBala(p, lon)
    const sv = saptavargaja(p, lons, sb.saptavargaja)
    const ojayugma = ojayugmaBala(p, lon)
    // spec strength §B1.4: rasi = whole-sign count from the Lagna sign; bhava = the planet's Sripati bhava (B9.1)
    const house = kendradiSandhis === null ? countSigns(ascSign, splitLongitude(lon).sign) : bhavaOf(lon, kendradiSandhis)
    const kendradi = kendradiBala(house)
    const drekkana = drekkanaBala(p, lon, sb.drekkanaOrder)
    const sthana = uchcha + sv.total + ojayugma + kendradi + drekkana
    // §B2 Dig
    const dig = digBala(p, lon, asc, mc, sb.dig.reference)
    // §B3 Kala (without yuddha)
    const natonnata = natonnataBala(p, H)
    const pk = pakshaBala(p, lons.Su, lons.Mo, nature[p], sb.paksha.moonMode)
    singlePaksha[p] = pk
    const paksha = p === 'Mo' && raman ? 2 * pk : pk // Santhanam: Moon's Paksha doubled (sunMoonCheshta = raman)
    const tribhaga = tribhagaBala(p, tp)
    const abda = lords.abda === p ? 15 : 0 // BPHS 27.13
    const masa = lords.masa === p ? 30 : 0
    const vara = varaLord === p ? 45 : 0
    const horaB = hora.lord === p ? 60 : 0
    const ay = ayanaBala(p, pin.tropicalLon, sb.ayana.method, pin.lat, input.obliquity)
    singleAyana[p] = ay
    const ayana = p === 'Su' && raman ? 2 * ay : ay // Santhanam: Sun's Ayana doubled (sunMoonCheshta = raman)
    // §B4 Cheshta (BPHS 27.18: Sun = Ayana, Moon = Paksha; raman: both 0 since doubled inside Kala)
    let cheshta: number
    let ck: number | null = null
    if (p === 'Su') cheshta = raman ? 0 : ay
    else if (p === 'Mo') cheshta = raman ? 0 : pk
    else {
      ck = cheshtaKendra(p, pin.tropicalLon, jdTt)
      cheshta = ck / 3
    }
    const naisargika = NAISARGIKA[p]
    const drik = drishtiOnPoint(lon, lons, nature, S, p)
    part[p] = {
      uchcha,
      saptavargaja: sv.total,
      saptavargajaByVarga: sv.byVarga,
      ojayugma,
      kendradi,
      drekkana,
      sthana,
      dig,
      natonnata,
      paksha,
      tribhaga,
      abda,
      masa,
      vara,
      hora: horaB,
      ayana,
      cheshta,
      naisargika,
      drik,
      cheshtaKendra: ck,
    }
  }

  // §B3.6 Yuddha: wars among Ma, Me, Ju, Ve, Sa with |Δλ| < 1° (SS 7.19–20), from pre-yuddha totals.
  const kalaPre = (q: PartialBala): number => q.natonnata + q.paksha + q.tribhaga + q.abda + q.masa + q.vara + q.hora + q.ayana
  const preTotal = (q: PartialBala): number => q.sthana + q.dig + kalaPre(q) + q.cheshta + q.naisargika + q.drik
  const yuddha: Record<SevenPlanetId, number> = { Su: 0, Mo: 0, Ma: 0, Me: 0, Ju: 0, Ve: 0, Sa: 0 }
  const wars: { victor: SevenPlanetId; loser: SevenPlanetId; amount: number }[] = []
  const DIAMETER: Record<StarPlanetId, number> = { Ma: 9.4, Me: 6.6, Ju: 190.4, Ve: 16.6, Sa: 158.0 } // PYJ (UNVERIFIED)
  for (let i = 0; i < STAR_PLANET_IDS.length; i++) {
    for (let k = i + 1; k < STAR_PLANET_IDS.length; k++) {
      const a = at(STAR_PLANET_IDS, i)
      const b = at(STAR_PLANET_IDS, k)
      const sep = signedDiff(lons[a], lons[b])
      if (!(Math.abs(sep) < 1)) continue
      let victor: StarPlanetId
      if (sb.yuddha.venusAlwaysWins && (a === 'Ve' || b === 'Ve')) victor = 'Ve' // Burgess note to SS 7.23
      else if (sb.yuddha.victor === 'northernLatitude') {
        // SS 7.21: the planet situated to the north is victor
        if (planets[a].lat === planets[b].lat) throw new Error(`graha yuddha ${a}/${b}: equal latitudes, no victor (strength §B3.6)`)
        victor = planets[a].lat > planets[b].lat ? a : b
      } else {
        if (sep === 0) throw new Error(`graha yuddha ${a}/${b}: equal longitudes, no victor (strength §B3.6)`)
        victor = sep > 0 ? a : b // higher longitude
      }
      const loser = victor === a ? b : a
      let amount: number
      if (sb.yuddha.method === 'bphs') {
        amount = Math.abs(preTotal(part[a]) - preTotal(part[b])) // BPHS 27.20
      } else {
        const partial = (q: PartialBala): number => q.sthana + q.dig + q.natonnata + q.paksha + q.tribhaga + q.hora
        amount = Math.abs(partial(part[a]) - partial(part[b])) / Math.abs(DIAMETER[a] - DIAMETER[b])
      }
      yuddha[victor] += amount
      yuddha[loser] -= amount
      wars.push({ victor, loser, amount })
    }
  }

  // §B7 totals, required; §B8 ishta/kashta
  const shadbala = {} as Record<SevenPlanetId, ShadbalaPlanet>
  for (const p of SEVEN_PLANET_IDS) {
    const q = part[p]
    const kala = kalaPre(q) + yuddha[p]
    const total = q.sthana + q.dig + kala + q.cheshta + q.naisargika + q.drik
    const required = requiredShadbala(p, sb.required)
    let C: number
    if (S.ishtaKashta.method === 'geometric') {
      C = p === 'Su' ? singleAyana.Su : p === 'Mo' ? singlePaksha.Mo : q.cheshta // BPHS 27.18 single values
    } else {
      // BPHS 28.3–4: Sun's cheshta kendra = sayana Sun + 3 signs; Moon's = Moon − Sun; folded, /3
      C = p === 'Su' ? fold(planets.Su.tropicalLon + 90) / 3 : p === 'Mo' ? fold(lons.Mo - lons.Su) / 3 : q.cheshta
    }
    const ik = ishtaKashta(q.uchcha, C, S.ishtaKashta.method, () => {
      warnings.push({
        code: 'UNVERIFIED_RULE',
        severity: 'warning',
        message: `Ishta/Kashta of ${p}: cheshta value ${C.toFixed(4)} outside 0..60; negative product taken as 0`,
        source: 'strength §B8, §B3.5',
      })
    })
    shadbala[p] = {
      ...q,
      yuddha: yuddha[p],
      kala,
      total,
      rupas: total / 60,
      required,
      ratio: total / required,
      ishta: ik.ishta,
      kashta: ik.kashta,
    }
  }

  // §B9 Bhava bala
  const cls = birthTimeClass(jdUt, sr, ss, nsr, S.bhavaBala.twilightMinutes)
  const bhavaBala: BhavaBalaRow[] = []
  for (let h = 1; h <= 12; h++) {
    const m = at(bh.madhyas, h - 1)
    const sign = splitLongitude(m).sign
    const adhipati = shadbala[at(SIGN_LORD, sign)].total
    const dig = bhavaDigBala(m, asc, mc)
    const drishti = drishtiOnPoint(m, lons, nature, S, null)
    let occupation = 0
    for (const p of SEVEN_PLANET_IDS) {
      if (bhavaOf(lons[p], bh.sandhis) !== h) continue
      if (p === 'Ju' || p === 'Me') occupation += 60 // BPHS 27.30–31
      else if (p === 'Sa' || p === 'Ma' || p === 'Su') occupation -= 60
    }
    const dayNight = bhavaDayNight(sign, cls, S.bhavaBala.twilightSigns)
    bhavaBala.push({
      bhava: h,
      madhya: m,
      sign,
      digClass: bhavaDigClass(m),
      adhipati,
      dig,
      drishti,
      occupation,
      dayNight,
      total: adhipati + dig + drishti + occupation + dayNight,
    })
  }

  return {
    shadbala,
    bhavaBala,
    context: {
      abdaLord: lords.abda,
      masaLord: lords.masa,
      varaLord,
      horaLord: hora.lord,
      birthTimeClass: cls,
      ahargana: lords.ahargana,
      nature,
      tribhaga: tp,
      horaIndex: hora.index,
      yuddha: wars,
    },
  }
}

// ---------------------------------------------------------------------------------------------------
// Ephemeris adapter
// ---------------------------------------------------------------------------------------------------

/**
 * Build a StrengthInput from Swiss Ephemeris (strength §D: apparent geocentric positions, sidereal per the ayanamsa
 * setting; Asc/MC from houses; H = ARMC − RA_Sun (ARMC = GAST·15 + east longitude); sunrise of the Vedic day per
 * `core.sunrise.definition`). `bodies` may be passed in to avoid recomputation.
 */
export function strengthInputFromEphemeris(
  jdUt: number,
  geo: GeoPosition,
  settings: CalcSettings,
  opts: { jdTt?: number; bodies?: Record<PlanetId, { lon: number; lat: number; tropicalLon: number }> } = {},
): StrengthInput {
  const bodies = opts.bodies ?? bodyPositions(jdUt, geo, settings)
  const planets = {} as Record<PlanetId, StrengthPlanetInput>
  for (const p of Object.keys(bodies) as PlanetId[]) planets[p] = { lon: bodies[p].lon, lat: bodies[p].lat, tropicalLon: bodies[p].tropicalLon }
  const { lagna, mc, armc } = lagnaAndMc(jdUt, geo, settings)
  const raSun = equatorialPosition(jdUt, 'Su', settings, geo).ra
  const day = hinduDayAt(jdUt, geo, settings)
  return {
    jdUt,
    jdTt: opts.jdTt ?? jdUt + sweDeltaTSeconds(jdUt) / 86400,
    geo: { lat: geo.lat, lon: geo.lon, dateLineShift: geo.dateLineShift ?? 0 },
    planets,
    asc: lagna,
    mc,
    sunHourAngle: norm180(armc - raSun),
    obliquity: trueObliquity(jdUt),
    sunrise: day.sunrise,
    sunset: day.sunset,
    nextSunrise: day.nextSunrise,
  }
}

/** Shadbala, Ishta/Kashta and Bhava bala of a chart instant (strength Part B). */
export function computeStrength(
  jdUt: number,
  geo: GeoPosition,
  settings: CalcSettings,
  warnings: ChartWarning[] = [],
  opts: { jdTt?: number; bodies?: Record<PlanetId, { lon: number; lat: number; tropicalLon: number }> } = {},
): StrengthResult {
  return computeStrengthFromInput(strengthInputFromEphemeris(jdUt, geo, settings, opts), settings, warnings)
}
