/**
 * Jaimini and miscellaneous point calculations (spec jaimini-misc §5–§10):
 * - §5  Jaimini rasi drishti (sign aspects)
 * - §6  Chara karakas (8 / 7 schemes, tie rules)
 * - §7  Arudha padas A1..A12 with the BPHS 29.4-5 exceptions, co-lord resolution for Sc/Aq, Upapada
 * - §8  Special lagnas: Bhava, Hora, Ghati, Varnada, Sree, Pranapada
 * - §9  Upagrahas: Sun-based (aprakasha) and time-based (Gulika, Mandi, Kaala, Mrityu, Ardhaprahara, Yamaghantaka)
 * - §10 Nakshatra / pada / navamsa and Tara bala
 *
 * Every function in the "pure" sections is a deterministic function of its arguments (no Swiss Ephemeris).
 * The `compute*` wrappers at the end fetch sunrise / ascendant instants from `./ephemeris`.
 *
 * UNVERIFIED items (jaimini-misc §15) are flagged in comments with "UNVERIFIED" and, when a non-default
 * UNVERIFIED/DISPUTED setting is active, by `jaiminiSettingWarnings`.
 */
import type {
  ArudhaPada,
  ArudhasResult,
  CalcSettings,
  ChartWarning,
  CoLordResolution,
  GeoPosition,
  JaiminiSettings,
  KarakaAssignment,
  KarakaCode,
  KarakasResult,
  PlanetId,
  SevenPlanetId,
  SignIndex,
  SpecialLagnasResult,
  TaraInfo,
  TaraName,
  TimeUpagraha,
  UpagrahasResult,
} from '@shared/types'
import { PLANET_IDS } from '@shared/types'
import { SIGN_LORD, VARA_LORDS } from '@shared/constants'
import { degInSign, isOddSignIndex, kthSign, mod, nakshatraOf, norm, signedDiff, signIndex } from './math'
import { exaltationSign } from './dignity'
import { hinduDayAt, lagnaAndMc, siderealPosition } from './ephemeris'

// ---------------------------------------------------------------------------------------------------
// Errors
// ---------------------------------------------------------------------------------------------------

/** Internal invariant failure in this module (maps to EngineErrorCode 'INTERNAL'). */
export class JaiminiError extends Error {
  readonly code = 'INTERNAL' as const
  constructor(message: string) {
    super(message)
    this.name = 'JaiminiError'
  }
}

function assertSign(s: number, what: string): void {
  if (!Number.isInteger(s) || s < 0 || s > 11) throw new RangeError(`${what}: sign index ${s} not in 0..11`)
}

function assertFinite(x: number, what: string): void {
  if (!Number.isFinite(x)) throw new RangeError(`${what}: non-finite value ${x}`)
}

// ---------------------------------------------------------------------------------------------------
// §5 Jaimini rasi drishti — spec jaimini-misc §5, BPHS 8.1-3 (graha in a rasi aspects as the rasi, BPHS 8.4-5)
// ---------------------------------------------------------------------------------------------------

/**
 * Signs aspected by sign `s` (jaimini-misc §5, BPHS 8.1-3). Ascending sign order.
 * movable: the 3 fixed signs except the adjacent (next) one; fixed: the 3 movable signs except the adjacent
 * (previous) one; dual: the other 3 dual signs. A sign never aspects itself.
 */
export function rasiAspects(s: SignIndex): SignIndex[] {
  assertSign(s, 'rasiAspects')
  const m = s % 3 // spec jaimini-misc §0.2 modality: 0 movable, 1 fixed, 2 dual
  const out: SignIndex[] = []
  for (let t = 0; t < 12; t++) {
    if (m === 0 && t % 3 === 1 && t !== mod(s + 1, 12)) out.push(t) // spec §5: skip adjacent fixed (s+1)
    else if (m === 1 && t % 3 === 0 && t !== mod(s - 1, 12)) out.push(t) // spec §5: skip adjacent movable (s−1)
    else if (m === 2 && t % 3 === 2 && t !== s) out.push(t) // spec §5: the other three duals
  }
  return out
}

/** The complete 12-row rasi drishti table (jaimini-misc §5 / T-RD). */
export function rasiAspectTable(): SignIndex[][] {
  return Array.from({ length: 12 }, (_, s) => rasiAspects(s))
}

/** True if sign `from` rasi-aspects sign `to` (jaimini-misc §5; symmetric relation). */
export function signAspects(from: SignIndex, to: SignIndex): boolean {
  assertSign(to, 'signAspects')
  return rasiAspects(from).includes(to)
}

/** grahaRasiAspects(p, t) = t ∈ rasiAspects(sign(p)) (jaimini-misc §5; BPHS 8.1-3 last sentence). */
export function grahaRasiAspects(planetLon: number, targetSign: SignIndex): boolean {
  return signAspects(signIndex(planetLon), targetSign)
}

// ---------------------------------------------------------------------------------------------------
// §6 Chara karakas — spec jaimini-misc §6.1, BPHS 32.1-17, PVR §8.2
// ---------------------------------------------------------------------------------------------------

/** Karaka names in order per `karaka.scheme` (jaimini-misc §6.1). */
export function karakaNames(scheme: JaiminiSettings['karaka']['scheme']): KarakaCode[] {
  switch (scheme) {
    case 'eight': // BPHS 32.13-17, PVR §8.2 (default)
      return ['AK', 'AmK', 'BK', 'MK', 'PiK', 'PK', 'GK', 'DK']
    case 'sevenNoPitri': // B.V. Raman attribution — UNVERIFIED (jaimini-misc §6.1, §15 item 4)
      return ['AK', 'AmK', 'BK', 'MK', 'PK', 'GK', 'DK']
    case 'sevenMatruPutraSame': // BPHS 32.13-17 "some consider MK and PK identical" — scheme use UNVERIFIED
      return ['AK', 'AmK', 'BK', 'MK/PK', 'PiK', 'GK', 'DK']
  }
}

/** Karaka participants for a scheme: Su..Sa, plus Ra under `eight`. Ketu never participates (jaimini-misc §6.1). */
export function karakaParticipants(scheme: JaiminiSettings['karaka']['scheme']): PlanetId[] {
  const seven: PlanetId[] = ['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa']
  return scheme === 'eight' ? [...seven, 'Ra'] : seven
}

/**
 * Advancement used for karaka ranking (jaimini-misc §6.1, BPHS 32.3-8): degInSign(λ) for Su..Sa;
 * Rahu 30 − degInSign(λ) ("deduct his longitude in that particular Rasi from 30"), so Rahu at 0° of a sign → 30.
 */
export function karakaAdvancement(p: PlanetId, lon: number): number {
  const d = degInSign(lon)
  return p === 'Ra' ? 30 - d : d
}

/**
 * Assign chara karakas from advancements (jaimini-misc §6.1 algorithm).
 * Ties (equal advancement, or equal whole arcseconds under `tiePrecision = arcsecond`) share one karaka and the
 * following |G|−1 karaka names are vacant (BPHS 32.13-17; PVR §8.2 "the next karakatwa will have no ruler").
 */
export function karakasFromAdvancement(
  advancement: Partial<Record<PlanetId, number>>,
  scheme: JaiminiSettings['karaka']['scheme'],
  tiePrecision: JaiminiSettings['karaka']['tiePrecision'],
): KarakasResult {
  const names = karakaNames(scheme)
  const parts = karakaParticipants(scheme)
  const items = parts.map((p) => {
    const a = advancement[p]
    if (a === undefined) throw new RangeError(`karakas: missing advancement for ${p}`)
    assertFinite(a, `karakas(${p})`)
    // spec §6.1: arcsecond → compare floor(adv·3600) (BPHS 32.3-8 deg/min/sec comparison); full → float64
    const key = tiePrecision === 'arcsecond' ? Math.floor(a * 3600) : a
    return { p, a, key }
  })
  // Sort by key descending; equal keys keep canonical planet order (stable sort).
  items.sort((x, y) => y.key - x.key)

  const byName: PlanetId[][] = names.map(() => [])
  const byPlanet: Partial<Record<PlanetId, KarakaCode>> = {}
  let slot = 0
  let i = 0
  while (i < items.length) {
    let j = i
    while (j < items.length && items[j]?.key === items[i]?.key) j++
    const group = items.slice(i, j)
    const name = names[slot]
    for (const g of group) {
      if (name !== undefined) {
        byName[slot]?.push(g.p)
        byPlanet[g.p] = name
      }
    }
    slot += group.length // spec §6.1: the next |G|−1 names stay vacant ("use sthira karaka")
    i = j
  }

  const advOf = new Map(items.map((x) => [x.p, x.a]))
  const assignments: KarakaAssignment[] = []
  names.forEach((karaka, k) => {
    const ps = byName[k] ?? []
    if (ps.length === 0) assignments.push({ karaka, planet: null, advancement: null })
    for (const p of ps) assignments.push({ karaka, planet: p, advancement: advOf.get(p) ?? null })
  })
  return { scheme, assignments, byPlanet }
}

/**
 * Chara karakas from sidereal longitudes (jaimini-misc §6.1). Rahu's longitude must already follow
 * `core.nodes.type` (mean/true) — the node type can change the AK (test C-C).
 */
export function charaKarakas(lons: Partial<Record<PlanetId, number>>, settings: CalcSettings): KarakasResult {
  const { scheme, tiePrecision } = settings.jaimini.karaka
  const adv: Partial<Record<PlanetId, number>> = {}
  for (const p of karakaParticipants(scheme)) {
    const l = lons[p]
    if (l === undefined) throw new RangeError(`karakas: missing longitude for ${p}`)
    adv[p] = karakaAdvancement(p, l)
  }
  return karakasFromAdvancement(adv, scheme, tiePrecision)
}

// ---------------------------------------------------------------------------------------------------
// §7 Arudha padas — spec jaimini-misc §7, BPHS 29.1-7, BPHS 30.1-6, PVR §9.2, PVR §15.5.1
// ---------------------------------------------------------------------------------------------------

/**
 * One pada from the house sign H and the sign of its lord (jaimini-misc §7.1).
 * Count from H to the lord, the same count again from the lord (zodiacal, PVR §9.2 step 3).
 * BPHS 29.4-5 / PVR §9.2 step 5: if the pada falls in H or the 7th from H, take the 10th from it.
 */
export function arudhaFromLordSign(
  houseSign: SignIndex,
  lordSign: SignIndex,
  exceptions: JaiminiSettings['arudha']['exceptions'],
): { sign: SignIndex; exceptionApplied: boolean } {
  assertSign(houseSign, 'arudha house sign')
  assertSign(lordSign, 'arudha lord sign')
  const c = mod(lordSign - houseSign, 12) // spec §7.1: count − 1
  const a = mod(lordSign + c, 12)
  if (exceptions === 'bphs' && (a === houseSign || a === mod(houseSign + 6, 12))) {
    return { sign: mod(a + 9, 12), exceptionApplied: true } // spec §7.1: 10th from A (BPHS 29.4-5)
  }
  return { sign: a, exceptionApplied: false } // 'none': pure counting (UNVERIFIED which authors)
}

/** Modality strength for co-lord rule 4 (jaimini-misc §7.3): dual > fixed > movable. */
function modalityRank(s: SignIndex): number {
  const m = s % 3 // 0 movable, 1 fixed, 2 dual
  return m === 2 ? 3 : m === 1 ? 2 : 1
}

/** Two signs conjoined (same sign) or rasi-aspecting (jaimini-misc §7.3 rule 2 uses §5). */
function conjoinedOrAspects(a: SignIndex, b: SignIndex): boolean {
  return a === b || signAspects(a, b)
}

/**
 * Resolve the lord of Scorpio (7) / Aquarius (10) for arudhas (jaimini-misc §7.3).
 * `parashariSingle`: Ma / Sa. `pvrStrength` (default; BPHS 29.6-7 "consider the stronger", procedure PVR §15.5.1):
 * rules 0..5 in order, first decisive wins; final fallback the Parashari single lord ([IMPL]).
 */
export function resolveCoLord(
  sign: 7 | 10,
  lons: Record<PlanetId, number>,
  settings: CalcSettings,
): CoLordResolution {
  const single: PlanetId = sign === 7 ? 'Ma' : 'Sa' // spec §7.3 parashariSingle; §1 single Parashari lord
  const co: PlanetId = sign === 7 ? 'Ke' : 'Ra' // spec §1 co-lords (PVR §9.2 step 2; BPHS 47.34-39½)
  if (settings.jaimini.arudha.coLord === 'parashariSingle') {
    return { sign, lord: single, candidates: [single, co], rule: 'parashariSingle' }
  }
  const sgn = (p: PlanetId): SignIndex => signIndex(lons[p])
  const cand: [PlanetId, PlanetId] = [single, co]
  const result = (lord: PlanetId, rule: CoLordResolution['rule']): CoLordResolution => ({
    sign,
    lord,
    candidates: cand,
    rule,
  })
  /** Compare scores: returns the winner or null on a tie. */
  const decide = (sa: number, sb: number): PlanetId | null => (sa > sb ? single : sb > sa ? co : null)

  // Rule 0 (basic rule): exactly one co-lord in the sign itself → take the OTHER one. Both → continue ([IMPL]).
  const inA = sgn(single) === sign
  const inB = sgn(co) === sign
  if (inA !== inB) return result(inA ? co : single, 0)

  // Rule 1: conjoined with more planets (other grahas Su..Ke in the same sign, excluding itself).
  // Counting the nodes as "planets" is [IMPL], UNVERIFIED (jaimini-misc §15 item 10).
  const conj = (p: PlanetId): number => PLANET_IDS.filter((q) => q !== p && sgn(q) === sgn(p)).length
  let w = decide(conj(single), conj(co))
  if (w !== null) return result(w, 1)

  // Rule 2: conjoined with / rasi-aspected by more of {Ju, Me, own dispositor}; each item counts at most once.
  // Dispositor = single Parashari lord of the candidate's sign ([IMPL]); self-dispositor counts as satisfied
  // ([IMPL], UNVERIFIED §15 item 10).
  const r2 = (p: PlanetId): number => {
    const ps = sgn(p)
    const disp = SIGN_LORD[ps]
    if (disp === undefined) throw new JaiminiError(`no lord for sign ${ps}`)
    let n = 0
    for (const q of ['Ju', 'Me', disp] as PlanetId[]) {
      if (q === p || conjoinedOrAspects(sgn(q), ps)) n++
    }
    return n
  }
  w = decide(r2(single), r2(co))
  if (w !== null) return result(w, 2)

  // Rule 3: an exalted co-lord beats a non-exalted one (sign-level, §2.3/§2.4 with dignity.nodeScheme).
  // Sign-level exaltation from dignity.ts (BPHS 3.49-50 for Ma/Sa; §2.3 node table for Ra/Ke).
  const ex = (p: PlanetId): number => (exaltationSign(p, settings) === sgn(p) ? 1 : 0)
  w = decide(ex(single), ex(co))
  if (w !== null) return result(w, 3)

  // Rule 4: stronger sign by modality: dual > fixed > movable.
  w = decide(modalityRank(sgn(single)), modalityRank(sgn(co)))
  if (w !== null) return result(w, 4)

  // Rule 5 (arudhas): greater advancement in its sign; Rahu/Ketu measured from the end of the sign (30 − d).
  const adv = (p: PlanetId): number => {
    const d = degInSign(lons[p])
    return p === 'Ra' || p === 'Ke' ? 30 - d : d
  }
  w = decide(adv(single), adv(co))
  if (w !== null) return result(w, 5)

  // Still equal: [IMPL] take the Parashari single lord (Ma / Sa).
  return result(single, 'fallback')
}

/**
 * Arudha padas A1..A12 and Upapada for the whole-sign chart with lagna sign `lagnaSign`
 * (jaimini-misc §7.1; BPHS 29.1-5; PVR §9.2). `lons` are the longitudes of the chart being used (D1 by default;
 * for a varga pass sign·30 + in-varga degrees). Sc/Aq lords per `arudha.coLord` (§7.3).
 */
export function arudhaPadas(lagnaSign: SignIndex, lons: Record<PlanetId, number>, settings: CalcSettings): ArudhasResult {
  assertSign(lagnaSign, 'arudhaPadas lagna')
  const ex = settings.jaimini.arudha.exceptions
  const sc = resolveCoLord(7, lons, settings)
  const aq = resolveCoLord(10, lons, settings)
  const lordFor = (h: SignIndex): PlanetId => {
    if (h === 7) return sc.lord // spec §7.3
    if (h === 10) return aq.lord
    const l = SIGN_LORD[h] // spec §1 single Parashari lord
    if (l === undefined) throw new JaiminiError(`no lord for sign ${h}`)
    return l
  }
  const padas: ArudhaPada[] = []
  for (let n = 1; n <= 12; n++) {
    const H = kthSign(lagnaSign, n) // spec §7.1 houseSign(n) = (sign(Asc) + n − 1) mod 12
    const lord = lordFor(H)
    const { sign, exceptionApplied } = arudhaFromLordSign(H, signIndex(lons[lord]), ex)
    padas.push({ house: n, sign, lordUsed: lord, exceptionApplied })
  }
  const pad = (n: number): SignIndex => {
    const p = padas[n - 1]
    if (p === undefined) throw new JaiminiError(`missing pada A${n}`)
    return p.sign
  }
  // spec §7 arudha.upapadaHouse: twelfth (default; BPHS 30 note, PVR §9.2) | byLagnaParity (A2 for an even
  // lagna — BPHS 30.1-6 translator's note, UNVERIFIED primary). The 29.4-5 exceptions apply under both.
  const ulHouse: 2 | 12 =
    settings.jaimini.arudha.upapadaHouse === 'byLagnaParity' && !isOddSignIndex(lagnaSign) ? 2 : 12
  return { padas, al: pad(1), ul: pad(ulHouse), ulHouse, coLords: { scorpio: sc, aquarius: aq } }
}

// ---------------------------------------------------------------------------------------------------
// §8 Special lagnas — spec jaimini-misc §8, BPHS 5.2-13½, BPHS 3.71-74, PVR §5.2-5.7
// ---------------------------------------------------------------------------------------------------

/**
 * Ghatis elapsed since sunrise (jaimini-misc §8 `specialLagna.ghatiUnit`):
 * civil24min (default, PVR §5.2-5.4): G = Δmin / 24; vedicDay (UNVERIFIED): G = (t − t_sr) / ((t_nsr − t_sr)/60).
 */
export function ghatisSince(
  jdBirth: number,
  sunrise: number,
  nextSunrise: number | null,
  unit: JaiminiSettings['specialLagna']['ghatiUnit'],
): number | null {
  if (unit === 'civil24min') return ((jdBirth - sunrise) * 1440) / 24
  if (nextSunrise === null) return null
  return (jdBirth - sunrise) / ((nextSunrise - sunrise) / 60)
}

/** Bhava lagna: BL = norm(S0 + 6·G) — 1 sign per 5 ghatis (BPHS 5.2-3; PVR §5.2). */
export function bhavaLagna(sunAtSunrise: number, ghatis: number): number {
  return norm(sunAtSunrise + 6 * ghatis)
}

/** Hora lagna: HL = norm(S0 + 12·G) — 1 sign per 2.5 ghatis (BPHS 5.4-5; PVR §5.3). */
export function horaLagna(sunAtSunrise: number, ghatis: number): number {
  return norm(sunAtSunrise + 12 * ghatis)
}

/** Ghati lagna: GL = norm(S0 + 30·G) — 1 sign per ghati (BPHS 5.6-8; PVR §5.4). */
export function ghatiLagna(sunAtSunrise: number, ghatis: number): number {
  return norm(sunAtSunrise + 30 * ghatis)
}

/** Varnada count: odd sign counted from Aries, even sign counted backward from Pisces; always odd (§8.4). */
export function varnadaCount(s: SignIndex): number {
  assertSign(s, 'varnadaCount')
  return isOddSignIndex(s) ? s + 1 : 12 - s // spec §8.4 cnt(s)
}

/**
 * Varnada lagna sign (jaimini-misc §8.4, BPHS 5.10-13½). DISPUTED: `varnada.finalCountBy` (default lagnaParity —
 * B.V. Raman / Sanjay Rath via secondary sources, UNVERIFIED; alt resultParity = literal Sharma reading).
 * `varnada.addSubBy` default signParity (BPHS-Skt 5.13 gloss); alt countParity always adds.
 * Also usable for the Varnada of other bhavas (BPHS 5.21-24; [IMPL], UNVERIFIED) by passing the n-th signs.
 */
export function varnadaSign(lagnaSign: SignIndex, horaLagnaSign: SignIndex, settings: CalcSettings): SignIndex {
  const { addSubBy, finalCountBy } = settings.jaimini.varnada
  const a = varnadaCount(lagnaSign)
  const b = varnadaCount(horaLagnaSign)
  const same =
    addSubBy === 'signParity' ? isOddSignIndex(lagnaSign) === isOddSignIndex(horaLagnaSign) : a % 2 === b % 2
  let r = same ? a + b : Math.abs(a - b)
  r = r % 12 // spec §8.4 [IMPL] reduction; zero (incl. zero difference) → 12 (UNVERIFIED)
  if (r === 0) r = 12
  const oddDir = finalCountBy === 'resultParity' ? r % 2 === 1 : isOddSignIndex(lagnaSign)
  return oddDir ? r - 1 : mod(12 - r, 12) // count r from Aries forward, or from Pisces backward
}

/**
 * Sree lagna (PVR §5.7; no BPHS verse — UNVERIFIED classically): fraction of the Moon's nakshatra elapsed,
 * f = λ·27/360 − floor(λ·27/360) (multiply first, §0.2), SL = norm(Asc + 360·f).
 */
export function sreeLagna(moonLon: number, ascLon: number): number {
  const x = norm(moonLon)
  const k = (x * 27) / 360
  const f = k - Math.floor(k)
  return norm(ascLon + 360 * f)
}

/**
 * Pranapada (BPHS 3.71-74; BPHS-Skt 3.72): vighatis since sunrise / 15 = signs, i.e. 2V degrees, added to the Sun;
 * +240° if the Sun is in a fixed sign, +120° if dual, 0 if movable. V = 60·G (= 2.5·Δmin under civil24min).
 */
export function pranapada(sunLon: number, ghatis: number): number {
  const V = 60 * ghatis // vighatis
  const adv = 2 * V // V/15 signs = 2V degrees
  const m = signIndex(sunLon) % 3
  const extra = m === 0 ? 0 : m === 1 ? 240 : 120 // spec §8.6 {movable:0, fixed:240, dual:120}
  return norm(sunLon + adv + extra)
}

/** Inputs for special lagnas (time inputs given directly; jaimini-misc §8 common inputs). */
export interface SpecialLagnaInputs {
  jdBirth: number
  /** t_sr: the most recent sunrise ≤ t_birth (null = polar). */
  sunrise: number | null
  /** Next sunrise after t_sr (needed only for ghatiUnit vedicDay). */
  nextSunrise: number | null
  /** S0: sidereal Sun at t_sr (null when sunrise is null). */
  sunAtSunrise: number | null
  /** Sidereal Sun at birth. */
  sunAtBirth: number
  ascLon: number
  moonLon: number
}

/**
 * All special lagnas from given inputs (jaimini-misc §8). Sunrise-dependent values are null (with a
 * SUNRISE_POLAR warning) when sunrise is undefined; Sree lagna never depends on sunrise.
 */
export function specialLagnasFromInputs(
  inp: SpecialLagnaInputs,
  settings: CalcSettings,
  warnings: ChartWarning[] = [],
): SpecialLagnasResult {
  const sree = sreeLagna(inp.moonLon, inp.ascLon)
  const empty: SpecialLagnasResult = {
    sunriseJdUt: inp.sunrise,
    elapsedMinutes: null,
    ghatis: null,
    bhava: null,
    hora: null,
    ghati: null,
    varnadaSign: null,
    sree,
    pranapada: null,
  }
  if (inp.sunrise === null || inp.sunAtSunrise === null) {
    warnings.push(polarWarning('special lagnas (BL, HL, GL, Varnada, Pranapada)', 'jaimini-misc §8'))
    return empty
  }
  if (inp.jdBirth < inp.sunrise) throw new RangeError('special lagnas: birth precedes the given sunrise')
  const elapsedMinutes = (inp.jdBirth - inp.sunrise) * 1440 // spec §8 Δmin
  const G = ghatisSince(inp.jdBirth, inp.sunrise, inp.nextSunrise, settings.jaimini.specialLagna.ghatiUnit)
  if (G === null) {
    warnings.push(polarWarning('special lagnas (vedicDay ghati: next sunrise undefined)', 'jaimini-misc §8'))
    return { ...empty, elapsedMinutes }
  }
  const S0 = inp.sunAtSunrise
  const hora = horaLagna(S0, G)
  // spec §8.6 pranapada.sunAt: birth (default) | sunrise (UNVERIFIED)
  const ppSun = settings.jaimini.pranapada.sunAt === 'birth' ? inp.sunAtBirth : S0
  return {
    sunriseJdUt: inp.sunrise,
    elapsedMinutes,
    ghatis: G,
    bhava: bhavaLagna(S0, G),
    hora,
    ghati: ghatiLagna(S0, G),
    varnadaSign: varnadaSign(signIndex(inp.ascLon), signIndex(hora), settings),
    sree,
    pranapada: pranapada(ppSun, G),
  }
}

// ---------------------------------------------------------------------------------------------------
// §9 Upagrahas — spec jaimini-misc §9, BPHS 3.61-70, PVR §4.3 / Tables 9-10
// ---------------------------------------------------------------------------------------------------

/** Sun-based aprakasha grahas (jaimini-misc §9.1, BPHS 3.61-64, PVR Table 9). */
export interface SunUpagrahas {
  dhuma: number
  vyatipata: number
  parivesha: number
  indrachapa: number
  upaketu: number
}

/**
 * The BPHS 3.61-64 chain, computed as written. Self-check (spec §9.1): Upaketu = Sun − 30° to 1e-9°.
 */
export function sunUpagrahas(sunLon: number): SunUpagrahas {
  const dhuma = norm(sunLon + (133 + 1 / 3)) // + 4 signs 13°20′
  const vyatipata = norm(360 - dhuma) // 12 signs − Dhuma
  const parivesha = norm(vyatipata + 180) // Vyatipata + 6 signs
  const indrachapa = norm(360 - parivesha) // 12 signs − Parivesha
  const upaketu = norm(indrachapa + (16 + 2 / 3)) // Chapa + 16°40′
  if (!(Math.abs(signedDiff(upaketu, norm(sunLon - 30))) < 1e-9)) {
    throw new JaiminiError(`upaketu self-check failed: ${upaketu} vs Sun − 30 = ${norm(sunLon - 30)}`)
  }
  return { dhuma, vyatipata, parivesha, indrachapa, upaketu }
}

/**
 * Lords of the 8 portions of the day or night (jaimini-misc §9.2, BPHS 3.66-69; PVR Table 10).
 * Day: start from the weekday lord. Night: start from the 5th weekday lord counted from the day's lord.
 * `null` = the lord-less portion: 8th (bphsEighth, default) or right after Saturn (afterSaturn, PVR).
 */
export function portionLords(
  weekday: number,
  night: boolean,
  scheme: JaiminiSettings['upagraha']['portionLordless'],
): (SevenPlanetId | null)[] {
  if (!Number.isInteger(weekday) || weekday < 0 || weekday > 6) throw new RangeError(`weekday ${weekday} not in 0..6`)
  const first = mod(weekday + (night ? 4 : 0), 7) // spec §9.2 firstLord = WEEK[(w + (night ? 4 : 0)) mod 7]
  const seq: SevenPlanetId[] = []
  for (let i = 0; i < 7; i++) {
    const l = VARA_LORDS[mod(first + i, 7)]
    if (l === undefined) throw new JaiminiError('unreachable: weekday lord')
    seq.push(l)
  }
  if (scheme === 'bphsEighth') return [...seq, null] // BPHS 3.66-69 "The eighth portion is Lord-less"
  const k = seq.indexOf('Sa') // PVR §4.3 / Table 10: lord-less part immediately after Saturn's part
  return [...seq.slice(0, k + 1), null, ...seq.slice(k + 1)]
}

/** Inputs for the time-based upagrahas (jaimini-misc §9.2). */
export interface UpagrahaDay {
  /** Sunrise starting the Vedic day containing t_birth. */
  sunrise: number
  /** Sunset of that day. */
  sunset: number
  /** Next sunrise. */
  nextSunrise: number
  /** Weekday of the Vedic day (Sun = 0), i.e. of the civil date of the local sunrise (astro-core §6.2). */
  weekday: number
}

export type TimeUpagrahaKey = 'gulika' | 'mandi' | 'kaala' | 'mrityu' | 'ardhaprahara' | 'yamaghantaka'

/** Portion lord of each time-based upagraha (jaimini-misc §9.2-9.3, BPHS 3.66-69). */
export const TIME_UPAGRAHA_LORD: Readonly<Record<TimeUpagrahaKey, SevenPlanetId>> = {
  gulika: 'Sa',
  mandi: 'Sa',
  kaala: 'Su',
  mrityu: 'Ma',
  ardhaprahara: 'Me',
  yamaghantaka: 'Ju',
}

/** Rising instant of an upagraha (jaimini-misc §9.2-9.3); `end` is start + part exactly. */
export function upagrahaInstant(
  jdBirth: number,
  day: UpagrahaDay,
  key: TimeUpagrahaKey,
  settings: CalcSettings,
): { instantJdUt: number; portion: number; night: boolean } {
  const u = settings.jaimini.upagraha
  if (!(day.sunrise <= jdBirth && jdBirth < day.nextSunrise)) {
    throw new RangeError('upagrahas: birth is outside the given Vedic day [sunrise, nextSunrise)')
  }
  if (!(day.sunrise < day.sunset && day.sunset < day.nextSunrise)) {
    throw new RangeError('upagrahas: inconsistent sunrise/sunset/next sunrise')
  }
  const night = jdBirth >= day.sunset // spec §9.2 night = t_birth ≥ t_ss
  const [start, end] = night ? [day.sunset, day.nextSunrise] : [day.sunrise, day.sunset]
  const part = (end - start) / 8
  const lords = portionLords(day.weekday, night, u.portionLordless)
  const k = lords.indexOf(TIME_UPAGRAHA_LORD[key])
  if (k < 0) throw new JaiminiError(`no portion for ${key}`)
  // spec §9.3 points: Gulika (BPHS 3.70 start), Mandi (PVR §4.3 start), others kalaVelaPoint (PVR §4.3 middle)
  const point = key === 'gulika' ? u.gulikaPoint : key === 'mandi' ? u.mandiPoint : u.kalaVelaPoint
  const ps = start + k * part
  const t = point === 'start' ? ps : point === 'middle' ? ps + part / 2 : ps + part
  return { instantJdUt: t, portion: k + 1, night }
}

/**
 * Time-based upagrahas (jaimini-misc §9.3): each is the sidereal ascendant at the instant inside its lord's
 * portion. `ascendantAt(jd)` must be the same ascendant function and place as the natal lagna.
 */
export function timeUpagrahas(
  jdBirth: number,
  day: UpagrahaDay,
  ascendantAt: (jdUt: number) => number,
  settings: CalcSettings,
): Record<TimeUpagrahaKey, TimeUpagraha> {
  const keys: TimeUpagrahaKey[] = ['gulika', 'mandi', 'kaala', 'mrityu', 'ardhaprahara', 'yamaghantaka']
  const out = {} as Record<TimeUpagrahaKey, TimeUpagraha>
  for (const key of keys) {
    const { instantJdUt, portion, night } = upagrahaInstant(jdBirth, day, key, settings)
    out[key] = { lon: norm(ascendantAt(instantJdUt)), instantJdUt, portion, night }
  }
  return out
}

// ---------------------------------------------------------------------------------------------------
// §10 Nakshatra / pada / navamsa and Tara bala — spec jaimini-misc §10, BPHS 3.4-6
// ---------------------------------------------------------------------------------------------------

/**
 * Nakshatra, pada and the navamsa sign of that pada (jaimini-misc §10.1): q = floor(λ·108/360) (multiply first,
 * §0.2), nak = floor(q/4), pada = q mod 4 + 1, navamsaSign = q mod 12.
 */
export function nakshatraPadaNavamsa(lon: number): { nakshatra: number; pada: number; padaIndex: number; navamsaSign: SignIndex } {
  const n = nakshatraOf(lon)
  return { nakshatra: n.index, pada: n.pada, padaIndex: n.padaIndex, navamsaSign: n.padaIndex % 12 }
}

/** Tara names r = 1..9 (jaimini-misc §10.2; classical verse UNVERIFIED). */
export const TARA_NAMES: readonly TaraName[] = [
  'Janma',
  'Sampat',
  'Vipat',
  'Kshema',
  'Pratyari',
  'Sadhana',
  'Naidhana',
  'Mitra',
  'ParamaMitra',
]

/**
 * Tara bala (jaimini-misc §10.2): c = ((target − janma) mod 27) + 1, r = ((c − 1) mod 9) + 1.
 * Indices are 0-based nakshatra indices (Ashvini = 0).
 */
export function taraOf(janmaNakshatra: number, targetNakshatra: number): TaraInfo {
  for (const [v, w] of [
    [janmaNakshatra, 'janma'],
    [targetNakshatra, 'target'],
  ] as const) {
    if (!Number.isInteger(v) || v < 0 || v > 26) throw new RangeError(`tara: ${w} nakshatra ${v} not in 0..26`)
  }
  const count = mod(targetNakshatra - janmaNakshatra, 27) + 1
  const tara = mod(count - 1, 9) + 1
  const name = TARA_NAMES[tara - 1]
  if (name === undefined) throw new JaiminiError('unreachable: tara name')
  return { count, tara, name }
}

/** Tara of every graha's nakshatra counted from the Moon's (janma) nakshatra (jaimini-misc §10.2). */
export function taras(lons: Record<PlanetId, number>): Record<PlanetId, TaraInfo> {
  const janma = nakshatraOf(lons.Mo).index
  const out = {} as Record<PlanetId, TaraInfo>
  for (const p of PLANET_IDS) out[p] = taraOf(janma, nakshatraOf(lons[p]).index)
  return out
}

// ---------------------------------------------------------------------------------------------------
// Warnings
// ---------------------------------------------------------------------------------------------------

function polarWarning(what: string, source: string): ChartWarning {
  return {
    code: 'SUNRISE_POLAR',
    severity: 'warning',
    message: `No sunrise/sunset at this place and date: ${what} are undefined (not extrapolated).`,
    source,
  }
}

/**
 * Warnings for non-default settings of this module that are UNVERIFIED or DISPUTED (jaimini-misc §15).
 * Default settings produce no warnings.
 */
export function jaiminiSettingWarnings(settings: CalcSettings): ChartWarning[] {
  const j = settings.jaimini
  const w: ChartWarning[] = []
  const add = (message: string, source: string): void => {
    w.push({ code: 'UNVERIFIED_RULE', severity: 'info', message, source })
  }
  if (j.karaka.scheme === 'sevenNoPitri') add('Chara karaka scheme sevenNoPitri (B.V. Raman attribution) is UNVERIFIED.', 'jaimini-misc §6.1, §15.4')
  if (j.karaka.scheme === 'sevenMatruPutraSame') add('Chara karaka scheme sevenMatruPutraSame is an UNVERIFIED interpretation of BPHS 32.13-17.', 'jaimini-misc §6.1')
  if (j.arudha.exceptions === 'none') add('Arudha exceptions disabled (pure counting): attribution UNVERIFIED.', 'jaimini-misc §7.1')
  if (j.arudha.upapadaHouse === 'byLagnaParity') add('Upapada by lagna parity is known only through the BPHS 30 translator note (UNVERIFIED).', 'jaimini-misc §7, §15.12')
  if (j.specialLagna.ghatiUnit === 'vedicDay') add('Ghati unit vedicDay is UNVERIFIED as any software option.', 'jaimini-misc §8')
  if (j.varnada.finalCountBy === 'resultParity') add('Varnada final count by result parity (literal reading, DISPUTED) always yields an odd sign.', 'jaimini-misc §8.4, §15.5')
  if (j.varnada.addSubBy === 'countParity') add('Varnada add/subtract by count parity always adds (DISPUTED reading).', 'jaimini-misc §8.4, §15.5')
  if (j.pranapada.sunAt === 'sunrise') add('Pranapada with the Sun at sunrise is UNVERIFIED.', 'jaimini-misc §8.6, §15.7')
  if (j.upagraha.mandiPoint !== 'start') add(`Mandi at ${j.upagraha.mandiPoint} of Saturn's part is UNVERIFIED.`, 'jaimini-misc §9.3, §15.8')
  return w
}

// ---------------------------------------------------------------------------------------------------
// Chart-level wrappers (use ./ephemeris for sunrise, Sun at sunrise and the ascendant)
// ---------------------------------------------------------------------------------------------------

/** Sunrise/sunset/next sunrise and vara of the Vedic day containing an instant (astro-core §6.2). */
export interface VedicDay {
  sunrise: number | null
  sunset: number | null
  nextSunrise: number | null
  vara: number | null
}

/** Vedic day containing jdUt via `hinduDayAt` (sunrise per `core.sunrise.definition`). */
export function vedicDayAt(jdUt: number, geo: GeoPosition, settings: CalcSettings): VedicDay {
  const d = hinduDayAt(jdUt, geo, settings)
  return { sunrise: d.sunrise, sunset: d.sunset, nextSunrise: d.nextSunrise, vara: d.vara }
}

/** Special lagnas for a chart (jaimini-misc §8); S0 is the sidereal Sun at the Vedic-day sunrise. */
export function computeSpecialLagnas(
  jdUt: number,
  geo: GeoPosition,
  settings: CalcSettings,
  lons: Record<PlanetId, number>,
  ascLon: number,
  warnings: ChartWarning[],
  day: VedicDay = vedicDayAt(jdUt, geo, settings),
): SpecialLagnasResult {
  // S0 in the same frame as the chart's Sun (geo is used only when core.positions.topocentric is on, astro-core §2.1)
  const sunAtSunrise = day.sunrise === null ? null : siderealPosition(day.sunrise, 'Su', settings, geo).lon
  return specialLagnasFromInputs(
    {
      jdBirth: jdUt,
      sunrise: day.sunrise,
      nextSunrise: day.nextSunrise,
      sunAtSunrise,
      sunAtBirth: lons.Su,
      ascLon,
      moonLon: lons.Mo,
    },
    settings,
    warnings,
  )
}

/** Upagrahas for a chart (jaimini-misc §9). Time-based ones are null (with a warning) when polar. */
export function computeUpagrahas(
  jdUt: number,
  geo: GeoPosition,
  settings: CalcSettings,
  sunLon: number,
  warnings: ChartWarning[],
  day: VedicDay = vedicDayAt(jdUt, geo, settings),
): UpagrahasResult {
  const sun = sunUpagrahas(sunLon)
  if (day.sunrise === null || day.sunset === null || day.nextSunrise === null || day.vara === null) {
    warnings.push(polarWarning('time-based upagrahas (Gulika, Mandi, Kaala, Mrityu, Ardhaprahara, Yamaghantaka)', 'jaimini-misc §9.3'))
    return { ...sun, gulika: null, mandi: null, kaala: null, mrityu: null, ardhaprahara: null, yamaghantaka: null }
  }
  const t = timeUpagrahas(
    jdUt,
    { sunrise: day.sunrise, sunset: day.sunset, nextSunrise: day.nextSunrise, weekday: day.vara },
    (jd) => lagnaAndMc(jd, geo, settings).lagna, // spec §9.3: same ascendant function and place as the lagna
    settings,
  )
  return { ...sun, ...t }
}

/** Karakas for a chart (jaimini-misc §6). */
export function computeKarakas(lons: Record<PlanetId, number>, settings: CalcSettings): KarakasResult {
  return charaKarakas(lons, settings)
}

/** Arudhas for the D1 chart (jaimini-misc §7). */
export function computeArudhas(ascLon: number, lons: Record<PlanetId, number>, settings: CalcSettings): ArudhasResult {
  return arudhaPadas(signIndex(ascLon), lons, settings)
}
