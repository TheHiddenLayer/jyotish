/**
 * Jaimini and miscellaneous point calculations (spec jaimini-misc §5–§10):
 * - §5  Jaimini rasi drishti (sign aspects)
 * - §6  Chara karakas (8 / 7 schemes, tie rules, `KARAKA_TIE`) and the kārakāṃśa (§6.2)
 * - §7  Arudha padas A1..A12 with the BPHS 29.4-5 exceptions, co-lord resolution for Sc/Aq, Upapada, and the
 *       ārūḍhas of every charted varga (§7.4)
 * - §8  Special lagnas: Bhava, Hora, Ghati, Varnada, Sree, Pranapada; availability from the Vedic day (§8.7)
 * - §9  Upagrahas: Sun-based (aprakasha) and time-based (Gulika, Mandi, Kaala, Mrityu, Ardhaprahara, Yamaghantaka),
 *       Gulika/Māndi conventions (§9.3) and availability from the Vedic day (§9.4)
 * - §10 Nakshatra / pada / navamsa and Tara bala
 *
 * Every function in the "pure" sections is a deterministic function of its arguments (no Swiss Ephemeris).
 * The `compute*` wrappers at the end read the Vedic day (`vedicDayAt`, astro-core §6.4, the single polar predicate) and
 * the ascendant and Sun from `./ephemeris`; this module derives no sunrise, sunset or weekday of its own.
 *
 * UNVERIFIED items (jaimini-misc §15) are flagged in comments with "UNVERIFIED" and, when a non-default
 * UNVERIFIED/DISPUTED setting is active, by `jaiminiSettingWarnings`.
 */
import type {
  ArudhaPada,
  ArudhasResult,
  ArudhaSet,
  CalcSettings,
  ChartWarning,
  CoLordResolution,
  GeoPosition,
  JaiminiSettings,
  KarakaAssignment,
  KarakaCode,
  KarakamshaInfo,
  KarakasResult,
  PlanetId,
  SevenPlanetId,
  SignIndex,
  SpecialLagnasResult,
  TaraInfo,
  TaraName,
  TimeUpagraha,
  UpagrahasResult,
  VargaChart,
  VargaKey,
  VargasResult,
  VedicDay,
  VedicDayEvent,
} from '@shared/types'
import { PLANET_IDS } from '@shared/types'
import { SIGN_LORD, VARA_LORDS } from '@shared/constants'
import { SCHEMA as JAIMINI_SCHEMA, upagrahaPresetOf } from '@shared/settings/jaimini'
import { schemaAt } from '@shared/settings/schema'
import { degInSign, isOddSignIndex, kthSign, mod, nakshatraOf, norm, signedDiff, signIndex, splitLongitude } from './math'
import { exaltationSign } from './dignity'
import { lagnaAndMc, siderealPosition } from './ephemeris'
import { vargaSign } from './vargas'
import { vedicDayAt } from './vedicDay'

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
 * Chara karakas from sidereal longitudes (jaimini-misc §6.1), with the kārakāṃśa (§6.2). Rahu's longitude must already
 * follow `core.nodes.type` (mean/true) — the node type can change the AK (test C-C).
 */
export function charaKarakas(lons: Partial<Record<PlanetId, number>>, settings: CalcSettings): KarakasResult {
  const { scheme, tiePrecision } = settings.jaimini.karaka
  const r = karakasFromAdvancement(participantAdvancements(lons, scheme), scheme, tiePrecision)
  return { ...r, karakamsha: karakamshaOf(r, lons, settings) }
}

/** The advancement of each participant of `scheme` (jaimini-misc §6.1), from its sidereal longitude. */
function participantAdvancements(lons: Partial<Record<PlanetId, number>>, scheme: KarakaScheme): Partial<Record<PlanetId, number>> {
  const adv: Partial<Record<PlanetId, number>> = {}
  for (const p of karakaParticipants(scheme)) {
    const l = lons[p]
    if (l === undefined) throw new RangeError(`karakas: missing longitude for ${p}`)
    adv[p] = karakaAdvancement(p, l)
  }
  return adv
}

type KarakaScheme = JaiminiSettings['karaka']['scheme']

function isKarakaScheme(v: unknown): v is KarakaScheme {
  return v === 'eight' || v === 'sevenNoPitri' || v === 'sevenMatruPutraSame'
}

/** The kāraka schemes in the settings enum's order (`jaimini.karaka.scheme`, src/shared/settings/jaimini.ts). */
const KARAKA_SCHEMES: readonly KarakaScheme[] = (() => {
  const node = schemaAt(JAIMINI_SCHEMA, 'jaimini.karaka.scheme')
  if (node?.kind !== 'enum') throw new JaiminiError('the settings schema gives jaimini.karaka.scheme no values')
  return node.values.map((v) => {
    if (!isKarakaScheme(v)) throw new JaiminiError(`the settings schema offers an unknown kāraka scheme ${String(v)}`)
    return v
  })
})()

/**
 * JA3 (IR-JA §4.1): the assignments under each other kāraka scheme, in the settings enum's order without the configured
 * one, from the same longitudes and `tiePrecision`, exactly as `charaKarakas` assigns them under that scheme. No
 * warning and no kārakāṃśa: the configured scheme's are the chart's.
 */
export function karakaAlternates(lons: Partial<Record<PlanetId, number>>, settings: CalcSettings): NonNullable<KarakasResult['alternates']> {
  const { scheme, tiePrecision } = settings.jaimini.karaka
  return KARAKA_SCHEMES.filter((s) => s !== scheme).map((s) => ({
    scheme: s,
    assignments: karakasFromAdvancement(participantAdvancements(lons, s), s, tiePrecision).assignments,
  }))
}

/** Planets of one karaka group in the fixed order Su Mo Ma Me Ju Ve Sa Ra (jaimini-misc §6.1, §6.2). */
function karakaGroup(k: KarakasResult, karaka: KarakaCode): PlanetId[] {
  const inGroup = new Set(k.assignments.filter((a) => a.karaka === karaka && a.planet !== null).map((a) => a.planet))
  return PLANET_IDS.filter((p) => inGroup.has(p))
}

/** Rule id of the kārakāṃśa definition (jaimini-misc §6.2: PVR §7.3.6, following Sanjay Rath; no setting). */
export const KARAKAMSHA_RULE_ID = 'jaimini.karakamsha.rath-pvr'

/**
 * Kārakāṃśa (jaimini-misc §6.2; PVR §7.3.6, BPHS 33.1): the navāṃśa sign of every graha of the AK group, from its
 * actual longitude (Rahu included: his `30 − d` only ranks the karakas, PVR Chart 29) through the vargas module's own
 * `vargaSign(·, 'D9', ·)`, so it always agrees with the D9 chart shown. Slot 0 is always filled.
 */
export function karakamshaOf(k: KarakasResult, lons: Partial<Record<PlanetId, number>>, settings: CalcSettings): KarakamshaInfo {
  const ak = karakaNames(k.scheme)[0]
  if (ak === undefined) throw new JaiminiError('kārakāṃśa: no karaka names')
  const group = karakaGroup(k, ak)
  if (group.length === 0) throw new JaiminiError('kārakāṃśa: the AK slot is empty') // spec §6.2: never empty
  const candidates = group.map((planet) => {
    const l = lons[planet]
    if (l === undefined) throw new RangeError(`kārakāṃśa: missing longitude for ${planet}`)
    return { planet, d9Sign: vargaSign(l, 'D9', settings) }
  })
  return { candidates, ambiguous: candidates.length > 1, ruleId: KARAKAMSHA_RULE_ID }
}

/** Graha names used in warning messages: English, the nodes in IAST (jaimini-misc §6.1). */
const GRAHA_NAME: Readonly<Record<PlanetId, string>> = {
  Su: 'Sun',
  Mo: 'Moon',
  Ma: 'Mars',
  Me: 'Mercury',
  Ju: 'Jupiter',
  Ve: 'Venus',
  Sa: 'Saturn',
  Ra: 'Rāhu',
  Ke: 'Ketu',
}

/** "A", "A and B", "A, B and C". */
function joinAnd(xs: readonly string[]): string {
  if (xs.length <= 1) return xs[0] ?? ''
  return `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1] ?? ''}`
}

/** An advancement truncated to whole arcseconds, written D°MM′SS″ (jaimini-misc §6.1 `KARAKA_TIE` message). */
function truncDms(deg: number): string {
  const total = Math.floor(deg * 3600)
  const pad = (n: number): string => String(n).padStart(2, '0')
  return `${Math.floor(total / 3600)}°${pad(Math.floor((total % 3600) / 60))}′${pad(total % 60)}″`
}

/**
 * One `KARAKA_TIE` warning per karaka group of two or more grahas, in group order, the AK group first (jaimini-misc
 * §6.1). Severity `warning` for the AK group (the kārakāṃśa is then ambiguous, §6.2), `info` otherwise.
 */
export function karakaTieWarnings(k: KarakasResult, tiePrecision: JaiminiSettings['karaka']['tiePrecision']): ChartWarning[] {
  const names = karakaNames(k.scheme)
  const out: ChartWarning[] = []
  names.forEach((karaka, slot) => {
    const planets = karakaGroup(k, karaka)
    if (planets.length < 2) return
    // spec §6.1: the next |G|−1 names are vacant; participants always number len(names), so they exist
    const vacant = names.slice(slot + 1, slot + planets.length)
    if (vacant.length !== planets.length - 1) throw new JaiminiError(`karaka tie at ${karaka}: vacant names run past the scheme`)
    const adv = k.assignments.find((a) => a.karaka === karaka && a.planet !== null)?.advancement
    if (adv === undefined || adv === null) throw new JaiminiError(`karaka tie at ${karaka}: no advancement`)
    out.push({
      code: 'KARAKA_TIE',
      severity: slot === 0 ? 'warning' : 'info',
      message:
        `${joinAnd(planets.map((p) => GRAHA_NAME[p]))} have the same advancement (${truncDms(adv)}): ` +
        `${planets.length === 2 ? 'both' : 'all'} are ${karaka}; ${joinAnd(vacant)} ${vacant.length === 1 ? 'has' : 'have'} no graha ` +
        '(use the sthira kāraka).',
      source: 'jaimini-misc §6.1',
      data: { karaka, planets: planets.join(','), vacant: vacant.join(','), tiePrecision },
    })
  })
  return out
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
 * Where a graha stands in the chart used for arudhas: its sign and its degrees in that sign, [0, 30). In D1 these come
 * from the longitude (`splitLongitude`); in a varga they are the varga sign and `vargaDeg` (jaimini-misc §7.4).
 */
export interface ArudhaPlace {
  sign: SignIndex
  deg: number
}

/** D1 places of the nine grahas from their sidereal longitudes. */
function d1Places(lons: Record<PlanetId, number>): Record<PlanetId, ArudhaPlace> {
  const out = {} as Record<PlanetId, ArudhaPlace>
  for (const p of PLANET_IDS) {
    const l = lons[p]
    if (l === undefined) throw new RangeError(`arudhas: missing longitude for ${p}`)
    const { sign, deg } = splitLongitude(l)
    out[p] = { sign, deg }
  }
  return out
}

/**
 * Resolve the lord of Scorpio (7) / Aquarius (10) for arudhas (jaimini-misc §7.3), from D1 longitudes.
 * `parashariSingle`: Ma / Sa. `pvrStrength` (default; BPHS 29.6-7 "consider the stronger", procedure PVR §15.5.1):
 * rules 0..5 in order, first decisive wins; final fallback the Parashari single lord ([IMPL]).
 */
export function resolveCoLord(sign: 7 | 10, lons: Record<PlanetId, number>, settings: CalcSettings): CoLordResolution {
  return coLordFromPlaces(sign, d1Places(lons), settings)
}

/**
 * jaimini-misc §7.3 on places (D1 or a varga, §7.4): rules 0–4 read only the signs; rule 5 reads the degrees in sign
 * (Rahu and Ketu measured from the end of the sign).
 */
export function coLordFromPlaces(sign: 7 | 10, places: Record<PlanetId, ArudhaPlace>, settings: CalcSettings): CoLordResolution {
  const single: PlanetId = sign === 7 ? 'Ma' : 'Sa' // spec §7.3 parashariSingle; §1 single Parashari lord
  const co: PlanetId = sign === 7 ? 'Ke' : 'Ra' // spec §1 co-lords (PVR §9.2 step 2; BPHS 47.34-39½)
  if (settings.jaimini.arudha.coLord === 'parashariSingle') {
    return { sign, lord: single, candidates: [single, co], rule: 'parashariSingle' }
  }
  const sgn = (p: PlanetId): SignIndex => places[p].sign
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
  // Counting the nodes as "planets" is [IMPL], UNVERIFIED (jaimini-misc §15 item 10); PVR Chart 15's JHora D-24 AL
  // is reproduced only when they count (§7.3).
  const conj = (p: PlanetId): number => PLANET_IDS.filter((q) => q !== p && sgn(q) === sgn(p)).length
  let w = decide(conj(single), conj(co))
  if (w !== null) return result(w, 1)

  // Rule 2: conjoined with / rasi-aspected by more of {Ju, Me, own dispositor}; each item counts once, and one graha
  // may fill two items (PVR Example 73: "Mercury again"). Dispositor = single Parashari lord of the candidate's sign
  // ([IMPL]); self-dispositor counts as satisfied ([IMPL], UNVERIFIED §15 item 10).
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
  // In a varga, d = vargaDeg (§7.4 [IMPL], UNVERIFIED, §15 item 14).
  const adv = (p: PlanetId): number => {
    const d = places[p].deg
    return p === 'Ra' || p === 'Ke' ? 30 - d : d
  }
  w = decide(adv(single), adv(co))
  if (w !== null) return result(w, 5)

  // Still equal: [IMPL] take the Parashari single lord (Ma / Sa).
  return result(single, 'fallback')
}

/**
 * Arudha padas A1..A12 and Upapada for the whole-sign D1 chart with lagna sign `lagnaSign`
 * (jaimini-misc §7.1; BPHS 29.1-5; PVR §9.2). Sc/Aq lords per `arudha.coLord` (§7.3).
 */
export function arudhaPadas(lagnaSign: SignIndex, lons: Record<PlanetId, number>, settings: CalcSettings): ArudhasResult {
  return arudhaSetFromPlaces(lagnaSign, d1Places(lons), settings)
}

/**
 * The §7.1 algorithm on places: whole-sign houses from `lagnaSign`, each house lord's sign from `places`, co-lords by
 * §7.3 on the same places. Used for D1 and, with varga places, for every varga (§7.4).
 */
export function arudhaSetFromPlaces(lagnaSign: SignIndex, places: Record<PlanetId, ArudhaPlace>, settings: CalcSettings): ArudhaSet {
  assertSign(lagnaSign, 'arudhaPadas lagna')
  for (const p of PLANET_IDS) {
    assertSign(places[p].sign, `arudha place of ${p}`)
    if (!(places[p].deg >= 0 && places[p].deg < 30)) throw new RangeError(`arudha place of ${p}: degrees ${places[p].deg} not in [0, 30)`)
  }
  const ex = settings.jaimini.arudha.exceptions
  const sc = coLordFromPlaces(7, places, settings)
  const aq = coLordFromPlaces(10, places, settings)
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
    const { sign, exceptionApplied } = arudhaFromLordSign(H, places[lord].sign, ex)
    padas.push({ house: n, sign, lordUsed: lord, exceptionApplied })
  }
  const pad = (n: number): SignIndex => {
    const p = padas[n - 1]
    if (p === undefined) throw new JaiminiError(`missing pada A${n}`)
    return p.sign
  }
  // spec §7 arudha.upapadaHouse: twelfth (default; BPHS 30 note, PVR §9.2) | byLagnaParity (A2 for an even
  // lagna — BPHS 30.1-6 translator's note, UNVERIFIED primary). The 29.4-5 exceptions apply under both. In a varga the
  // parity is that varga's lagna's (§7.4).
  const ulHouse: 2 | 12 =
    settings.jaimini.arudha.upapadaHouse === 'byLagnaParity' && !isOddSignIndex(lagnaSign) ? 2 : 12
  return { padas, al: pad(1), ul: pad(ulHouse), ulHouse, coLords: { scorpio: sc, aquarius: aq } }
}

/**
 * The ārūḍhas of one varga chart (jaimini-misc §7.4): its lagna sign, the varga signs of Su..Ke and their `vargaDeg`
 * (read only by co-lord rule 5). A graha without a varga position or `vargaDeg` is an engine invariant violation.
 */
export function vargaArudhaSet(chart: VargaChart, settings: CalcSettings): ArudhaSet {
  const places = {} as Record<PlanetId, ArudhaPlace>
  for (const p of PLANET_IDS) {
    const pos = chart.positions[p]
    if (pos === undefined || pos.vargaDeg === undefined) {
      throw new JaiminiError(`varga arudhas: ${chart.key} has no ${pos === undefined ? 'position' : 'vargaDeg'} for ${p}`)
    }
    places[p] = { sign: pos.sign, deg: pos.vargaDeg }
  }
  return arudhaSetFromPlaces(chart.lagnaSign, places, settings)
}

/**
 * `ArudhasResult.byVarga` (jaimini-misc §7.4): one set per key of `vargas.charts`, D1 included. `byVarga.D1` is the D1
 * set itself (same values, not recomputed); every other varga uses `vargaArudhaSet`.
 */
export function computeVargaArudhas(d1: ArudhaSet, vargas: VargasResult, settings: CalcSettings): Partial<Record<VargaKey, ArudhaSet>> {
  const out: Partial<Record<VargaKey, ArudhaSet>> = {}
  for (const key of Object.keys(vargas.charts) as VargaKey[]) {
    const chart = vargas.charts[key]
    if (chart === undefined) continue
    out[key] =
      key === 'D1'
        ? { padas: d1.padas, al: d1.al, ul: d1.ul, ulHouse: d1.ulHouse, coLords: d1.coLords }
        : vargaArudhaSet(chart, settings)
  }
  return out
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

/** Inputs for special lagnas (jaimini-misc §8 common inputs, §8.7). */
export interface SpecialLagnaInputs {
  jdBirth: number
  /**
   * The Vedic day of the birth (`vedicDayAt`, astro-core §6.4.3): t_sr = `day.sunrise`, t_nsr = `day.nextSunrise`, and
   * `day.flags` decide which values exist (§8.7).
   */
  day: VedicDay
  /** S0: sidereal Sun at `day.sunrise` (null when there is no sunrise). */
  sunAtSunrise: number | null
  /** Sidereal Sun at birth. */
  sunAtBirth: number
  ascLon: number
  moonLon: number
}

/**
 * All special lagnas from given inputs (jaimini-misc §8, availability §8.7):
 * - `ishta = day.flags.ishta` gives `sunriseJdUt` and `elapsedMinutes`;
 * - `unitOK = ghatiUnit == civil24min || day.flags.night` (vedicDay ghaṭīs need the next sunrise);
 * - the ghaṭīs, Bhava/Hora/Ghaṭī lagnas, Varṇada and Prāṇapada need `ishta && unitOK`; otherwise they are null and one
 *   `SUNRISE_POLAR` warning (scope `specialLagnas`) is appended;
 * - Sree lagna never depends on sunrise.
 */
export function specialLagnasFromInputs(
  inp: SpecialLagnaInputs,
  settings: CalcSettings,
  warnings: ChartWarning[] = [],
): SpecialLagnasResult {
  const { day } = inp
  const unit = settings.jaimini.specialLagna.ghatiUnit
  const sree = sreeLagna(inp.moonLon, inp.ascLon)
  const ishta = day.flags.ishta // spec §8.7
  const tSr = day.sunrise
  if (ishta && tSr === null) throw new JaiminiError('special lagnas: the Vedic day is ishta but has no sunrise')
  const sunriseJdUt = ishta ? tSr : null
  if (sunriseJdUt !== null && inp.jdBirth < sunriseJdUt) throw new RangeError('special lagnas: birth precedes the given sunrise')
  const elapsedMinutes = sunriseJdUt === null ? null : (inp.jdBirth - sunriseJdUt) * 1440 // spec §8 Δmin
  const unitOK = unit === 'civil24min' || day.flags.night // spec §8.7: vedicDay needs t_nsr
  const empty: SpecialLagnasResult = {
    sunriseJdUt,
    elapsedMinutes,
    ghatis: null,
    bhava: null,
    hora: null,
    ghati: null,
    varnadaSign: null,
    sree,
    pranapada: null,
  }
  if (sunriseJdUt === null || !unitOK) {
    warnings.push(specialLagnasPolarWarning(day, unit))
    return empty
  }
  const S0 = inp.sunAtSunrise
  if (S0 === null) throw new RangeError('special lagnas: the Sun at sunrise is required when the day has a sunrise')
  const G = ghatisSince(inp.jdBirth, sunriseJdUt, day.nextSunrise, unit)
  if (G === null) throw new JaiminiError('special lagnas: vedicDay ghatis with flags.night but no next sunrise')
  const hora = horaLagna(S0, G)
  // spec §8.6 pranapada.sunAt: birth (default) | sunrise (UNVERIFIED)
  const ppSun = settings.jaimini.pranapada.sunAt === 'birth' ? inp.sunAtBirth : S0
  return {
    sunriseJdUt,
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

/** Inputs for the time-based upagrahas (jaimini-misc §9.2, §9.4). */
export interface UpagrahaDay {
  /** Sunrise starting the Vedic day containing t_birth. */
  sunrise: number
  /** Sunset of that day. */
  sunset: number
  /** Next sunrise; needed only for a night birth (§9.4: a day birth needs no next sunrise). */
  nextSunrise: number | null
  /** Weekday of the Vedic day (Sun = 0), i.e. `VedicDay.vara.index` (astro-core §6.4.3). */
  weekday: number
}

export type TimeUpagrahaKey = 'gulika' | 'mandi' | 'kaala' | 'mrityu' | 'ardhaprahara' | 'yamaghantaka'

/** The six time-based upagrahas in output order (jaimini-misc §9.3). */
export const TIME_UPAGRAHA_KEYS: readonly TimeUpagrahaKey[] = ['gulika', 'mandi', 'kaala', 'mrityu', 'ardhaprahara', 'yamaghantaka']

/** Portion lord of each time-based upagraha (jaimini-misc §9.2-9.3, BPHS 3.66-69). */
export const TIME_UPAGRAHA_LORD: Readonly<Record<TimeUpagrahaKey, SevenPlanetId>> = {
  gulika: 'Sa',
  mandi: 'Sa',
  kaala: 'Su',
  mrityu: 'Ma',
  ardhaprahara: 'Me',
  yamaghantaka: 'Ju',
}

/**
 * Kerala ghaṭikā table for Māndi, by weekday Sun..Sat (jaimini-misc §9.3.1; Phaladīpikā 25.2, p. 278; Praśna Mārga
 * ch. V, pp. 77–78): whole ghaṭikās after sunrise for a day of 30 ghaṭikās, scaled to the actual day.
 */
export const KERALA_GHATI_DAY: readonly number[] = [26, 22, 18, 14, 10, 6, 2]

/** The night row: ghaṭikās after sunset for a night of 30 (= KERALA_GHATI_DAY[(w + 4) mod 7], the 5th weekday lord). */
export const KERALA_GHATI_NIGHT: readonly number[] = [10, 6, 2, 26, 22, 18, 14]

/**
 * Rising instant of an upagraha (jaimini-misc §9.2–§9.3.1), evaluated exactly in the spec's order (float64 JD UT):
 * `ps = start + k·part`; start → ps, middle → ps + part/2, end → ps + part (exactly; also where the next part starts),
 * keralaGhatiTable (Māndi only) → start + T·(end − start)/30, which always lies inside Saturn's part, so `portion` is
 * Saturn's. Day birth: sunrise ≤ t < sunset; night birth: sunset ≤ t < next sunrise.
 */
export function upagrahaInstant(
  jdBirth: number,
  day: UpagrahaDay,
  key: TimeUpagrahaKey,
  settings: CalcSettings,
): { instantJdUt: number; portion: number; night: boolean } {
  const u = settings.jaimini.upagraha
  if (!(day.sunrise < day.sunset)) throw new RangeError('upagrahas: the sunset must follow the sunrise')
  if (jdBirth < day.sunrise) throw new RangeError('upagrahas: birth precedes the sunrise of the given Vedic day')
  const night = jdBirth >= day.sunset // spec §9.2 night = t_birth ≥ t_ss (half-open day [t_sr, t_ss))
  const nsr = day.nextSunrise
  if (night && (nsr === null || !(day.sunset < nsr && jdBirth < nsr))) {
    throw new RangeError('upagrahas: a night birth needs a next sunrise after it (§9.4)')
  }
  const [start, end] = night ? [day.sunset, nsr ?? NaN] : [day.sunrise, day.sunset]
  const lords = portionLords(day.weekday, night, u.portionLordless)
  const k = lords.indexOf(TIME_UPAGRAHA_LORD[key])
  if (k < 0) throw new JaiminiError(`no portion for ${key}`)
  // spec §9.3.2: Gulika gulikaPoint (BPHS 3.70 start), Māndi mandiPoint (Jagannātha Horā middle), the others
  // kalaVelaPoint (PVR §4.3 middle)
  const point = key === 'gulika' ? u.gulikaPoint : key === 'mandi' ? u.mandiPoint : u.kalaVelaPoint
  if (point === 'keralaGhatiTable') {
    // spec §9.3.1: T whole ghaṭikās after sunrise (day) or sunset (night) for a 30-ghaṭikā day or night, scaled
    const T = (night ? KERALA_GHATI_NIGHT : KERALA_GHATI_DAY)[day.weekday]
    if (T === undefined) throw new JaiminiError(`no Kerala ghaṭikā entry for weekday ${day.weekday}`)
    return { instantJdUt: start + (T * (end - start)) / 30, portion: k + 1, night }
  }
  const part = (end - start) / 8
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
  const out = {} as Record<TimeUpagrahaKey, TimeUpagraha>
  for (const key of TIME_UPAGRAHA_KEYS) {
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

/** The Vedic-day events in `SUNRISE_POLAR` order, and how messages name them (jaimini-misc §8.7). */
const POLAR_EVENTS: readonly VedicDayEvent[] = ['sunrise', 'sunset', 'nextSunrise']
const POLAR_EVENT_TEXT: Readonly<Record<VedicDayEvent, string>> = { sunrise: 'sunrise', sunset: 'sunset', nextSunrise: 'next sunrise' }

/** `day.missing` in the order sunrise, sunset, nextSunrise (the encoding of strength §B3.0). */
function missingEvents(day: VedicDay): VedicDayEvent[] {
  return POLAR_EVENTS.filter((e) => day.missing.includes(e))
}

/** `<list>` of the §8.7 / §9.4 messages: the missing events joined with " or " ("usable sunrise" if none). */
function missingText(missing: readonly VedicDayEvent[]): string {
  return missing.length === 0 ? 'usable sunrise' : missing.map((e) => POLAR_EVENT_TEXT[e]).join(' or ')
}

/** jaimini-misc §8.7: the one `SUNRISE_POLAR` of the special lagnas. */
function specialLagnasPolarWarning(day: VedicDay, ghatiUnit: JaiminiSettings['specialLagna']['ghatiUnit']): ChartWarning {
  const missing = missingEvents(day)
  return {
    code: 'SUNRISE_POLAR',
    severity: 'warning',
    message: `Bhāva, Horā and Ghaṭī Lagnas, Varṇada and Prāṇapada are not computed: this Vedic day has no ${missingText(missing)} at this place.`,
    source: 'jaimini-misc §8.7',
    data: { scope: 'specialLagnas', missing: missing.join(','), ghatiUnit },
  }
}

/** jaimini-misc §9.4: the one `SUNRISE_POLAR` of the time-based upagrahas. */
function upagrahasPolarWarning(day: VedicDay, jdBirth: number): ChartWarning {
  const missing = missingEvents(day)
  const night = day.flags.dayParts && day.sunset !== null && jdBirth >= day.sunset
  return {
    code: 'SUNRISE_POLAR',
    severity: 'warning',
    message: `Gulika, Māndi, Kāla, Mṛtyu, Ardhaprahara and Yamaghaṇṭaka are not computed: this Vedic day has no ${missingText(missing)} at this place.`,
    source: 'jaimini-misc §9.4',
    data: { scope: 'upagrahas', missing: missing.join(','), period: night ? 'night' : null },
  }
}

/** `<G>` of the `UPAGRAHA_CONVENTION` message (jaimini-misc §9.3.3). */
const GULIKA_POINT_TEXT: Readonly<Record<JaiminiSettings['upagraha']['gulikaPoint'], string>> = {
  start: "rising degree at the start of Saturn's part (BPHS 3.70)",
  middle: "rising degree at the middle of Saturn's part (PVR §4.3)",
  end: "rising degree at the end of Saturn's part (Praśna Mārga, Raman's notes)",
}

/** `<M>` of the `UPAGRAHA_CONVENTION` message (jaimini-misc §9.3.3). */
const MANDI_POINT_TEXT: Readonly<Record<JaiminiSettings['upagraha']['mandiPoint'], string>> = {
  start: "rising degree at the start of Saturn's part (PVR §4.3)",
  middle: "rising degree at the middle of Saturn's part (Jagannātha Horā convention, per secondary sources)", // §15 item 1
  end: "rising degree at the end of Saturn's part (no source located)",
  keralaGhatiTable: 'rising degree at the Kerala ghaṭikā-table time (Phaladīpikā 25.2; Praśna Mārga)',
}

/**
 * jaimini-misc §9.3.3 `UPAGRAHA_CONVENTION` (info): which points Gulika and Māndi are, emitted by the upagraha
 * computation when the two points differ and the time-based upagrahas are defined.
 */
export function upagrahaConventionWarning(settings: CalcSettings): ChartWarning {
  const { gulikaPoint, mandiPoint } = settings.jaimini.upagraha
  return {
    code: 'UPAGRAHA_CONVENTION',
    severity: 'info',
    message: `Gulika: ${GULIKA_POINT_TEXT[gulikaPoint]}. Māndi: ${MANDI_POINT_TEXT[mandiPoint]}.`,
    source: 'jaimini-misc §9.3',
    data: { gulikaPoint, mandiPoint, preset: upagrahaPresetOf(settings) },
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
  if (j.karaka.scheme === 'sevenNoPitri') add('Cara kāraka scheme sevenNoPitri (B.V. Raman attribution) is UNVERIFIED.', 'jaimini-misc §6.1, §15.4')
  if (j.karaka.scheme === 'sevenMatruPutraSame') add('Cara kāraka scheme sevenMatruPutraSame is an UNVERIFIED interpretation of BPHS 32.13-17.', 'jaimini-misc §6.1')
  if (j.arudha.exceptions === 'none') add('Ārūḍha exceptions disabled (pure counting): attribution UNVERIFIED.', 'jaimini-misc §7.1')
  if (j.arudha.upapadaHouse === 'byLagnaParity') add('Upapada by Lagna parity is known only through the BPHS 30 translator note (UNVERIFIED).', 'jaimini-misc §7, §15.12')
  if (j.specialLagna.ghatiUnit === 'vedicDay') add('Ghaṭī unit vedicDay is UNVERIFIED as any software option.', 'jaimini-misc §8')
  if (j.varnada.finalCountBy === 'resultParity') add('Varṇada final count by result parity (literal reading, DISPUTED) always yields an odd sign.', 'jaimini-misc §8.4, §15.5')
  if (j.varnada.addSubBy === 'countParity') add('Varṇada add/subtract by count parity always adds (DISPUTED reading).', 'jaimini-misc §8.4, §15.5')
  if (j.pranapada.sunAt === 'sunrise') add('Prāṇapada with the Sun at sunrise is UNVERIFIED.', 'jaimini-misc §8.6, §15.7')
  // spec §9.3.3: 'middle' and 'keralaGhatiTable' are sourced (§9.3.2); only 'end' has no located source
  if (j.upagraha.mandiPoint === 'end') add("Māndi at the end of Saturn's part has no located source (UNVERIFIED).", 'jaimini-misc §9.3, §15.8')
  // spec §9.3.3: kalaVelaPoint 'middle' (PVR §4.3) and 'start' (PVR fn. 9) are sourced; 'end' is not (§15 item 16)
  if (j.upagraha.kalaVelaPoint === 'end') {
    add("Kāla, Mṛtyu, Ardhaprahara and Yamaghaṇṭaka at the end of their lord's part have no located source (UNVERIFIED).", 'jaimini-misc §9.3, §15.16')
  }
  // spec §9.3.3 list, §11.3.9 Q6: the Phaladīpikā scheme's varga test is this spec's construction (§15 item 19)
  if (j.avastha.deeptadiScheme === 'phaladeepika3') {
    add('Dīptādi Phaladīpikā ch. 3: the varga test of Śānta and Khala (a weighted ṣaḍvarga in a neutral’s sign) is held by no source (UNVERIFIED).', 'jaimini-misc §11.3.9 Q6, §15 item 19')
  }
  return w
}

// ---------------------------------------------------------------------------------------------------
// Upagrahas from the Vedic day (jaimini-misc §9.4)
// ---------------------------------------------------------------------------------------------------

/**
 * All upagrahas of a birth from its Vedic day (jaimini-misc §9.1–§9.4), pure apart from `ascendantAt`:
 * - the five Sun-based ones always;
 * - the six time-based ones when the birth is a day birth (`flags.dayParts`, t < sunset; no next sunrise needed) or a
 *   night birth (`flags.dayParts`, t ≥ sunset, `flags.night`); otherwise null with one `SUNRISE_POLAR` (scope
 *   `upagrahas`);
 * - `gulikaEqualsMandi = gulikaPoint === mandiPoint`, always;
 * - `UPAGRAHA_CONVENTION` (info) when the two points differ and the time-based ones are defined.
 */
export function upagrahasFromDay(
  jdBirth: number,
  day: VedicDay,
  ascendantAt: (jdUt: number) => number,
  sunLon: number,
  settings: CalcSettings,
  warnings: ChartWarning[] = [],
): UpagrahasResult {
  const sun = sunUpagrahas(sunLon)
  const u = settings.jaimini.upagraha
  const gulikaEqualsMandi = u.gulikaPoint === u.mandiPoint // spec §9.3.3: a settings-level fact
  const ss = day.sunset
  const dayBirth = day.flags.dayParts && ss !== null && jdBirth < ss // spec §9.4
  const nightBirth = day.flags.dayParts && ss !== null && jdBirth >= ss && day.flags.night
  if (!dayBirth && !nightBirth) {
    warnings.push(upagrahasPolarWarning(day, jdBirth))
    return { ...sun, gulika: null, mandi: null, kaala: null, mrityu: null, ardhaprahara: null, yamaghantaka: null, gulikaEqualsMandi }
  }
  if (day.sunrise === null || ss === null || day.vara === null) {
    throw new JaiminiError('upagrahas: a Vedic day with day parts has no sunrise, sunset or vara')
  }
  if (nightBirth && day.nextSunrise === null) throw new JaiminiError('upagrahas: flags.night without a next sunrise')
  const t = timeUpagrahas(
    jdBirth,
    // spec §9.2: w = day.vara.index; a day birth never reads the next sunrise
    { sunrise: day.sunrise, sunset: ss, nextSunrise: day.nextSunrise, weekday: day.vara.index },
    ascendantAt,
    settings,
  )
  if (!gulikaEqualsMandi) warnings.push(upagrahaConventionWarning(settings))
  return { ...sun, ...t, gulikaEqualsMandi }
}

// ---------------------------------------------------------------------------------------------------
// Chart-level wrappers (the Vedic day from ./vedicDay; the Sun at sunrise and the ascendant from ./ephemeris)
// ---------------------------------------------------------------------------------------------------

/**
 * The Vedic-day record chart.ts built before it passed `ChartContext.day` (vara as a bare weekday number). It carries
 * no flags, so it cannot be used as the day; the wrappers read `vedicDayAt` and require the record to equal it
 * (`seamDay`). chart.ts now passes the seam's `VedicDay`; the last caller of this record is E5's
 * test/core/vedic-day-seam.test.ts (its behaviour-neutrality check). Remove this type, the union below and the check
 * once that test passes `day` (E8 Request).
 */
export interface PreSeamVedicDay {
  sunrise: number | null
  sunset: number | null
  nextSunrise: number | null
  vara: number | null
}

/**
 * The seam's Vedic day: the one passed, or `vedicDayAt` when none was passed. A pre-seam record (no flags) is never
 * dropped silently: it must equal `vedicDayAt` member for member (sunrise, sunset, next sunrise, the vara's index),
 * else this throws, so a caller cannot pass one day and get the results of another.
 */
function seamDay(jdUt: number, geo: GeoPosition, settings: CalcSettings, day: VedicDay | PreSeamVedicDay | undefined): VedicDay {
  if (day !== undefined && 'flags' in day) return day
  const own = vedicDayAt(jdUt, geo, settings)
  if (day === undefined) return own
  const ownView: PreSeamVedicDay = { sunrise: own.sunrise, sunset: own.sunset, nextSunrise: own.nextSunrise, vara: own.vara?.index ?? null }
  const differs = (['sunrise', 'sunset', 'nextSunrise', 'vara'] as const).filter((k) => !Object.is(day[k], ownView[k]))
  if (differs.length > 0) {
    throw new JaiminiError(
      `pre-seam Vedic-day record differs from vedicDayAt in ${differs.join(', ')} (${differs.map((k) => `${String(day[k])} ≠ ${String(ownView[k])}`).join('; ')}); pass the chart's VedicDay`,
    )
  }
  return own
}

/**
 * Special lagnas for a chart (jaimini-misc §8, §8.7). `day` is the chart's Vedic day (`ChartContext.day`); S0 is the
 * sidereal Sun at its sunrise, in the same frame as the chart's Sun.
 */
export function computeSpecialLagnas(
  jdUt: number,
  geo: GeoPosition,
  settings: CalcSettings,
  lons: Record<PlanetId, number>,
  ascLon: number,
  warnings: ChartWarning[],
  day?: VedicDay | PreSeamVedicDay,
): SpecialLagnasResult {
  const d = seamDay(jdUt, geo, settings, day)
  // S0 in the same frame as the chart's Sun (geo is used only when core.positions.topocentric is on, astro-core §2.1)
  const sunAtSunrise = d.flags.ishta && d.sunrise !== null ? siderealPosition(d.sunrise, 'Su', settings, geo).lon : null
  return specialLagnasFromInputs(
    { jdBirth: jdUt, day: d, sunAtSunrise, sunAtBirth: lons.Su, ascLon, moonLon: lons.Mo },
    settings,
    warnings,
  )
}

/**
 * Upagrahas for a chart (jaimini-misc §9, availability §9.4). `day` is the chart's Vedic day (`ChartContext.day`); the
 * ascendant function and place are the natal lagna's (§9.3).
 */
export function computeUpagrahas(
  jdUt: number,
  geo: GeoPosition,
  settings: CalcSettings,
  sunLon: number,
  warnings: ChartWarning[],
  day?: VedicDay | PreSeamVedicDay,
): UpagrahasResult {
  const d = seamDay(jdUt, geo, settings, day)
  return upagrahasFromDay(jdUt, d, (jd) => lagnaAndMc(jd, geo, settings).lagna, sunLon, settings, warnings)
}

/**
 * Karakas for a chart (jaimini-misc §6), with the kārakāṃśa (§6.2); one `KARAKA_TIE` per tied group is appended to
 * `warnings` (§6.1).
 */
export function computeKarakas(lons: Record<PlanetId, number>, settings: CalcSettings, warnings: ChartWarning[] = []): KarakasResult {
  const r = charaKarakas(lons, settings)
  warnings.push(...karakaTieWarnings(r, settings.jaimini.karaka.tiePrecision))
  return r
}

/** Arudhas for the D1 chart (jaimini-misc §7); `byVarga` is added once the vargas exist (`computeVargaArudhas`, §7.4). */
export function computeArudhas(ascLon: number, lons: Record<PlanetId, number>, settings: CalcSettings): ArudhasResult {
  return arudhaPadas(signIndex(ascLon), lons, settings)
}
