/**
 * Argalā and virodhārgalā (spec docs/spec/points.md §7). W1 owner E9.
 *
 * Thirteen references (whole-sign houses 1..12 from the Lagna, then the Ārūḍha Lagna), five entries each: the primary
 * pairs [2,12] [4,10] [11,3], the secondary [5,9], and vipareeta [3,11] (3 or more natural malefics in the 3rd,
 * obstructed by the grahas in the 11th on North Star §2.11 alone; two Jaimini commentators say it is never obstructed:
 * spec §10 D-18, DISPUTED).
 * Counts decide; equal counts are a tie (strength is not compared, `points.argala.tieBreak = 'none'`). Node reversal is
 * off by default; `ketuReversal` reverses the counting at a sign holding Ketu and, with `rahuReversal`, Rahu too.
 */
import type {
  ArgalaAtReference,
  ArgalaEntry,
  ArgalaOutcome,
  ArgalaReference,
  ArgalaResult,
  ArgalaReversal,
  ArgalaRuleId,
  PlanetId,
  PointsSettings,
  SignIndex,
  StrengthSettings,
} from '@shared/types'
import { PLANET_IDS } from '@shared/types'
import type { BaseChart, ChartContext } from './chart'
import { mod, splitLongitude } from './math'
import { planetNatures } from './natures'

/** The argalā settings (`points.argala`). */
export type ArgalaSettings = PointsSettings['argala']

/**
 * points §7.3 `malefic(p)`: Su, Ma, Sa, Ra, Ke malefic; Ju, Ve benefic; Moon malefic unless waxing (norm(λMo − λSu) <
 * 180, strength §B0.3); Mercury by functional §1.3 under `strength.common`, whose `nearest` tie-break compares the exact
 * distance abs(λg − λMe) (normative; strength §B0.3 has used it too since its change F4, functional §1.2). One
 * implementation:
 * `planetNatures` (natures.ts) for the seven grahas, plus the nodes, which are always malefic.
 */
export function argalaMalefics(lons: Readonly<Record<PlanetId, number>>, common: StrengthSettings['common']): Record<PlanetId, boolean> {
  const n = planetNatures(lons, common)
  return { Su: n.Su < 0, Mo: n.Mo < 0, Ma: n.Ma < 0, Me: n.Me < 0, Ju: n.Ju < 0, Ve: n.Ve < 0, Sa: n.Sa < 0, Ra: true, Ke: true }
}

/** points §7.4: the effective reversal mode. `rahuReversal` acts only together with `ketuReversal`. */
export function argalaReversalMode(s: ArgalaSettings): ArgalaReversal {
  if (!s.ketuReversal) return 'none'
  return s.rahuReversal ? 'nodes' : 'ketu'
}

/** The pairs of points §7.2, in output order: [argalā house, obstruction house], rule, secondary. */
const PAIRS: readonly { houses: [number, number]; rule: ArgalaRuleId; secondary: boolean }[] = [
  { houses: [2, 12], rule: 'points.argala.primary', secondary: false },
  { houses: [4, 10], rule: 'points.argala.primary', secondary: false },
  { houses: [11, 3], rule: 'points.argala.primary', secondary: false },
  { houses: [5, 9], rule: 'points.argala.secondary', secondary: true },
  { houses: [3, 11], rule: 'points.argala.vipareeta', secondary: false },
]

/** points §7.5: outcome by count. */
export function argalaOutcome(givers: number, obstructors: number): ArgalaOutcome {
  if (givers === 0) return 'none'
  if (obstructors === 0 || givers > obstructors) return 'argala'
  if (givers === obstructors) return 'tie'
  return 'obstructed'
}

/**
 * points §7.3–7.5: the five entries at one reference sign. `signs` holds the D1 sign of each graha (occupancy, §0.3
 * `occ`); `malefic` the §7.3 natures.
 */
export function argalaAtSign(
  refSign: SignIndex,
  signs: Readonly<Record<PlanetId, SignIndex>>,
  malefic: Readonly<Record<PlanetId, boolean>>,
  settings: ArgalaSettings,
): Omit<ArgalaAtReference, 'reference'> {
  const R = mod(refSign, 12)
  const occ = (S: SignIndex): PlanetId[] => PLANET_IDS.filter((p) => signs[p] === S)
  const here = occ(R)
  // §7.4: reversed(R) = ketuReversal and (Ke ∈ occ(R) or (rahuReversal and Ra ∈ occ(R))); a sign never holds both nodes
  const reversed = settings.ketuReversal && (here.includes('Ke') || (settings.rahuReversal && here.includes('Ra')))
  const reversedBy: 'Ke' | 'Ra' | null = !reversed ? null : here.includes('Ke') ? 'Ke' : 'Ra'
  // §0.2 kth(X, n) = (X + n − 1) mod 12; kthRev(X, n) = (X − (n − 1)) mod 12
  const cnt = (n: number): SignIndex => (reversed ? mod(R - (n - 1), 12) : mod(R + n - 1, 12))

  const s3 = cnt(3)
  const in3 = occ(s3)
  const mal3 = in3.filter((p) => malefic[p])
  const vip = mal3.length >= 3 // BPHS 31.2–9 "3 or more"; JUS 1.1.6 "more than two" (§10 D-12)

  const entries: ArgalaEntry[] = PAIRS.map(({ houses, rule, secondary }) => {
    const [n, m] = houses
    const sn = cnt(n)
    const sm = cnt(m)
    let givers: PlanetId[]
    let obstructors: PlanetId[]
    if (rule === 'points.argala.vipareeta') {
      // §7.3 entry 5 [3,11]: the 3rd's malefics give argalā only when there are 3 or more; every graha in the 11th
      // obstructs it. Authority: North Star §2.11 alone ("…3rd, 9th and 11th respectively"). JUS-SB and P. S. Sastri
      // say this argalā has no obstruction; Santhanam's note on the 11th is ambiguous (§7.1). §10 D-18, DISPUTED.
      givers = vip ? mal3 : []
      obstructors = occ(sm)
    } else {
      givers = occ(sn)
      // §7.3: under vipareeta the 3rd's malefics give argalā instead of obstructing the 11th (stated outright only by
      // PVR §10.6; §10 D-13, DISPUTED: read literally, North Star §2.11, the BPHS verse, PSS and JUS-SB have them
      // obstruct too; Santhanam's p. 314 gloss is ambiguous); its other grahas still do
      obstructors = n === 11 && vip ? in3.filter((p) => !malefic[p]) : occ(sm)
    }
    return {
      houses: [n, m],
      signs: [sn, sm],
      givers,
      obstructors,
      counts: { givers: givers.length, obstructors: obstructors.length },
      rule,
      outcome: argalaOutcome(givers.length, obstructors.length),
      secondary,
    }
  })
  return { sign: R, reversed, reversedBy, entries }
}

/** Inputs of `computeArgala` (points §0.3). */
export interface ArgalaInput {
  lagnaSign: SignIndex
  /** D1 Ārūḍha Lagna sign (A1, jaimini-misc §7). */
  alSign: SignIndex
  /** D1 sign of each graha. */
  signs: Readonly<Record<PlanetId, SignIndex>>
  /** §7.3 natural natures (`argalaMalefics`). */
  malefic: Readonly<Record<PlanetId, boolean>>
  settings: ArgalaSettings
}

/** points §7.2, §8: the 13 references (houses 1..12 from the Lagna, then AL), 5 entries each. */
export function computeArgala(input: ArgalaInput): ArgalaResult {
  const refs: { reference: ArgalaReference; sign: SignIndex }[] = []
  for (let h = 1; h <= 12; h++) refs.push({ reference: h, sign: mod(input.lagnaSign + h - 1, 12) })
  refs.push({ reference: 'AL', sign: input.alSign })
  return {
    reversal: argalaReversalMode(input.settings),
    byReference: refs.map(({ reference, sign }) => ({ reference, ...argalaAtSign(sign, input.signs, input.malefic, input.settings) })),
  }
}

/** `ChartResult.argala` (points §8): always computed, from the chart's D1 signs, natures and Ārūḍha Lagna. */
export function chartArgala(ctx: ChartContext, chart: BaseChart): ArgalaResult {
  const signs = {} as Record<PlanetId, SignIndex>
  for (const p of PLANET_IDS) signs[p] = splitLongitude(ctx.lons[p]).sign
  return computeArgala({
    lagnaSign: splitLongitude(ctx.lagna.lon).sign,
    alSign: chart.arudhas.al,
    signs,
    malefic: argalaMalefics(ctx.lons, ctx.settings.strength.common),
    settings: ctx.settings.points.argala,
  })
}
