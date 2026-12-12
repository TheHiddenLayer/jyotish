/**
 * OV1 + OV2: the lords of the twelve bhāvas and where their chains end, `ChartResult.bhavesha`
 * (docs/spec/redesign/IR-OV.md; contract docs/spec/redesign/IC.md §4, §9). Owner IR-OV.
 *
 * - OV1 (§2): for each whole-sign house h counted from the reference sign, its sign, its single Parāśarī lord (the
 *   nodes own no sign), the house the lord occupies, the same sign counted from h itself, and the grahas in h.
 * - OV2 (§3): the map h → house of h's lord, walked from every house to its terminal (the lord at home, an exchange or
 *   a longer cycle). A two-member cycle is exactly a parivartana; its record names the chart's yoga item.
 * - The reference (§4.1) is the Lagna for a known birth time; under an unknown time, the Candra lagna when no graha
 *   changes sign over the day (ruling R-N), and no record otherwise.
 *
 * Every value reads the chart's own `sign` fields; no degree, speed, dignity or setting decides anything. The only
 * degree-dependent output is the listing order of a house's occupants (§2.4).
 */
import type { BhaveshaHouse, BhaveshaResult, PlanetId, SevenPlanetId, SignIndex } from '@shared/types'
import { PLANET_IDS } from '@shared/types'
import { SIGN_LORD } from '@shared/constants'
import { houseFrom } from '@shared/astro/houseFrom'
import { kthSign } from './math'
import type { BaseChart, ChartContext } from './chart'

type BhaveshaReference = BhaveshaResult['reference']

/** §5: the rule line's sources, one fixed string per reference. */
const BHAVESHA_SOURCE: Readonly<Record<BhaveshaReference, string>> = {
  lagna: 'BPHS 24; lords BPHS 4.6–4.24; count from the bhāva PD 15.7, 15.20; 6/8/12 PD 15.5; exchange PD 6.32',
  moon: 'BPHS 74.5–9 (from the Candra lagna); BPHS 24; lords BPHS 4.6–4.24; count from the bhāva PD 15.7, 15.20; 6/8/12 PD 15.5; exchange PD 6.32',
}

/** §4.1: the unknown-time keys that withhold the record when any of them varies (all nine grahas, the nodes included). */
const SIGN_KEYS: readonly string[] = PLANET_IDS.map((p) => `bodies.${p}.sign`)

/** §1: the single Parāśarī lord of a sign. */
function lordOf(sign: SignIndex): SevenPlanetId {
  const lord = SIGN_LORD[sign]
  if (lord === undefined) throw new RangeError(`bhavesha: no lord for sign ${sign}`)
  return lord
}

/** §2.2: the count from the bhāva when it is 6, 8 or 12; otherwise null. */
function dusthanaFrom(count: number): 6 | 8 | 12 | null {
  return count === 6 || count === 8 || count === 12 ? count : null
}

const canon = (p: PlanetId): number => PLANET_IDS.indexOf(p)

/**
 * §2–§3, §5: the record counted from `refSign`. `bodies` gives each graha's sign and longitude (the longitude orders
 * the occupants only); `yogaKeys` holds the keys of the chart's yoga items (empty when the chart has no `yogas`).
 */
export function bhaveshaFrom(
  reference: BhaveshaReference,
  refSign: SignIndex,
  bodies: Readonly<Record<PlanetId, { sign: SignIndex; lon: number }>>,
  yogaKeys: ReadonlySet<string>,
): BhaveshaResult {
  // §2.2, §2.4: the rows; occupants by ascending longitude, ties (equal doubles) in CANON order
  const byLon = [...PLANET_IDS].sort((a, b) => bodies[a].lon - bodies[b].lon || canon(a) - canon(b))
  const houses: BhaveshaHouse[] = []
  for (let h = 1; h <= 12; h++) {
    const sign = kthSign(refSign, h)
    const lord = lordOf(sign)
    const lordHouse = houseFrom(bodies[lord].sign, refSign)
    const countFromHouse = houseFrom(bodies[lord].sign, sign)
    houses.push({
      h,
      sign,
      lord,
      lordHouse,
      countFromHouse,
      ownHouse: lordHouse === h,
      dusthanaFrom: dusthanaFrom(countFromHouse),
      occupants: byLon.filter((p) => bodies[p].sign === sign),
    })
  }

  // §3.1: the map f(h) = houses[h − 1].lordHouse, read from the rows
  const row = (h: number): BhaveshaHouse => {
    const x = houses[h - 1]
    if (x === undefined) throw new RangeError(`bhavesha: no house ${h}`)
    return x
  }
  const f = (h: number): number => row(h).lordHouse

  // §3.2: the walk from every house up to and including its first repeated house; the cycle it reaches is named by
  // that cycle's smallest member
  const paths: number[][] = []
  const cycleMin: number[] = []
  for (let h = 1; h <= 12; h++) {
    const path = [h]
    const seen = new Set(path)
    let x = f(h)
    while (!seen.has(x)) {
      path.push(x)
      seen.add(x)
      x = f(x)
    }
    path.push(x)
    paths.push(path)
    let m = x
    for (let y = f(x); y !== x; y = f(y)) m = Math.min(m, y)
    cycleMin.push(m)
  }

  // §3.3, §3.4: terminals by first member; members from the smallest house in the map's direction; one exchange record
  // per two-member terminal, naming the chart's parivartana item
  const firsts = [...new Set(cycleMin)].sort((a, b) => a - b)
  const terminals: BhaveshaResult['cycles']['terminals'] = []
  const exchanges: BhaveshaResult['exchanges'] = []
  for (const m0 of firsts) {
    const members = [m0]
    for (let y = f(m0); y !== m0; y = f(y)) members.push(y)
    const basin: number[] = []
    for (let h = 1; h <= 12; h++) if (cycleMin[h - 1] === m0) basin.push(h)
    terminals.push({ members, kind: members.length === 1 ? 'own' : members.length === 2 ? 'exchange' : 'cycle', basin })
    if (members.length === 2) {
      const b = f(m0)
      const la = row(m0).lord
      const lb = row(b).lord
      const key = canon(la) < canon(lb) ? `parivartana:${la}-${lb}` : `parivartana:${lb}-${la}`
      exchanges.push({ a: m0, b, yogaKey: yogaKeys.has(key) ? key : null })
    }
  }
  const terminalOf = cycleMin.map((m) => firsts.indexOf(m))

  return { reference, houses, cycles: { terminals, terminalOf, paths }, exchanges, source: BHAVESHA_SOURCE[reference] }
}

/** §6: the keys of the chart's yoga items, empty when the chart has no `yogas`. */
export function chartYogaKeys(chart: BaseChart): ReadonlySet<string> {
  return new Set(chart.yogas?.yogas.map((y) => y.key))
}

/**
 * The seam (IC §9; IR-OV §4.1), called after the yogas seam. `varying`: for an unknown birth time, the unknown-time
 * keys of the base chart (`UnknownTimeExtension.varying`); an unknown-time chart without them is a contract error.
 */
export function chartBhavesha(ctx: ChartContext, chart: BaseChart, varying: ReadonlySet<string> | undefined): BhaveshaResult | undefined {
  if (ctx.input.timeKnown !== false) return bhaveshaFrom('lagna', chart.lagna.sign, chart.bodies, chartYogaKeys(chart))
  if (varying === undefined) throw new Error('bhavesha: an unknown-time chart needs its varying keys (IR-OV §4.1)')
  if (SIGN_KEYS.some((k) => varying.has(k))) return undefined
  return bhaveshaFrom('moon', chart.bodies.Mo.sign, chart.bodies, chartYogaKeys(chart))
}
