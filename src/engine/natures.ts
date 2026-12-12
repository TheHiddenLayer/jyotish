/**
 * Natural benefic / malefic natures of the nine grahas (docs/spec/functional.md §1 = strength §B0.3; plan E10 item 1,
 * D13). One implementation for the whole engine: `computeNatures` gives the records of `ChartResult.natures`, and
 * `planetNatures` (Shadbala's Pakṣa and Dṛk bala, Deeptādi) is the same computation as ±1. W1 owner E10a.
 *
 * Every output is discrete. `chartNatures` runs for every chart, polar charts included: it needs only the nine D1
 * longitudes, and it never throws on a valid chart (the equidistant tie of §1.3 step 4 has a fallback).
 */
import type { ChartWarning, NaturalNature, NaturesResult, PlanetId, PlanetNature, SevenPlanetId, StrengthSettings } from '@shared/types'
import { PLANET_IDS } from '@shared/types'
import { POINT_NAMES } from '@shared/constants'
import { norm } from './math'
import type { BaseChart, ChartContext } from './chart'

/** +1 benefic, −1 malefic (strength §B0.3), the numeric form Shadbala multiplies by. */
export type Nature = 1 | -1

/** The rule that decided a graha's nature (functional §1.2–1.3). */
export type NatureRuleId =
  | 'fixed-benefic'
  | 'fixed-malefic'
  | 'node-malefic'
  | 'moon-paksha'
  | 'mercury-alone'
  | 'mercury-majority'
  | 'mercury-any-malefic'
  | 'mercury-tie-nearest'
  | 'mercury-tie-nearest-equidistant'
  | 'mercury-tie-benefic'
  | 'mercury-tie-malefic'

/** Every rule id of functional §1.2–1.3, in the spec's order. */
export const NATURE_RULE_IDS: readonly NatureRuleId[] = [
  'fixed-benefic',
  'fixed-malefic',
  'node-malefic',
  'moon-paksha',
  'mercury-alone',
  'mercury-majority',
  'mercury-any-malefic',
  'mercury-tie-nearest',
  'mercury-tie-nearest-equidistant',
  'mercury-tie-benefic',
  'mercury-tie-malefic',
]

/** The Mercury settings of the strength unit (functional §1.3; defaults unchanged by D13). */
export type MercurySettings = Pick<StrengthSettings['common'], 'mercuryRule' | 'mercuryTieRule' | 'nodesCountForMercury'>

/** functional §0: sign(λ) = floor(norm360(λ) / 30), half-open (30° exactly is Taurus). */
function signOf(lon: number): number {
  return Math.floor(norm(lon) / 30)
}

/** functional §1.2 / strength §B0.3: waxing iff e = norm360(λMo − λSu) < 180 (exactly 180 is waning). */
export function isMoonWaxing(lonSu: number, lonMo: number): boolean {
  return norm(lonMo - lonSu) < 180
}

/** The full §1 computation: the `NaturesResult` and Mercury's deciding graha (for the §1.4 warning). */
export interface NaturesComputation {
  result: NaturesResult
  /** The deciding graha under `mercury-tie-nearest` (first of N in `PLANET_IDS` order), else null. */
  decidedBy: PlanetId | null
}

const record = (nature: NaturalNature, ruleId: NatureRuleId, coTenants: PlanetId[] = []): PlanetNature => ({
  nature,
  ruleId,
  basis: { coTenants, tieBreakUsed: ruleId.startsWith('mercury-tie-') },
})

/** The grahas other than Mercury. */
type NonMercury = Exclude<PlanetId, 'Me'>

/** functional §1.2: every graha except Mercury. */
function fixedNature(g: NonMercury, moonWaxing: boolean): PlanetNature {
  switch (g) {
    case 'Ju':
    case 'Ve':
      return record('benefic', 'fixed-benefic')
    case 'Su':
    case 'Ma':
    case 'Sa':
      return record('malefic', 'fixed-malefic')
    case 'Ra':
    case 'Ke':
      return record('malefic', 'node-malefic')
    case 'Mo':
      return record(moonWaxing ? 'benefic' : 'malefic', 'moon-paksha')
  }
}

type MercuryOutcome = { rec: PlanetNature; decidedBy: PlanetId | null }

/** functional §1.3: Mercury from its co-tenants (each with its §1.2 nature), with the deciding graha of a `nearest` tie. */
function mercuryNature(lons: Readonly<Record<PlanetId, number>>, others: Readonly<Record<NonMercury, PlanetNature>>, s: MercurySettings): MercuryOutcome {
  // Step 1: co-tenants in PLANET_IDS order; Rahu and Ketu only when they count.
  const S = signOf(lons.Me)
  const C = PLANET_IDS.filter(
    (g): g is NonMercury => g !== 'Me' && (s.nodesCountForMercury || (g !== 'Ra' && g !== 'Ke')) && signOf(lons[g]) === S,
  )
  const natureOf = (g: NonMercury): NaturalNature => others[g].nature
  const done = (nature: NaturalNature, ruleId: NatureRuleId, decidedBy: PlanetId | null = null): MercuryOutcome => ({
    rec: record(nature, ruleId, [...C]),
    decidedBy,
  })
  // Step 2: alone.
  if (C.length === 0) return done('benefic', 'mercury-alone')
  const m = C.filter((g) => natureOf(g) === 'malefic').length
  const b = C.length - m
  // Step 3: anyMalefic.
  if (s.mercuryRule === 'anyMalefic') return done(m > 0 ? 'malefic' : 'benefic', 'mercury-any-malefic')
  // Step 4: majority.
  if (m > b) return done('malefic', 'mercury-majority')
  if (b > m) return done('benefic', 'mercury-majority')
  // Tie: b = m, both > 0 since C is not empty.
  if (s.mercuryTieRule === 'benefic') return done('benefic', 'mercury-tie-benefic')
  if (s.mercuryTieRule === 'malefic') return done('malefic', 'mercury-tie-malefic')
  // `nearest`: d(g) = abs(λg − λMe), one subtraction of the chart's longitudes (normative; not signedDiff / norm180,
  // which can differ in the last bit). `norm` returns a longitude already in [0, 360) unchanged, so for chart
  // longitudes this is exactly the spec's expression.
  const lonMe = norm(lons.Me)
  const d = (g: NonMercury): number => Math.abs(norm(lons[g]) - lonMe)
  let dmin = Infinity
  for (const g of C) dmin = Math.min(dmin, d(g))
  const N = C.filter((g) => d(g) === dmin)
  const first = N[0]
  if (first === undefined) throw new Error('functional §1.3: empty nearest set (internal error)')
  const nature = natureOf(first)
  if (N.every((g) => natureOf(g) === nature)) return done(nature, 'mercury-tie-nearest', first)
  return done('benefic', 'mercury-tie-nearest-equidistant')
}

/**
 * functional §1.2–1.3 for the nine grahas. `lons` are the D1 sidereal longitudes (chart longitudes lie in [0, 360));
 * `s` the strength unit's Mercury settings.
 */
export function computeNatures(lons: Readonly<Record<PlanetId, number>>, s: MercurySettings): NaturesComputation {
  const waxing = isMoonWaxing(lons.Su, lons.Mo)
  const others = {} as Record<NonMercury, PlanetNature>
  for (const g of PLANET_IDS) if (g !== 'Me') others[g] = fixedNature(g, waxing)
  const me = mercuryNature(lons, others, s)
  const byPlanet = {} as Record<PlanetId, PlanetNature>
  for (const g of PLANET_IDS) byPlanet[g] = g === 'Me' ? me.rec : others[g]
  return { result: { byPlanet }, decidedBy: me.decidedBy }
}

/**
 * strength §B0.3 natures of the seven grahas as ±1 (Pakṣa and Dṛk bala, Deeptādi). The same computation as
 * `computeNatures`; the nodes are malefic and are only Mercury's co-tenants here.
 */
export function planetNatures(lons: Readonly<Record<PlanetId, number>>, common: MercurySettings): Record<SevenPlanetId, Nature> {
  const n = computeNatures(lons, common).result.byPlanet
  const v = (g: SevenPlanetId): Nature => (n[g].nature === 'benefic' ? 1 : -1)
  return { Su: v('Su'), Mo: v('Mo'), Ma: v('Ma'), Me: v('Me'), Ju: v('Ju'), Ve: v('Ve'), Sa: v('Sa') }
}

/** functional §1.4 message texts. */
function tieMessage(decidedBy: PlanetId | null): string {
  if (decidedBy === null) {
    return "Mercury's benefic and malefic co-tenants were equal in number and the nearest of them were equally far, so Mercury is taken as benefic (this program's rule)."
  }
  return (
    `Mercury's natural nature was decided by its nearest co-tenant, ${POINT_NAMES[decidedBy].english}, because its benefic and malefic ` +
    'co-tenants were equal in number. This tie-break (V. P. Jain) has not been checked against its primary source.'
  )
}

/**
 * functional §1.4 `NATURE_TIE_BREAK` (info): only when Mercury was decided by the `nearest` tie-break
 * (`mercury-tie-nearest` or `mercury-tie-nearest-equidistant`), never for the tie rules the user chose.
 */
export function natureTieWarning(c: NaturesComputation): ChartWarning | null {
  const ruleId = c.result.byPlanet.Me.ruleId
  if (ruleId !== 'mercury-tie-nearest' && ruleId !== 'mercury-tie-nearest-equidistant') return null
  return {
    code: 'NATURE_TIE_BREAK',
    severity: 'info',
    message: tieMessage(c.decidedBy),
    source: 'functional §1.4',
    data: { ruleId, decidedBy: c.decidedBy },
  }
}

/**
 * `ChartResult.natures` (functional §1.1): always computed, from the chart's nine D1 longitudes and the strength
 * unit's Mercury settings. Appends the §1.4 warning (at most one) to the chart's warning list.
 */
export function chartNatures(ctx: ChartContext, _chart: BaseChart): NaturesResult {
  const c = computeNatures(ctx.lons, ctx.settings.strength.common)
  const w = natureTieWarning(c)
  if (w !== null) ctx.warnings.push(w)
  return c.result
}
