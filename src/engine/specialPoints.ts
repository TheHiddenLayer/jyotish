/**
 * Special points (spec docs/spec/points.md §1–§6): Indu Lagna, Bhṛgu Bindu, Yogī / Duplicate Yogī / Avayogī, Bīja and
 * Kṣetra sphuṭa, 64th navāṃśa and 22nd drekkāṇa, Puṣkara navāṃśa. W1 owner E9.
 *
 * Pure functions of the D1 sidereal longitudes. Every float expression is the spec's normative one, evaluated in the
 * order written (points §0.2 "Float determinism"): algebraically equal rewrites can flip a sign or a nakshatra at a
 * boundary and break the N-version cross-check (oracle/py/points.py).
 */
import type {
  AvayogiPoint,
  BhriguBindu,
  CalcSettings,
  InduLagna,
  InduNinth,
  KharaPoints,
  NakshatraIndex,
  NodeType,
  PointId,
  PointsResult,
  PointsSettings,
  SevenPlanetId,
  SignIndex,
  SignWithLord,
  Sphuta,
  YogiPoint,
} from '@shared/types'
import { POINT_IDS } from '@shared/types'
import { nakshatraLord } from '@shared/constants'
import type { BaseChart, ChartContext } from './chart'
import { signLord } from './dignity'
import { mod, norm, partIndex, splitLongitude } from './math'

// ---------------------------------------------------------------------------------------------------
// Shared helpers (points §0.2)
// ---------------------------------------------------------------------------------------------------

/** points §0.2: nakshatra index `floor((norm(λ) · 27) / 360)` (multiply first; jaimini-misc §0.2 canonical form). */
export function nakshatraIndex(lon: number): NakshatraIndex {
  return Math.floor((norm(lon) * 27) / 360)
}

/** points §0.3 `D9(λ)`: Parāśarī navāṃśa sign `(9s mod 12 + partIndex(d, 9)) mod 12` (vargas §2; equals the displayed D9). */
export function navamsaSignOf(lon: number): SignIndex {
  const { sign: s, deg: d } = splitLongitude(lon)
  return mod(mod(9 * s, 12) + partIndex(d, 9), 12)
}

/** points §0.3 `D3P(λ)`: Parāśarī drekkāṇa sign `(s + 4 · partIndex(d, 3)) mod 12`, whatever `vargas.d3.method` is. */
export function parashariDrekkanaSignOf(lon: number): SignIndex {
  const { sign: s, deg: d } = splitLongitude(lon)
  return mod(s + 4 * partIndex(d, 3), 12)
}

// Sign lords: `signLord` (dignity.ts, jaimini-misc §1), the single Parāśarī lord (Sc → Ma, Aq → Sa); no co-lord is ever
// used here (points §0.2). Nakshatra lords: `nakshatraLord` (VIMSHOTTARI_ORDER[n mod 9], Aśvinī → Ke).
const withLord = (sign: SignIndex): SignWithLord => ({ sign, lord: signLord(sign) })

// ---------------------------------------------------------------------------------------------------
// §1 Indu Lagna
// ---------------------------------------------------------------------------------------------------

/** points §1.1 kalās, in weekday order (Uttara Kalāmṛta ch. IV). */
export const INDU_KALA: Readonly<Record<SevenPlanetId, number>> = { Su: 30, Mo: 16, Ma: 6, Me: 8, Ju: 10, Ve: 12, Sa: 1 }

/** points §1.1 sign rule from the two signs, with the §1.4 derivation record. */
export function induFromSigns(lagnaSign: SignIndex, moonSign: SignIndex): { sign: SignIndex; derivation: InduLagna['derivation'] } {
  const ninth = (from: SignIndex): InduNinth => {
    const sign = mod(from + 8, 12)
    const lord = signLord(sign)
    return { sign, lord, kala: INDU_KALA[lord] }
  }
  const ninthFromLagna = ninth(lagnaSign)
  const ninthFromMoon = ninth(moonSign)
  const k = ninthFromLagna.kala + ninthFromMoon.kala
  let r = k % 12
  if (r === 0) r = 12 // UK is silent; PanchangBodh, AstroBix, PYJ (points §1.1, §10 D-3)
  return { sign: mod(moonSign + r - 1, 12), derivation: { ninthFromLagna, ninthFromMoon, k, r } }
}

/** points §1.1 and §1.3: the Indu Lagna sign, with its longitude at the Moon's degree (JHora convention). */
export function induLagna(lagnaLon: number, moonLon: number): InduLagna {
  const lagnaSign = splitLongitude(lagnaLon).sign
  const { sign: moonSign, deg: dMo } = splitLongitude(moonLon)
  const { sign, derivation } = induFromSigns(lagnaSign, moonSign)
  let lon = 30 * sign + dMo
  // points §1.3 [IMPL]: the float sum rounds up to the next sign only when dMo is within ~1e-14 of 30 and the Indu sign
  // lies in a higher binade than the Moon's (e.g. Moon at the float just below Ar 30°, Indu in Cn → exactly 120.0).
  if (lon >= 30 * (sign + 1)) lon = 30 * (sign + 1) - 1e-12
  return { sign, lon, ruleId: 'points.indu.kala', degreeRule: 'points.indu.moonDegree', derivation }
}

// ---------------------------------------------------------------------------------------------------
// §2 Bhṛgu Bindu
// ---------------------------------------------------------------------------------------------------

/** points §2: Rahu + half the forward arc from Rahu to the Moon (never the "nearer midpoint", §10 D-5). */
export function bhriguBindu(rahuLon: number, moonLon: number, nodeType: NodeType): BhriguBindu {
  const arc = norm(moonLon - rahuLon)
  const lon = norm(rahuLon + arc / 2)
  return { sign: splitLongitude(lon).sign, lon, ruleId: 'points.bhriguBindu.forwardArc', arc, nodeType }
}

// ---------------------------------------------------------------------------------------------------
// §3 Yogī, Duplicate Yogī, Avayogī
// ---------------------------------------------------------------------------------------------------

/** points §3.1, §3.2: Yogī point = norm((λSu + λMo) + 280/3); Yogī = its nakshatra lord; Duplicate = its sign lord. */
export function yogiPoint(sunLon: number, moonLon: number): YogiPoint {
  const lon = norm(sunLon + moonLon + 280 / 3)
  const sign = splitLongitude(lon).sign
  const nakshatra = nakshatraIndex(lon)
  return { sign, lon, nakshatra, yogiPlanet: nakshatraLord(nakshatra), duplicateYogi: signLord(sign), ruleId: 'points.yogi.plus93d20' }
}

/**
 * points §3.3: the Avayogī under `points.avayogi`. `plus186d40`: the point norm(Yogī + 560/3) and its nakshatra lord;
 * `sixthNakshatra`: the 6th nakshatra from the Yogī nakshatra (inclusive) and its lord, with no point (sign and lon
 * null). 14 ≡ 5 (mod 9), so both give the same graha.
 */
export function avayogiPoint(yogi: YogiPoint, rule: PointsSettings['avayogi']): AvayogiPoint {
  if (rule === 'sixthNakshatra') {
    const nakshatra = mod(yogi.nakshatra + 5, 27)
    return { sign: null, lon: null, nakshatra, avayogiPlanet: nakshatraLord(nakshatra), ruleId: 'points.avayogi.sixthNakshatra' }
  }
  const lon = norm(yogi.lon + 560 / 3)
  const nakshatra = nakshatraIndex(lon)
  return { sign: splitLongitude(lon).sign, lon, nakshatra, avayogiPlanet: nakshatraLord(nakshatra), ruleId: 'points.avayogi.plus186d40' }
}

// ---------------------------------------------------------------------------------------------------
// §4 Bīja and Kṣetra sphuṭa
// ---------------------------------------------------------------------------------------------------

/** points §4: Bīja sphuṭa = norm((λSu + λVe) + λJu). */
export function beejaSphuta(sunLon: number, venusLon: number, jupiterLon: number): Sphuta & { ruleId: 'points.sphuta.beeja' } {
  const lon = norm(sunLon + venusLon + jupiterLon)
  return { sign: splitLongitude(lon).sign, lon, ruleId: 'points.sphuta.beeja' }
}

/** points §4: Kṣetra sphuṭa = norm((λMo + λMa) + λJu). */
export function kshetraSphuta(moonLon: number, marsLon: number, jupiterLon: number): Sphuta & { ruleId: 'points.sphuta.kshetra' } {
  const lon = norm(moonLon + marsLon + jupiterLon)
  return { sign: splitLongitude(lon).sign, lon, ruleId: 'points.sphuta.kshetra' }
}

// ---------------------------------------------------------------------------------------------------
// §5 64th navāṃśa and 22nd drekkāṇa
// ---------------------------------------------------------------------------------------------------

/**
 * points §5 (rule `points.khara.parashari`): 64th navāṃśa = (D9 + 3) mod 12, 22nd drekkāṇa = (D3P + 7) mod 12, each
 * with its single lord. Never D9/D3 of norm(λ + 210): the float addition can cross a part boundary.
 */
export function kharaOf(lon: number): KharaPoints {
  return { navamsa64: withLord(mod(navamsaSignOf(lon) + 3, 12)), drekkana22: withLord(mod(parashariDrekkanaSignOf(lon) + 7, 12)) }
}

// ---------------------------------------------------------------------------------------------------
// §6 Puṣkara navāṃśa
// ---------------------------------------------------------------------------------------------------

/** points §6: the 0-based Puṣkara navāṃśas by element `s mod 4` (fire, earth, air, water). */
export const PUSHKARA_NAVAMSAS: readonly (readonly number[])[] = [
  [6, 8], // fire Ar Le Sg: 7th and 9th (Li, Sg navāṃśas)
  [2, 4], // earth Ta Vi Cp: 3rd and 5th (Pi, Ta)
  [5, 7], // air Ge Li Aq: 6th and 8th (Pi, Ta)
  [0, 2], // water Cn Sc Pi: 1st and 3rd (Cn, Vi)
]

/** points §6 (rule `points.pushkara.navamsa`): the navāṃśa `partIndex(d, 9)` (the displayed D9's) is a Puṣkara one. */
export function isPushkaraNavamsa(lon: number): boolean {
  const { sign: s, deg: d } = splitLongitude(lon)
  const set = PUSHKARA_NAVAMSAS[s % 4]
  if (set === undefined) throw new Error(`points: no Puṣkara set for sign ${s}`)
  return set.includes(partIndex(d, 9))
}

// ---------------------------------------------------------------------------------------------------
// Whole result (points §8)
// ---------------------------------------------------------------------------------------------------

/** points §8 `PointsResult` from the D1 longitudes of the Lagna and the nine grahas (points §0.3). */
export function computePoints(pointLons: Readonly<Record<PointId, number>>, settings: CalcSettings): PointsResult {
  const l = pointLons
  const yogi = yogiPoint(l.Su, l.Mo)
  const pushkara = {} as Record<PointId, boolean>
  for (const p of POINT_IDS) pushkara[p] = isPushkaraNavamsa(l[p])
  return {
    indu: induLagna(l.As, l.Mo),
    bhriguBindu: bhriguBindu(l.Ra, l.Mo, settings.core.nodes.type),
    yogi,
    avayogi: avayogiPoint(yogi, settings.points.avayogi),
    beeja: beejaSphuta(l.Su, l.Ve, l.Ju),
    kshetra: kshetraSphuta(l.Mo, l.Ma, l.Ju),
    khara: { ruleId: 'points.khara.parashari', As: kharaOf(l.As), Mo: kharaOf(l.Mo) },
    pushkara,
  }
}

/** `ChartResult.points` (points §8): always computed, from the chart's own longitudes and settings. */
export function chartPoints(ctx: ChartContext, _chart: BaseChart): PointsResult {
  return computePoints(ctx.pointLons, ctx.settings)
}
