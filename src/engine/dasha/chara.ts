/**
 * Chara (Jaimini rasi) dasha (spec dashas §5). Variants `knrao` (DEFAULT, AIFAS ch. 5-8) and `bphs`
 * (BPHS 46.155-167, BPHS-S pp. 553-556). `pvr2014` and the padakrama variants are documented only (spec §5.1).
 */
import type { CalcSettings, CharaDetails, ChartWarning, DashaCalendarZone, DashaPeriod, DashaTree, JdUt, PlanetId, SignIndex } from '@shared/types'
import { PLANET_IDS } from '@shared/types'
import { EXALTATION, SIGN_LORD, SIGN_NAMES } from '@shared/constants'
import { countSigns, mod, norm, splitLongitude } from '@engine/math'
import { type ChildSpec, type DashaEphemeris, DashaError, expandRecursive, layoutMahadashas, makeContext, yearModelWarnings } from './common'

/** spec dashas §0.2: odd-footed (vishamapada) signs Ar Ta Ge Li Sc Sg (PVR §2.2.3, BPHS-S 46.155-156, AIFAS ch. 8). */
export const ODD_FOOTED: ReadonlySet<number> = new Set([0, 1, 2, 6, 7, 8])

export function isOddFooted(sign: SignIndex): boolean {
  return ODD_FOOTED.has(mod(sign, 12))
}

/** D1 placement of a graha (sign and degrees in sign; spec dashas §5.7). */
export interface Placement {
  sign: SignIndex
  deg: number
}

export interface CharaChart {
  lagnaSign: SignIndex
  planets: Readonly<Record<PlanetId, Placement>>
}

/** Builds a `CharaChart` from sidereal longitudes (whole-sign D1; spec dashas §5.7). */
export function charaChartFromLongitudes(lagnaLon: number, lons: Readonly<Record<PlanetId, number>>): CharaChart {
  const planets = {} as Record<PlanetId, Placement>
  for (const p of PLANET_IDS) {
    const { sign, deg } = splitLongitude(lons[p])
    planets[p] = { sign, deg }
  }
  return { lagnaSign: splitLongitude(lagnaLon).sign, planets }
}

/** spec dashas §5.2: forward iff the 9th from the seed sign is odd-footed (BPHS 46.167, AIFAS ch. 6 Rules 1-2). */
export function charaForward(seed: SignIndex): boolean {
  return isOddFooted(seed + 8)
}

/** spec dashas §5.2 seq[i] = (asc + (forward ? i : −i)) mod 12. */
export function charaSequence(asc: SignIndex, forward: boolean): SignIndex[] {
  const out: SignIndex[] = []
  for (let i = 0; i < 12; i++) out.push(mod(asc + (forward ? i : -i), 12))
  return out
}

/**
 * spec dashas §5.6 adOrder(P): fwd = 9th from P odd-footed; [(P ± i) mod 12, i = 1..12], last = P
 * (AIFAS ch. 7 Rules 1-3). Used for ADs and, recursively, PDs [IMPL, UNVERIFIED order for PDs].
 */
export function charaAdOrder(P: SignIndex): SignIndex[] {
  const fwd = isOddFooted(P + 8)
  const out: SignIndex[] = []
  for (let i = 1; i <= 12; i++) out.push(mod(P + (fwd ? i : -i), 12))
  return out
}

/** spec dashas §5.3 LORD table; Sc → (MA, KE), Aq → (SA, RA) (BPHS-S 46.157). */
const CO_LORDS: Readonly<Partial<Record<number, readonly [PlanetId, PlanetId]>>> = { 7: ['Ma', 'Ke'], 10: ['Sa', 'Ra'] }

/** spec dashas §5.3: sign modality rank for the bphs co-lord rule: dual (2) > fixed (1) > movable (0). */
function modalityRank(sign: SignIndex): number {
  return mod(sign, 3) // Ar movable, Ta fixed, Ge dual, …
}

function isExaltedIn(p: PlanetId, sign: SignIndex): boolean {
  if (p === 'Ra' || p === 'Ke') return false // spec dashas §5.3: nodes are never adjusted / have no table [IMPL]
  return EXALTATION[p].sign === sign
}

function isDebilitatedIn(p: PlanetId, sign: SignIndex): boolean {
  if (p === 'Ra' || p === 'Ke') return false
  return EXALTATION[p].debilSign === sign
}

/** spec dashas §5.3 count `n` (1..12) from S to `ls`: forward iff S is odd-footed (BPHS-S 46.155-156, AIFAS ch. 8 steps 3-4). */
function countToSign(S: SignIndex, ls: SignIndex): number {
  return isOddFooted(S) ? countSigns(S, ls) : countSigns(ls, S)
}

/** Years before any co-lord decision: count from S to the lord's sign, forward iff S odd-footed, minus 1. */
function rawYears(S: SignIndex, L: PlanetId, chart: CharaChart, variant: 'knrao' | 'bphs'): number {
  const ls = chart.planets[L].sign
  if (ls === S) return 12 // spec dashas §5.3: own sign → 12, no exaltation adjustment (§5.4)
  const n = countToSign(S, ls) // spec dashas §5.3, BPHS-S 46.155-156, AIFAS ch. 8 steps 3-4
  let y = n - 1 // AIFAS ch. 8 step 5: "From the total deduct 1"
  if (variant === 'bphs') {
    // spec dashas §5.3 bphs: +1 if the lord is exalted, −1 if debilitated (sign level; SU..SA only).
    if (isExaltedIn(L, ls)) y += 1
    if (isDebilitatedIn(L, ls)) y -= 1
  }
  return y
}

/** Grahas (SU..KE) in `sign`, optionally excluding one. */
function grahasIn(chart: CharaChart, sign: SignIndex, exclude?: PlanetId): PlanetId[] {
  return PLANET_IDS.filter((p) => p !== exclude && chart.planets[p].sign === sign)
}

/**
 * spec dashas §5.3 resolveLord(S). Returns a planet or 'both' (both co-lords in S → 12 years).
 */
export function resolveCharaLord(S: SignIndex, chart: CharaChart, variant: 'knrao' | 'bphs'): PlanetId | 'both' {
  const pair = CO_LORDS[S]
  if (pair === undefined) {
    const l = SIGN_LORD[S]
    if (l === undefined) throw new DashaError('INVALID_INPUT', `invalid sign ${S}`)
    return l
  }
  const [A, B] = pair
  const sa = chart.planets[A].sign
  const sb = chart.planets[B].sign
  // knrao rules 1-2 (AIFAS ch. 8) and bphs steps 1-2 (BPHS-S 46.158-166) coincide:
  if (sa === S && sb === S) return 'both' // both in the sign → 12 years
  if (sa === S) return B // exactly one in the sign → count to the other
  if (sb === S) return A
  if (variant === 'knrao') {
    // spec dashas §5.3 knrao rule 3: the one "placed with more number of planets" (companions among SU..KE,
    // excluding itself and the Lagna; nodes counted [IMPL]).
    const ca = grahasIn(chart, sa, A).length
    const cb = grahasIn(chart, sb, B).length
    if (ca !== cb) return ca > cb ? A : B
    // rule 4: higher degree in sign (plain degInSign, not reversed for nodes) [IMPL literal reading].
    const da = chart.planets[A].deg
    const db = chart.planets[B].deg
    if (da !== db) return da > db ? A : B
    return A // final tie: the Parashari lord (MA/SA) [IMPL]
  }
  // bphs (spec dashas §5.3 bphs steps, UNVERIFIED reading):
  // step 6, applied before step 3: exactly one of the two lords' signs contains an exalted graha → that lord.
  const exA = grahasIn(chart, sa).some((p) => isExaltedIn(p, sa))
  const exB = grahasIn(chart, sb).some((p) => isExaltedIn(p, sb))
  if (exA !== exB) return exA ? A : B
  // step 3: more grahas in the occupied sign, including the co-lord itself [IMPL].
  const na = grahasIn(chart, sa).length
  const nb = grahasIn(chart, sb).length
  if (na !== nb) return na > nb ? A : B
  // step 4: modality dual > fixed > movable.
  const ma = modalityRank(sa)
  const mb = modalityRank(sb)
  if (ma !== mb) return ma > mb ? A : B
  // step 5: "counting should be done up to the sign with bigger number": the larger count n from S to the co-lord's
  // sign, compared before the bphs ±1 exaltation/debilitation of the years (spec §5.3 step 5); same sign → tie.
  const countA = countToSign(S, sa)
  const countB = countToSign(S, sb)
  if (countA !== countB) return countA > countB ? A : B
  return A // step 7, final tie: the Parashari lord (MA/SA) [IMPL, as for knrao]
}

/** spec dashas §5.3 years(S): knrao 1..12, bphs 0..12. */
export function charaYears(S: SignIndex, chart: CharaChart, variant: 'knrao' | 'bphs'): { years: number; lord: PlanetId | 'both' } {
  const L = resolveCharaLord(S, chart, variant)
  if (L === 'both') return { years: 12, lord: 'both' } // spec dashas §5.3: BOTH_IN → 12
  return { years: rawYears(S, L, chart, variant), lord: L }
}

/** spec dashas §5.5 second-cycle years: `twelveMinusFirst` (DEFAULT) max(0, 12 − y1) or `repeatSame` y1. */
export function charaSecondCycleYears(y1: number, rule: 'twelveMinusFirst' | 'repeatSame'): number {
  return rule === 'twelveMinusFirst' ? Math.max(0, 12 - y1) : y1
}

export function charaDetails(chart: CharaChart, settings: CalcSettings): CharaDetails {
  const cs = settings.dasha.chara
  const asc = mod(chart.lagnaSign, 12)
  let forward = charaForward(asc) // spec dashas §5.2
  // spec dashas §5.9 chara.ketuInSeedReverses (UNVERIFIED): KE in the seed sign inverts the MD direction only.
  if (cs.ketuInSeedReverses && chart.planets.Ke.sign === asc) forward = !forward
  const years1: number[] = []
  const years2: number[] = []
  const lordUsed: (PlanetId | 'both')[] = []
  for (let s = 0; s < 12; s++) {
    const r = charaYears(s, chart, cs.variant)
    years1.push(r.years)
    lordUsed.push(r.lord)
    years2.push(charaSecondCycleYears(r.years, cs.secondCycle))
  }
  return { variant: cs.variant, forward, sequence: charaSequence(asc, forward), years1, years2, lordUsed }
}

/**
 * spec dashas §5.6: 12 equal children in adOrder(parent sign). A zero-length parent (§5.4/§5.5 0-year MD) still
 * gets its 12 children, each zero-length (D/12 = 0) and flagged by subdivide; hiding them is a UI matter (§5.4,
 * dashas Review log, ARCHITECTURE "Extension: dashas-ext" chara).
 */
export function charaChildren(parent: DashaPeriod): { children: ChildSpec[]; total: number } {
  const children = charaAdOrder(parent.key as SignIndex).map((s) => ({ key: s, weight: 1 }))
  return { children, total: 12 }
}

export interface CharaInput {
  jdBirthUt: JdUt
  lagnaLon: number
  chart: CharaChart
  /** The chart's calendar zone; required when Chara's effective year length is "calendarYear" (dashas §1.2.2, §1.2.3). */
  calendarZone?: DashaCalendarZone
}

/**
 * spec dashas §5 algorithm. No balance at birth: the Lagna-sign MD starts at jdBirthUt (spec §5.2). The year length is
 * `chara.yearLength`, or `dasha.yearLength` when that is 'inherit' (spec §1.2.3).
 */
export function chara(input: CharaInput, settings: CalcSettings, eph?: DashaEphemeris, eagerLevels = 2): DashaTree {
  const ctx = makeContext('chara', input.jdBirthUt, settings, eph, input.calendarZone)
  const warnings: ChartWarning[] = []
  validateChart(input.chart)
  const det = charaDetails(input.chart, settings)
  const maxAge = settings.dasha.dasha.maxAgeYears
  const total1 = det.years1.reduce((a, b) => a + b, 0)
  if (total1 <= 0) throw new DashaError('INTERNAL', 'chara: first cycle has zero length')
  const periods = layoutMahadashas(
    ctx,
    0,
    input.jdBirthUt,
    (i) => {
      const cycle = 1 + Math.floor(i / 12)
      const sign = det.sequence[i % 12] as SignIndex
      // spec dashas §5.5: cycle 2 uses years₂. Cycles 3, 4, … (only reachable when maxAgeYears exceeds the two-cycle
      // total) repeat the two-cycle pattern: odd cycles years₁, even cycles years₂ (§5.5 "Cycles 3, 4, …" [IMPL]).
      const tbl = cycle % 2 === 1 ? det.years1 : det.years2
      return { key: sign, years: tbl[sign] as number, cycle }
    },
    // spec dashas §5.5 / §1.5: cycle 1 is always complete; afterwards stop once the end reaches maxAgeYears.
    (endY, i) => i >= 11 && endY >= maxAge,
  )
  expandRecursive(ctx, periods, Math.min(eagerLevels, ctx.maxLevels) - 1, charaChildren)
  for (const p of periods) {
    if (p.zeroLength === true) {
      // spec dashas §5.4: a 0-year MD is emitted with zero duration and flagged; the UI hides it.
      warnings.push({
        code: 'DASHA_ZERO_LENGTH',
        severity: 'info',
        message: `Cara daśā: the ${signName(p.key as SignIndex)} mahādaśā of cycle ${p.cycle ?? 1} has zero length.`,
        source: 'dashas §5.4, §5.5',
        data: { sign: p.key as SignIndex, cycle: p.cycle ?? 1 },
      })
    }
  }
  const cs = settings.dasha.chara
  if (cs.variant === 'bphs') {
    warnings.push(unverified('Cara daśā (BPHS variant): the co-lord strength and exaltation readings are UNVERIFIED.', 'dashas §5.3, §8 item 8'))
  }
  if (cs.ketuInSeedReverses) {
    warnings.push(unverified('Cara daśā: Ketu-in-seed reversal of the MD order is UNVERIFIED.', 'dashas §5.9'))
  }
  if (cs.secondCycle === 'repeatSame') {
    warnings.push(unverified('Cara daśā: second cycle repeating the first-cycle years has no source (UNVERIFIED).', 'dashas §5.5'))
  }
  yearModelWarnings(ctx, warnings)
  const first = periods[0]
  return {
    system: 'chara',
    yearDays: ctx.yearDays,
    yearLength: ctx.yearLength, // effective (spec §1.2.3): never 'inherit'
    ...(ctx.calendar === null ? {} : { calendarZone: { ...ctx.calendar.zone } }),
    levelsComputed: Math.min(eagerLevels, ctx.maxLevels),
    maxLevels: ctx.maxLevels,
    seedLon: norm(input.lagnaLon),
    elapsedAtBirth: 0, // spec dashas §5.2: no balance at birth
    balanceYears: first === undefined ? 0 : first.endYearsFromBirth - first.startYearsFromBirth,
    periods,
    chara: det,
    jdBirthUt: input.jdBirthUt,
    warnings,
    seedSensitivity: null, // spec dashas §1.8: Chara has no balance at birth
  }
}

function unverified(message: string, source: string): ChartWarning {
  return { code: 'UNVERIFIED_RULE', severity: 'info', message, source }
}

function signName(s: SignIndex): string {
  return SIGN_NAMES[mod(s, 12)]?.english ?? String(s)
}

function validateChart(c: CharaChart): void {
  const ok = (s: number): boolean => Number.isInteger(s) && s >= 0 && s <= 11
  if (!ok(c.lagnaSign)) throw new DashaError('INVALID_INPUT', `chara: invalid lagna sign ${c.lagnaSign}`)
  for (const p of PLANET_IDS) {
    const pl = c.planets[p]
    if (!ok(pl.sign) || !(pl.deg >= 0 && pl.deg < 30)) throw new DashaError('INVALID_INPUT', `chara: invalid placement of ${p}`)
  }
}
