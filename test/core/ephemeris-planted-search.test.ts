import { resolve } from 'node:path'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import type { CalcSettings, GeoPosition, MoonEvent } from '@shared/types'
import { initEphemeris, moonEventsBetween, nextMoonEvent, nextSunEvent, sunriseSearchStart } from '@engine/ephemeris'
import { DEFAULT_CALC_SETTINGS, mergeCalcSettings } from '@engine/settings'

/**
 * Synthetic SE results (Port-C ruling C88). A pass-through wrapper of the module's own `rise_trans` and
 * `rise_trans_true_hor` logs every search the engine makes and, for a planted (body, kind, start), returns the planted
 * instant in place of SE's result. Everything else is SE's own.
 */
interface Plant {
  ipl: number
  rise: boolean
  start: number
  result: number
}
const hook = vi.hoisted(() => ({ plants: [] as Plant[], log: [] as { ipl: number; rise: boolean; start: number }[] }))
vi.mock('sweph', async (importOriginal) => {
  const m = await importOriginal<typeof import('sweph')>()
  const planted = (start: number, ipl: number, rsmi: number): ReturnType<typeof m.rise_trans> | null => {
    const rise = (rsmi & m.constants.SE_CALC_RISE) !== 0
    hook.log.push({ ipl, rise, start })
    const p = hook.plants.find((x) => x.ipl === ipl && x.rise === rise && x.start === start)
    return p === undefined ? null : { flag: 0, error: '', data: p.result }
  }
  return {
    ...m,
    rise_trans: (...a: Parameters<typeof m.rise_trans>) => planted(a[0], a[1], a[4]) ?? m.rise_trans(...a),
    rise_trans_true_hor: (...a: Parameters<typeof m.rise_trans_true_hor>) => planted(a[0], a[1], a[4]) ?? m.rise_trans_true_hor(...a),
  }
})
// The test's own reference values come from the module itself, never planted or logged.
const { azalt, calc_ut, constants: SE, refrac_extended, rise_trans, set_topo } = await vi.importActual<typeof import('sweph')>('sweph')

const EPHE = resolve('resources/ephe')
beforeAll(() => initEphemeris(EPHE))
beforeEach(() => {
  hook.plants.length = 0
  hook.log.length = 0
})

const DEG = Math.PI / 180
/** The halving of SE's slow search: a 2-h step halved 20 times (astro-core §6.2 "SE's slow search"). */
const HALVING_S = 7200 / 2 ** 20
/** SE's step, 2 h, and the march's least step, 2^-16 d (astro-core §6.2.1 rules 7 (c) and 8), in days. */
const SE_STEP_DAYS = 2 / 24
const MARCH_LEAST_STEP_DAYS = 2 ** -16

describe('astro-core §6.2.1 rule 7 (a): a rejected false setting from the search at the start loses no true one (Port-C rulings C47, C88)', () => {
  // Rule 7 (a) only: a rejection there restarts the march from the start. In air with a fold a setting comes from the
  // march (c), which has no step back; for it C47 rests on §6.2.1's argument that the march's own search returns the
  // real crossing, which a plant cannot test, since it replaces that very search (C1 wave 4 review 1).
  // astro-core §6.2.1 "Checked" (Ujjain as §5.5's vector 10 gives it)
  const UJJAIN: GeoPosition = { lat: 23.1765, lon: 75.7683, elevation: 0 }
  /**
   * The brute-force sunset, independent of SE's search: where SE's apparent altitude of the reference point (the
   * centre, or the upper limb) falls through 0 at sea level, in [t0, t1); 30-s steps, then 50 halvings.
   */
  const bruteSunset = (t0: number, t1: number, g: GeoPosition, s: CalcSettings): number => {
    const { definition, pressureHPa: P, temperatureC: T } = s.core.sunrise
    const app = (t: number): number => {
      set_topo(g.lon, g.lat, 0)
      const d = calc_ut(t, SE.SE_SUN, SE.SEFLG_SWIEPH | SE.SEFLG_EQUATORIAL | SE.SEFLG_TOPOCTR).data as number[]
      const [ra, dec, dist] = [d[0] as number, d[1] as number, d[2] as number]
      const centre = azalt(t, SE.SE_EQU2HOR, [g.lon, g.lat, 0], P, T, [ra, dec, dist])[1]
      const s2 = definition === 'upperLimbRefracted' ? Math.asin(696000 / (SE.SE_AUNIT_TO_KM * dist)) / DEG : 0
      return refrac_extended(centre + s2, 0, P, T, 0.0065, SE.SE_TRUE_TO_APP).data
    }
    let t = t0
    let v = app(t)
    while (t < t1) {
      const u = t + 30 / 86400
      const w = app(u)
      if (v >= 0 && w < 0) {
        let lo = t
        let hi = u
        for (let i = 0; i < 50; i++) {
          const mid = (lo + hi) / 2
          if (app(mid) < 0) hi = mid
          else lo = mid
        }
        return hi
      }
      t = u
      v = w
    }
    throw new Error(`no sunset in [${t0}, ${t1})`)
  }

  it('Ujjain, usual air (1013.25 hPa, 15 °C), both refracted definitions: a planted false setting 5 minutes before or after the true one is rejected, and the march from the start finds the true one', () => {
    const s0 = 2461119.8 // 2026-03-20 07:12 UT, about noon at Ujjain; the sunset follows about 6 h later
    for (const definition of ['discCentreRefracted', 'upperLimbRefracted'] as const) {
      const s = mergeCalcSettings({ core: { sunrise: { definition, pressureHPa: 1013.25, temperatureC: 15 } } })
      hook.plants.length = 0
      hook.log.length = 0
      // SE's first result, which (5) accepts: the event without a plant (rule 7 (a)), and the brute-force crossing
      const unplanted = nextSunEvent(s0, UJJAIN, s, 'set') as number
      expect(hook.log.map((x) => x.start), definition).toEqual([s0])
      const crossing = bruteSunset(unplanted - 600 / 86400, unplanted + 600 / 86400, UJJAIN, s)
      expect(Math.abs(unplanted - crossing) * 86400, definition).toBeLessThan(HALVING_S)
      for (const offsetS of [-300, 300]) {
        const at = `${definition} ${offsetS} s`
        hook.plants.length = 0
        hook.log.length = 0
        // the first search from s0 returns a setting that is not one: 5 minutes early the reference point stands about
        // 0.6° above the band, 5 minutes late about 1.1° below it, so (5) rejects it
        const falseSetting = unplanted + offsetS / 86400
        hook.plants.push({ ipl: SE.SE_SUN, rise: false, start: s0, result: falseSetting })
        const e = nextSunEvent(s0, UJJAIN, s, 'set') as number
        expect(e, at).not.toBe(falseSetting)
        // the engine made two searches: the planted one from s0, then the march's (7c), from p − 2 h, where p is the
        // march's sample below L, after the crossing by at most its least step; the engine returns that search's result
        const starts = hook.log.map((x) => x.start)
        expect(starts, at).toHaveLength(2)
        expect(starts[0], at).toBe(s0)
        const searchStart = starts[1] as number
        expect(searchStart, at).toBeGreaterThan(s0)
        const pAfterCrossing = searchStart + SE_STEP_DAYS - crossing
        expect(pAfterCrossing, at).toBeGreaterThan(0)
        expect(pAfterCrossing, at).toBeLessThanOrEqual(MARCH_LEAST_STEP_DAYS)
        const r = rise_trans(searchStart, SE.SE_SUN, null, SE.SEFLG_SWIEPH, SE.SE_CALC_SET | (definition === 'discCentreRefracted' ? SE.SE_BIT_DISC_CENTER : 0) | SE.SE_BIT_FORCE_SLOW_METHOD, [UJJAIN.lon, UJJAIN.lat, 0], 1013.25, 15)
        expect(r.flag, at).toBe(0)
        expect(e, at).toBe(r.data)
        // the true setting: within one halving of the crossing, and of SE's first result within two
        expect(Math.abs(e - crossing) * 86400, at).toBeLessThan(HALVING_S)
        expect(Math.abs(e - unplanted) * 86400, at).toBeLessThan(2 * HALVING_S)
      }
    }
  })
})

describe('astro-core §6.5 boundary events: v(m) is b(m) where window m’s first search returns an earlier event of the kind (Port-C ruling C88)', () => {
  it('67.0774° N 25° E, window 2460574: with an earlier moonrise planted as the result of the search from A(n) − 2 h, the moonrise near A(n) is listed once, at b(n)’s value, in one window', () => {
    // A moonrise whose crossing lies 1.0 ms after A(n) (C1 wave 3 review 2). Window n's first search returns it
    // on the crossing's side of A(n), so v(n) is that search's value (ephemeris.test.ts, §6.5). Two moonrises less
    // than 2 h apart need a maximum and a minimum of the Moon's altitude less than 2 h apart, about the horizon,
    // measured only poleward of 88.8° (§6.5 "The crossing's side"); the plant makes one here.
    const g: GeoPosition = { lat: 67.07741172, lon: 25, elevation: 0 }
    const S = DEFAULT_CALC_SETTINGS
    const n = 2460574
    const A = sunriseSearchStart(n, g.lon)
    const earlier = A - 30 / 1440
    hook.plants.push({ ipl: SE.SE_MOON, rise: true, start: A - 2 / 24, result: earlier })
    // b(n): SE's own search from A(n) − 2 s, as the engine calls it under hinduGeometric (§6.5 "The SE call")
    const rsmi = SE.SE_CALC_RISE | SE.SE_BIT_DISC_CENTER | SE.SE_BIT_NO_REFRACTION | SE.SE_BIT_FORCE_SLOW_METHOD
    const b = rise_trans(A - 2 / 86400, SE.SE_MOON, null, SE.SEFLG_SWIEPH, rsmi, [g.lon, g.lat, 0], 1013.25, 15)
    expect(b.flag).toBe(0)
    expect(Math.abs(b.data - A) * 86400).toBeLessThan(HALVING_S)
    const events = moonEventsBetween(A - 0.5, A + 0.5, g, S)
    // the planted search was made, and its result is listed nowhere
    expect(hook.log.some((x) => x.ipl === SE.SE_MOON && x.rise && x.start === A - 2 / 24)).toBe(true)
    expect(events.some((x) => x.jdUt === earlier)).toBe(false)
    // rises and sets alternate, and the moonrise near A(n) is listed once, at b(n)'s value
    events.slice(1).forEach((x, i) => expect(x.kind).not.toBe((events[i] as MoonEvent).kind))
    const near = events.filter((x) => Math.abs(x.jdUt - A) < 1 / 86400)
    expect(near).toEqual([{ kind: 'rise', jdUt: b.data }])
    // in one window: n − 1 when b(n) lies before A(n), else n
    const inWindow = (m: number): number =>
      moonEventsBetween(sunriseSearchStart(m, g.lon), sunriseSearchStart(m + 1, g.lon), g, S).filter((x) => x.jdUt === b.data).length
    expect(inWindow(n - 1) + inWindow(n)).toBe(1)
    expect(inWindow(b.data < A ? n - 1 : n)).toBe(1)
    expect(nextMoonEvent(A - 1 / 24, g, S, 'rise')).toBe(b.data)
  })
})
