/**
 * Shared helpers of the matching tests (spec docs/spec/compatibility.md). These build engine inputs (representative
 * longitudes, synthetic partners, settings patches). The one exception is `bruteKuja`, a second implementation of
 * the natal Kuja definitions (§3.4, §4.3, §4.5, enumerated literally rather than by the engine's §4.6 factorisation)
 * that the tests compare the engine with; expected values themselves come from the spec, the fixtures or hand
 * evaluation.
 */
import type { CalcSettings, DeepPartial, KujaResult } from '@shared/types'
import { assessKuja, KUJA_CANCELLATION_RULES, KUJA_HOUSE_SETS, type KujaAssessment, type KujaInput } from '@engine/kuja'
import { moonProfile, type MatchPartner } from '@engine/matching'
import { mergeCalcSettings } from '@engine/settings'

/** Sign ids in index order (compatibility §0.2). */
export const SIGN_IDS = ['Ar', 'Ta', 'Ge', 'Cn', 'Le', 'Vi', 'Li', 'Sc', 'Sg', 'Cp', 'Aq', 'Pi'] as const

export function signIdx(id: string): number {
  const i = (SIGN_IDS as readonly string[]).indexOf(id)
  if (i < 0) throw new Error(`unknown sign id ${id}`)
  return i
}

/** A fixture settings patch with dotted keys ({"matching.kuja.houseSet": "union"}) as a nested CalcSettings patch. */
export function patchOf(dotted: Record<string, unknown> | undefined): DeepPartial<CalcSettings> {
  const out: Record<string, unknown> = {}
  for (const [path, value] of Object.entries(dotted ?? {})) {
    const parts = path.split('.')
    let node = out
    for (const k of parts.slice(0, -1)) node = (node[k] ??= {}) as Record<string, unknown>
    node[parts[parts.length - 1] as string] = value
  }
  return out as DeepPartial<CalcSettings>
}

export const settingsOf = (dotted?: Record<string, unknown>): CalcSettings => mergeCalcSettings(patchOf(dotted))

/** Centre of pada q (0..107): (q + ½)·10/3 degrees. */
export const padaCentre = (q: number): number => ((q + 0.5) * 10) / 3

/** A longitude inside nakshatra `nak` (0..26), at the centre of its pada `pada` (1..4). */
export const nakLon = (nak: number, pada = 1): number => padaCentre(nak * 4 + pada - 1)

/** A longitude in sign `s` at `deg` degrees. */
export const signLon = (s: number, deg = 10): number => 30 * s + deg

/** The first pada centre (q = 0..107) whose Moon profile satisfies `pred`, or throws. */
export function lonWhere(pred: (lon: number) => boolean, what: string): number {
  for (let q = 0; q < 108; q++) {
    const lon = padaCentre(q)
    if (pred(lon)) return lon
  }
  throw new Error(`no pada centre with ${what}`)
}

/** The natal Kuja in which Mars is in no house of the set from any reference (a neutral partner for kūṭa tests). */
export function neutralKujaAssessment(settings: CalcSettings): KujaAssessment {
  // lagneVyaye {1,4,7,8,12} / dhaneVyaye / union all exclude houses 3, 5, 6, 9, 10, 11: Mars 3rd from every reference.
  const input: KujaInput = { signs: { As: 0, Mo: 0, Ve: 0, Ma: 2, Ju: 5, Me: 5 }, chalit: { Ma: 3, Mo: 1, Ve: 1 }, timeKnown: true, daySigns: null }
  return assessKuja(input, settings)
}

/** A KujaResult in which Mars is in no house of the set from any reference (a neutral natal Kuja for kūṭa tests). */
export function neutralKuja(settings: CalcSettings): KujaResult {
  return neutralKujaAssessment(settings).result
}

/** The two MatchPartner fields of a natal Kuja assessment (the result and its has(P), cancelled(P), §3.4). */
export function kujaOf(a: KujaAssessment): Pick<MatchPartner, 'kuja' | 'kujaStatus'> {
  return { kuja: a.result, kujaStatus: { has: a.has, cancelled: a.cancelled } }
}

/**
 * A synthetic Moon speed, °/day (within the Moon's real 11.76–15.40, compatibility §5.1): with it the §5.1 time over
 * an arc is exactly t = arcmin·24/12 = 2·arcmin minutes, so expected messages are hand arithmetic.
 */
export const TEST_MOON_SPEED = 12

/**
 * A synthetic partner at Moon longitude `lon` (known birth time, neutral natal Kuja unless given). A given `kuja` needs
 * its `kujaStatus` (use `kujaOf`), so the two can never disagree.
 */
export function partnerAt(lon: number, settings: CalcSettings, opts: Partial<Omit<MatchPartner, 'profile'>> = {}): MatchPartner {
  if ((opts.kuja === undefined) !== (opts.kujaStatus === undefined)) throw new Error('partnerAt: give kuja and kujaStatus together (kujaOf)')
  const neutral = kujaOf(neutralKujaAssessment(settings))
  return {
    profile: moonProfile(lon),
    navamsaLordStrong: opts.navamsaLordStrong ?? false,
    kuja: opts.kuja ?? neutral.kuja,
    kujaStatus: opts.kujaStatus ?? neutral.kujaStatus,
    moonSpeed: opts.moonSpeed ?? TEST_MOON_SPEED,
    timeKnown: opts.timeKnown ?? true,
    unknownTimeCounts: opts.unknownTimeCounts ?? null,
    day: opts.day ?? null,
  }
}

/**
 * compatibility §3.4, §4.3 and §4.5 written out literally for the tests (not the §4.6 factorisation the engine uses):
 * every possibility σ (one sign per planet from its day signs, one house per configured reference) is enumerated, and
 * each field is read off its definition. Not for the no-unknownTime case (12⁵ sign combinations; §4.6 closed form).
 */
export function bruteKuja(input: KujaInput, s: CalcSettings): { result: KujaResult; has: boolean | null; cancelled: boolean | null } {
  const k = s.matching.kuja
  const set = new Set(KUJA_HOUSE_SETS[k.houseSet])
  const refs = (['As', 'Mo', 'Ve'] as const).filter((r) => k.references.includes(r))
  const rules = KUJA_CANCELLATION_RULES.filter((r) => k.cancellations.includes(r.value))
  if (!input.timeKnown && input.daySigns === null) throw new Error('bruteKuja: no day signs (use the §4.6 closed form)')
  const unavailable = refs.filter((r) => !input.timeKnown && (k.houseBasis === 'chalit' || r === 'As'))
  const g = input.signs
  const S = input.timeKnown || input.daySigns === null ? { Mo: [g.Mo], Ma: [g.Ma], Ve: [g.Ve], Ju: [g.Ju], Me: [g.Me] } : input.daySigns
  const mod12 = (x: number): number => ((x % 12) + 12) % 12
  type Sig = { Mo: number; Ma: number; Ve: number; Ju: number; Me: number }
  const houseOptions = (r: 'As' | 'Mo' | 'Ve', sig: Sig): number[] => {
    if (unavailable.includes(r)) return [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]
    if (k.houseBasis === 'chalit') return [mod12(input.chalit.Ma - (r === 'As' ? 1 : input.chalit[r])) + 1]
    return [mod12(sig.Ma - (r === 'As' ? g.As : sig[r])) + 1]
  }
  const holds = (rule: (typeof rules)[number], h: number, sig: Sig): boolean => rule.holds({ h, s: sig.Ma, ju: sig.Ju, mo: sig.Mo, me: sig.Me, settings: s })
  const pairs = new Map<string, [Sig, number][]>(refs.map((r) => [r, []]))
  const hasS: boolean[] = []
  const cancS: boolean[] = []
  const agree = (xs: boolean[]): boolean | null => (xs.every((x) => x) ? true : xs.every((x) => !x) ? false : null)
  for (const Mo of S.Mo)
    for (const Ma of S.Ma)
      for (const Ve of S.Ve)
        for (const Ju of S.Ju)
          for (const Me of S.Me) {
            const sig: Sig = { Mo, Ma, Ve, Ju, Me }
            let combos: number[][] = [[]]
            for (const r of refs) combos = combos.flatMap((c) => houseOptions(r, sig).map((h) => [...c, h]))
            for (const hs of combos) {
              refs.forEach((r, i) => pairs.get(r)?.push([sig, hs[i] as number]))
              const inSet = refs.filter((_, i) => set.has(hs[i] as number))
              hasS.push(inSet.length > 0)
              cancS.push(inSet.every((r) => rules.some((rule) => holds(rule, hs[refs.indexOf(r)] as number, sig))))
            }
          }
  const byReference: KujaResult['byReference'] = {}
  for (const r of refs) {
    const ps = pairs.get(r) ?? []
    const houses = [...new Set(ps.map(([, h]) => h))].sort((a, b) => a - b)
    const inPairs = ps.filter(([, h]) => set.has(h))
    byReference[r] = {
      houses,
      inSet: agree(houses.map((h) => set.has(h))),
      cancelledBy: inPairs.length === 0 ? [] : rules.filter((rule) => inPairs.every(([sig, h]) => holds(rule, h, sig))).map((rule) => rule.ruleId),
      cancelled: inPairs.length === 0 ? false : agree(inPairs.map(([sig, h]) => rules.some((rule) => holds(rule, h, sig)))),
    }
  }
  // §4.5 `holds` (Wave 2A close): 'always' iff applies; 'never' iff it holds in no in-set pair of any reference.
  const holdsSomewhere = (rule: (typeof rules)[number]): boolean => refs.some((r) => (pairs.get(r) ?? []).some(([sig, h]) => set.has(h) && holds(rule, h, sig)))
  const cancellations = rules.map((rule) => {
    const references = refs.filter((r) => byReference[r]?.cancelledBy.includes(rule.ruleId) === true)
    const extent = references.length > 0 ? ('always' as const) : holdsSomewhere(rule) ? ('sometimes' as const) : ('never' as const)
    return { ruleId: rule.ruleId, source: rule.source, applies: references.length > 0, references, holds: extent }
  })
  return {
    result: { houseSet: k.houseSet, houseBasis: k.houseBasis, houses: [...KUJA_HOUSE_SETS[k.houseSet]], references: [...refs], unavailable, byReference, cancellations },
    has: agree(hasS),
    cancelled: agree(cancS),
  }
}
