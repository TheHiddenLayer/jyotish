import { resolve } from 'node:path'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import type { CalcSettings, GeoPosition } from '@shared/types'
import { ephemerisRange, initEphemeris, moonEventsBetween, nextSunEvent, sunriseSearchStart } from '@engine/ephemeris'
import { mergeCalcSettings } from '@engine/settings'

/**
 * astro-core §6.2.1 "No true event lies between a rejected result and the next search" (Port-C rulings C47, C88,
 * C115): the premise of the argument for rule 7 (c), tested over the rows of "Measured". A pass-through wrapper of the
 * module's own `rise_trans` and `rise_trans_true_hor` logs every SE search the engine makes, with its result; nothing
 * is planted. This is the check of `$SCRATCH/port/c/c1-w3/slowrows.mjs` moved into the repo (C115).
 */
interface Search {
  ipl: number
  rise: boolean
  start: number
  /** SE's result, or null for its flag −2 (no event). */
  result: number | null
}
const hook = vi.hoisted(() => ({ log: [] as Search[] }))
vi.mock('sweph', async (importOriginal) => {
  const m = await importOriginal<typeof import('sweph')>()
  const logged = (r: ReturnType<typeof m.rise_trans>, start: number, ipl: number, rsmi: number): ReturnType<typeof m.rise_trans> => {
    hook.log.push({ ipl, rise: (rsmi & m.constants.SE_CALC_RISE) !== 0, start, result: r.flag === -2 ? null : r.data })
    return r
  }
  return {
    ...m,
    rise_trans: (...a: Parameters<typeof m.rise_trans>) => logged(m.rise_trans(...a), a[0], a[1], a[4]),
    rise_trans_true_hor: (...a: Parameters<typeof m.rise_trans_true_hor>) => logged(m.rise_trans_true_hor(...a), a[0], a[1], a[4]),
  }
})
// The test's own altitudes and band come from the module itself, never logged.
const { azalt, calc_ut, constants: SE, refrac_extended, set_topo } = await vi.importActual<typeof import('sweph')>('sweph')

const EPHE = resolve('resources/ephe')
beforeAll(() => initEphemeris(EPHE))

const DEG = Math.PI / 180
/** astro-core §6.2.1 (5a) the direction test's half-step, (5b) the band's margin, (7c) the march's least step. */
const HALF_STEP_DAYS = 2 ** -13
const MARGIN_DEG = 0.01
const LEAST_STEP_DAYS = 2 ** -16
/** SE's radii of the Sun and the Moon, km (§6.2.1 (4)). */
const RADIUS_KM: Readonly<Record<number, number>> = { [SE.SE_SUN]: 696000, [SE.SE_MOON]: 1737.5 }

/** The band of §6.2.1 rules (1)–(3), (5b), (6), written again from the spec: L, U (before the margin) and the fold. */
function band(a: number, P: number, T: number): { L: number; U: number; fold: boolean } {
  const dip = a > 0
  const H = dip ? 0.0001 + refrac_extended(0, a, P, T, 0.0065, SE.SE_TRUE_TO_APP).extended[3] : 0
  const Pa = P === 0 ? 1013.25 * Math.pow(1 - (0.0065 * a) / 288, 5.255) : P
  const app = (h: number): number => refrac_extended(h, a, Pa, T, 0.0065, SE.SE_TRUE_TO_APP).data
  let k = 1
  while (app(H + 1 - k * 2 ** -10) >= H) k += 1
  let below = H + 1 - k * 2 ** -10
  let hg = H + 1 - (k - 1) * 2 ** -10
  for (let i = 0; i < 50; i += 1) {
    const m = (below + hg) / 2
    if (app(m) >= H) hg = m
    else below = m
  }
  const L = Math.min(H, hg)
  let fold = false
  for (let j = 1; !fold && L - MARGIN_DEG - j * 2 ** -10 >= -10; j += 1) fold = app(L - MARGIN_DEG - j * 2 ** -10) >= H
  return { L, U: Math.max(H, hg), fold }
}

interface Row {
  /** The row as "Measured" names it. */
  name: string
  ipl: number
  P: number
  T: number
  /** The observer's altitude, m: above 0 with `useElevation` and so the dip rule; 0 at sea level. */
  a: number
  places: readonly (readonly [number, number])[]
  /** The windows: 2026–2027 every 3 days (244), 2026 daily (365) or 2026–2027 daily (730). */
  windows: 'every 3 days' | '2026 daily' | 'daily'
}

/** The rows of §6.2.1 "Measured" in air with a fold: its tables of the Sun, of the Moon and of SE's slow search. */
const ROWS: readonly Row[] = [
  { name: '1013.25 hPa, −40 °C, 45° N 0° E, 1000 m, dip', ipl: SE.SE_SUN, P: 1013.25, T: -40, a: 1000, places: [[45, 0]], windows: 'every 3 days' },
  { name: '1013.25 hPa, −40 °C, 60° N 0° E, 1000 m, dip', ipl: SE.SE_SUN, P: 1013.25, T: -40, a: 1000, places: [[60, 0]], windows: 'every 3 days' },
  { name: '1013.25 hPa, −40 °C, daily, 63.5°, 64.5°, 66°, 68° N 0° E, 1000 m, dip', ipl: SE.SE_SUN, P: 1013.25, T: -40, a: 1000, places: [[63.5, 0], [64.5, 0], [66, 0], [68, 0]], windows: 'daily' },
  { name: '1013.25 hPa, −50 °C, daily, 66° and 68° N 0° E, sea level', ipl: SE.SE_SUN, P: 1013.25, T: -50, a: 0, places: [[66, 0], [68, 0]], windows: 'daily' },
  { name: '1013.25 hPa, −50 °C, 23.18° N 75.77° E, 1000 m, dip', ipl: SE.SE_SUN, P: 1013.25, T: -50, a: 1000, places: [[23.18, 75.77]], windows: 'every 3 days' },
  { name: '1100 hPa, −50 °C, 45° N 0° E, 1000 m, dip', ipl: SE.SE_SUN, P: 1100, T: -50, a: 1000, places: [[45, 0]], windows: 'every 3 days' },
  { name: '1100 hPa, −100 °C, 23.18° N 75.77° E, 1000 m, dip', ipl: SE.SE_SUN, P: 1100, T: -100, a: 1000, places: [[23.18, 75.77]], windows: 'every 3 days' },
  { name: '1100 hPa, −100 °C, 64.9° N 75.7683° E, 1000 m, dip', ipl: SE.SE_SUN, P: 1100, T: -100, a: 1000, places: [[64.9, 75.7683]], windows: 'every 3 days' },
  { name: '1013.25 hPa, −100 °C, 64.9° N 75.7683° E, 300 m, dip', ipl: SE.SE_SUN, P: 1013.25, T: -100, a: 300, places: [[64.9, 75.7683]], windows: 'every 3 days' },
  { name: '1013.25 hPa, −25 °C, Nagqu 31.48° N 92.06° E, 4500 m, dip', ipl: SE.SE_SUN, P: 1013.25, T: -25, a: 4500, places: [[31.48, 92.06]], windows: 'every 3 days' },
  { name: '1013.25 hPa, −25 °C, 47.9° N 77° E, 4500 m, dip', ipl: SE.SE_SUN, P: 1013.25, T: -25, a: 4500, places: [[47.9, 77]], windows: 'every 3 days' },
  { name: '1013.25 hPa, −30 °C, 30° N 0° E, 3000 m, dip', ipl: SE.SE_SUN, P: 1013.25, T: -30, a: 3000, places: [[30, 0]], windows: 'every 3 days' },
  { name: '1013.25 hPa, −30 °C, 45° N 0° E, 5000 m, dip', ipl: SE.SE_SUN, P: 1013.25, T: -30, a: 5000, places: [[45, 0]], windows: 'every 3 days' },
  { name: '1100 hPa, −100 °C, 89.0° N 0°, 89.6° N 135° E, 89.4° S 270° E, sea level', ipl: SE.SE_SUN, P: 1100, T: -100, a: 0, places: [[89, 0], [89.6, 135], [-89.4, 270]], windows: 'every 3 days' },
  { name: '1100 hPa, −100 °C, 89.0° N 0°, 1000 m, dip', ipl: SE.SE_SUN, P: 1100, T: -100, a: 1000, places: [[89, 0]], windows: 'every 3 days' },
  { name: '1013.25 hPa, −50 °C, 89.6° N 135° E, sea level', ipl: SE.SE_SUN, P: 1013.25, T: -50, a: 0, places: [[89.6, 135]], windows: 'every 3 days' },
  { name: 'P = 0, −100 °C, 23.18° N 75.77° E, 1000 m, dip', ipl: SE.SE_SUN, P: 0, T: -100, a: 1000, places: [[23.18, 75.77]], windows: 'every 3 days' },
  { name: 'P = 0, −100 °C, 64.9° N 0° E, 1000 m, dip', ipl: SE.SE_SUN, P: 0, T: -100, a: 1000, places: [[64.9, 0]], windows: 'every 3 days' },
  { name: '1 hPa, −100 °C, 23.18° N 75.77° E, 1000 m, dip', ipl: SE.SE_SUN, P: 1, T: -100, a: 1000, places: [[23.18, 75.77]], windows: 'every 3 days' },
  { name: '1 hPa, −100 °C, 23.18° N 75.77° E, 500 m, dip', ipl: SE.SE_SUN, P: 1, T: -100, a: 500, places: [[23.18, 75.77]], windows: 'every 3 days' },
  { name: '1 hPa, −100 °C, 64.9° N 0° E, 1000 m, dip', ipl: SE.SE_SUN, P: 1, T: -100, a: 1000, places: [[64.9, 0]], windows: 'every 3 days' },
  { name: 'the Moon: 1013.25 hPa, −25 °C, 30° N 0° E, 4500 m, dip', ipl: SE.SE_MOON, P: 1013.25, T: -25, a: 4500, places: [[30, 0]], windows: 'every 3 days' },
  { name: 'the Moon: 1013.25 hPa, −40 °C, 45° N 0° E, 1000 m, dip', ipl: SE.SE_MOON, P: 1013.25, T: -40, a: 1000, places: [[45, 0]], windows: 'every 3 days' },
  { name: 'the Moon: 1013.25 hPa, −40 °C, 63.5° N 0° E, 1000 m, dip', ipl: SE.SE_MOON, P: 1013.25, T: -40, a: 1000, places: [[63.5, 0]], windows: 'every 3 days' },
  { name: 'the Moon: 1100 hPa, −100 °C, 89.0° N 0°, sea level', ipl: SE.SE_MOON, P: 1100, T: -100, a: 0, places: [[89, 0]], windows: 'every 3 days' },
  { name: 'the Moon: 1100 hPa, −100 °C, 70° N 0°, sea level', ipl: SE.SE_MOON, P: 1100, T: -100, a: 0, places: [[70, 0]], windows: 'every 3 days' },
  { name: 'the Moon: 1100 hPa, −100 °C, 64.9° N 0°, sea level', ipl: SE.SE_MOON, P: 1100, T: -100, a: 0, places: [[64.9, 0]], windows: 'every 3 days' },
  { name: '1013.25 hPa, −50 °C, Fairbanks 64.84° N 147.72° W, 2026 daily', ipl: SE.SE_SUN, P: 1013.25, T: -50, a: 0, places: [[64.84, -147.72]], windows: '2026 daily' },
  { name: '1013.25 hPa, −50 °C, Yakutsk 62.03° N 129.73° E, 2026 daily', ipl: SE.SE_SUN, P: 1013.25, T: -50, a: 0, places: [[62.03, 129.73]], windows: '2026 daily' },
  { name: '1013.25 hPa, −50 °C, Moscow 55.75° N 37.62° E, 2026 daily', ipl: SE.SE_SUN, P: 1013.25, T: -50, a: 0, places: [[55.75, 37.62]], windows: '2026 daily' },
  { name: '1013.25 hPa, −55 °C, 58° N 30° E, 2026–2027 every 3 days', ipl: SE.SE_SUN, P: 1013.25, T: -55, a: 0, places: [[58, 30]], windows: 'every 3 days' },
  { name: '1013.25 hPa, −60 °C, 65.0° N 0° E, 2026 daily', ipl: SE.SE_SUN, P: 1013.25, T: -60, a: 0, places: [[65, 0]], windows: '2026 daily' },
  { name: '1100 hPa, −60 °C, 64.9° N 0° E, 2026–2027 every 3 days', ipl: SE.SE_SUN, P: 1100, T: -60, a: 0, places: [[64.9, 0]], windows: 'every 3 days' },
  { name: '1100 hPa, −100 °C, 23.18° N 75.77° E, 2026–2027 every 3 days', ipl: SE.SE_SUN, P: 1100, T: -100, a: 0, places: [[23.18, 75.77]], windows: 'every 3 days' },
  { name: '1 hPa, −100 °C, 23.18° N 75.77° E, 2026–2027 every 3 days', ipl: SE.SE_SUN, P: 1, T: -100, a: 0, places: [[23.18, 75.77]], windows: 'every 3 days' },
  { name: 'the Moon: 1013.25 hPa, −55 °C, 45° N 0° E, 2026 daily', ipl: SE.SE_MOON, P: 1013.25, T: -55, a: 0, places: [[45, 0]], windows: '2026 daily' },
  { name: 'the Moon: 1013.25 hPa, −50 °C, 59.5° N 0° E, 2026 daily', ipl: SE.SE_MOON, P: 1013.25, T: -50, a: 0, places: [[59.5, 0]], windows: '2026 daily' },
  { name: 'the Moon: 1100 hPa, −60 °C, 59.9° N 100° E, 2026 daily', ipl: SE.SE_MOON, P: 1100, T: -60, a: 0, places: [[59.9, 100]], windows: '2026 daily' },
  { name: 'the Moon: 1100 hPa, −60 °C, 60.0° N 0° E, 2026–2027 every 3 days', ipl: SE.SE_MOON, P: 1100, T: -60, a: 0, places: [[60, 0]], windows: 'every 3 days' },
]

/** The first window of 2026 (2026-01-01), as "Measured" counts them. */
const N_2026 = 2461042
const WINDOWS: Readonly<Record<Row['windows'], { count: number; step: number }>> = {
  'every 3 days': { count: 730, step: 3 },
  '2026 daily': { count: 365, step: 1 },
  daily: { count: 730, step: 1 },
}

describe('astro-core §6.2.1 rule 7 (c): over the rows of "Measured", (5) rejects no result of the march’s search (Port-C rulings C47, C88, C115)', () => {
  // In air with a fold every setting comes from the march (c), and every rising but one searched from inside the band
  // (b). The march has no step back, so C47 rests there on §6.2.1's argument that the march's own search returns the
  // real crossing; this test checks its premise in every row. A (c) search is told by its start: every setting search
  // in air with a fold is the march's; a rising search is the march's when its start x_k lies below L and x_k + 2^-16 d
  // does not (the march's crossing, on its least step), and otherwise (b)'s, whose start lies in the band.
  for (const row of ROWS) for (const [lat, lon] of row.places) it(`${row.name}: at ${lat}, ${lon}`, () => {
    const { jdUtMin, jdUtMax } = ephemerisRange()
    const geo: GeoPosition = { lat, lon, elevation: row.a }
    const { L, U, fold } = band(row.a, row.P, row.T)
    expect(fold, 'air with a fold').toBe(true)
    let marchSearches = 0
    for (const definition of ['discCentreRefracted', 'upperLimbRefracted'] as const) {
      const s: CalcSettings = mergeCalcSettings({ core: { sunrise: { definition, pressureHPa: row.P, temperatureC: row.T, useElevation: row.a !== 0 } } })
      const limb = definition === 'upperLimbRefracted'
      /** (4): the centre's true topocentric altitude and the reference point's, as SE's search computes them. */
      const body = (x: number): { centre: number; reference: number } => {
        set_topo(lon, lat, row.a)
        const d = calc_ut(x, row.ipl, SE.SEFLG_SWIEPH | SE.SEFLG_EQUATORIAL | SE.SEFLG_TOPOCTR).data as number[]
        const [ra, dec, dist] = [d[0] as number, d[1] as number, d[2] as number]
        const h = azalt(x, SE.SE_EQU2HOR, [lon, lat, row.a], row.P, row.T, [ra, dec, dist])[1]
        return { centre: h, reference: h + (limb ? Math.asin((RADIUS_KM[row.ipl] as number) / (SE.SE_AUNIT_TO_KM * dist)) / DEG : 0) }
      }
      /** (5): the reference point in the band, with the margin, and the centre moving the event's way. */
      const passes = (x: number, rise: boolean): boolean => {
        const r = body(x).reference
        const way = body(Math.min(x + HALF_STEP_DAYS, jdUtMax)).centre - body(Math.max(x - HALF_STEP_DAYS, jdUtMin)).centre
        return (rise ? way > 0 : way < 0) && L - MARGIN_DEG <= r && r <= U + MARGIN_DEG
      }
      /**
       * The searches logged since the last check. For a Sun search from a known start, `event` is the engine's result:
       * the first search of the march, which the engine took.
       */
      const check = (n: number, event?: number | null): void => {
        const march: number[] = []
        for (const x of hook.log) {
          const at = `${definition} window ${n} ${x.rise ? 'rise' : 'set'} search from ${x.start}`
          if (!x.rise || (body(x.start).reference < L && body(x.start + LEAST_STEP_DAYS).reference >= L)) {
            expect(x.result, at).not.toBeNull()
            expect(passes(x.result as number, x.rise), `${at}: (5) at ${String(x.result)}`).toBe(true)
            march.push(x.result as number)
          } else {
            // (b): a rising searched from a start inside the band; (5) may reject its result, and the march runs
            expect(passes(x.start, true), `${at}: (b)'s start in the band`).toBe(true)
          }
        }
        if (event !== undefined && march.length > 0) expect(event, `${definition} window ${n}: the march's first search`).toBe(march[0])
        marchSearches += march.length
        hook.log.length = 0
      }
      const { count, step } = WINDOWS[row.windows]
      for (let n = N_2026; n < N_2026 + count; n += step) {
        const A = sunriseSearchStart(n, lon)
        hook.log.length = 0
        if (row.ipl === SE.SE_SUN) {
          // sunrises from A(n) and sunsets from R(n) (§6.4.2), as "Measured" searches them
          const r = nextSunEvent(A, geo, s, 'rise')
          check(n, r)
          if (r !== null && r < A + 1) check(n, nextSunEvent(r, geo, s, 'set'))
        } else {
          // the window's chains, the first moonrise and moonset included (§6.5)
          moonEventsBetween(A, sunriseSearchStart(n + 1, lon) - 1e-9, geo, s)
          check(n)
        }
      }
    }
    expect(marchSearches, 'the march searched').toBeGreaterThan(0)
  })
})
