/**
 * Ayanāṃśa modes of plan E5 (astro-core §2.4.1 USER, §2.4.2 FAGAN_BRADLEY and USHA_SHASHI, §2.5 reference values) and
 * the settings registry entries that go with them (D21: UPGRADES, DEFAULT_CHANGES).
 *
 * Expected values: the §2.5 / §2.4.1 tables (COMPUTED with pyswisseph 2.10.03 and sweph 2.10.04 by the spec's own
 * scripts, never by this repository's code) and the spec text. The published-source vectors (E5-AYA-01..10) are in
 * test/core/e5-external.test.ts.
 */
import { resolve } from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import type { AppSettings, AyanamsaMode, CalcSettings } from '@shared/types'
import { AYANAMSA_MODES, AYANAMSA_SE_ID } from '@shared/constants'
import {
  adoptDefaultChanges,
  DEFAULT_CHANGES,
  DEFAULT_DISPLAY_SETTINGS,
  pendingDefaultChanges,
  SELECTABLE_AYANAMSA_MODES,
} from '@shared/settings'
import { UPGRADES, USER_AYANAMSA_DEFAULT_DEG } from '@shared/settings/sky'
import {
  applySiderealMode,
  ayanamsaTt,
  fixedStarSiderealLongitude,
  initEphemeris,
  meanAyanamsaUt,
  nutationInLongitudeTt,
  siderealPosition,
  trueAyanamsaUt,
} from '@engine/ephemeris'
import { DEFAULT_CALC_SETTINGS, mergeCalcSettings } from '@engine/settings'
import { signedDiff } from '@engine/math'

beforeAll(() => initEphemeris(resolve('resources/ephe')))

const T0 = 2435553.5 // 1956-03-21 0h TT, the IAE/CRC Lahiri epoch (astro-core §2.4.1)
const OLD_V = 23.250182778 // 23°15'00.6580", the epoch-0 default V
const withMode = (mode: AyanamsaMode): CalcSettings => mergeCalcSettings({ core: { ayanamsa: { mode } } })
const user = (userT0JdTt: number, userAyanT0Deg: number, userAyanT0Kind: 'true' | 'mean'): CalcSettings =>
  mergeCalcSettings({ core: { ayanamsa: { mode: 'USER', userT0JdTt, userAyanT0Deg, userAyanT0Kind } } })
const USER_DEFAULT = withMode('USER')
const LAHIRI = withMode('LAHIRI')
/** `23°15'00.7963"` (or with ′ ″) → degrees */
const dms = (s: string): number => {
  const m = /^(\d+)°(\d+)['′](\d+(?:\.\d+)?)["″]$/.exec(s)
  if (!m) throw new Error(`bad dms ${s}`)
  return Number(m[1]) + Number(m[2]) / 60 + Number(m[3]) / 3600
}
const arcsec = (a: number, b: number): number => Math.abs(signedDiff(a, b)) * 3600

describe('astro-core §2.4.1 USER mode: the kind of V', () => {
  it('the defaults: t0 = 1956-03-21 0h TT, V = USER_AYANAMSA_DEFAULT_DEG, kind true', () => {
    expect(DEFAULT_CALC_SETTINGS.core.ayanamsa).toMatchObject({ userT0JdTt: T0, userAyanT0Deg: USER_AYANAMSA_DEFAULT_DEG, userAyanT0Kind: 'true' })
    expect(USER_AYANAMSA_DEFAULT_DEG).toBe(23.250221199425269)
  })

  it('USER_AYANAMSA_DEFAULT_DEG is SE LAHIRI true at t0 to 1e-12° (fails on purpose if an SE update moves Lahiri)', () => {
    expect(Math.abs(ayanamsaTt(T0, LAHIRI, 'true') - USER_AYANAMSA_DEFAULT_DEG)).toBeLessThanOrEqual(1e-12)
  })

  it('kind true: the TRUE ayanāṃśa at t0 equals V; kind mean: the MEAN one does (1e-12°, modulo 360°)', () => {
    for (const [t0, v] of [
      [T0, OLD_V],
      [T0, USER_AYANAMSA_DEFAULT_DEG],
      [2451545.0, 24.0],
      [2378600.5, 0],
      [2597000.5, -5.5],
    ] as const) {
      expect(Math.abs(signedDiff(ayanamsaTt(t0, user(t0, v, 'true'), 'true'), v)), `true ${t0} ${v}`).toBeLessThanOrEqual(1e-12)
      expect(Math.abs(signedDiff(ayanamsaTt(t0, user(t0, v, 'mean'), 'mean'), v)), `mean ${t0} ${v}`).toBeLessThanOrEqual(1e-12)
    }
    // SE returns the ayanāṃśa in [0°, 360°): a negative V reads back as V + 360 (the sidereal positions are the same).
    expect(Math.abs(ayanamsaTt(2597000.5, user(2597000.5, -5.5, 'true'), 'true') - 354.5)).toBeLessThanOrEqual(1e-12)
  })

  it('Δψ(t0) from SE_ECL_NUT is 16.776881″ at 1956-03-21 0h TT and equals true − mean under any mode (2e-12°)', () => {
    expect(Math.abs(nutationInLongitudeTt(T0) - 0.0046602448306)).toBeLessThan(1e-12)
    for (const t of [T0, 2415020.0, 2451545.0, 2460676.5]) {
      for (const s of [LAHIRI, withMode('RAMAN'), USER_DEFAULT]) {
        expect(Math.abs(ayanamsaTt(t, s, 'true') - ayanamsaTt(t, s, 'mean') - nutationInLongitudeTt(t))).toBeLessThanOrEqual(2e-12)
      }
    }
  })

  it('the default USER mode reproduces LAHIRI, true and mean, at 1800–2399 (PF: 0.01″; measured ≤ 2.1e-10″)', () => {
    for (const t of [2378527.5, 2415020.5, 2433282.5, 2451544.5, 2460676.5, 2597609.5]) {
      expect(arcsec(trueAyanamsaUt(t, USER_DEFAULT), trueAyanamsaUt(t, LAHIRI)), `true ${t}`).toBeLessThan(1e-9)
      expect(arcsec(meanAyanamsaUt(t, USER_DEFAULT), meanAyanamsaUt(t, LAHIRI)), `mean ${t}`).toBeLessThan(1e-9)
    }
    // ... and so the chart: the Moon's sidereal longitude at J2000 is the Lahiri one to 1e-9″.
    expect(arcsec(siderealPosition(2451545.0, 'Mo', USER_DEFAULT).lon, siderealPosition(2451545.0, 'Mo', LAHIRI).lon)).toBeLessThan(1e-9)
  })

  it('each combination of V and kind against LAHIRI (true, 2000-01-01 0h UT; the §2.4.1 table)', () => {
    const t = 2451544.5
    const lahiri = trueAyanamsaUt(t, LAHIRI)
    const rows: [number, 'true' | 'mean', number][] = [
      [OLD_V, 'mean', 16.6386],
      [OLD_V, 'true', -0.1383],
      [USER_AYANAMSA_DEFAULT_DEG, 'true', 0],
      [USER_AYANAMSA_DEFAULT_DEG, 'mean', 16.7769],
    ]
    for (const [v, kind, deltaArcsec] of rows) {
      const d = (trueAyanamsaUt(t, user(T0, v, kind)) - lahiri) * 3600
      expect(Math.abs(d - deltaArcsec), `${v} ${kind}`).toBeLessThan(5e-5) // printed to 0.0001″
    }
  })

  it('the USER parameters act only in USER mode; USER leaves no state behind (astro-core §1.1)', () => {
    const odd = mergeCalcSettings({ core: { ayanamsa: { mode: 'LAHIRI', userT0JdTt: 2451545, userAyanT0Deg: 3, userAyanT0Kind: 'mean' } } })
    const t = 2460676.5
    const before = trueAyanamsaUt(t, LAHIRI)
    expect(trueAyanamsaUt(t, odd)).toBe(before)
    trueAyanamsaUt(t, user(2451545, 3, 'mean'))
    expect(trueAyanamsaUt(t, LAHIRI)).toBe(before)
    expect(applySiderealMode(USER_DEFAULT)).toBe(255)
  })
})

describe('D21 registry entries of the USER ayanāṃśa (src/shared/settings/sky.ts)', () => {
  const KIND = 'core.ayanamsa.userAyanT0Kind'
  const V = 'core.ayanamsa.userAyanT0Deg'
  const entry = (key: string) => DEFAULT_CHANGES.filter((c) => c.scope === 'calc' && c.key === key)

  it('the kind: settings stored before epoch 1 read V as mean (UPGRADES[1]); fresh installs as true', () => {
    expect(UPGRADES[1]?.added).toEqual([{ key: KIND, legacy: 'mean' }])
    const [k] = entry(KIND)
    expect(entry(KIND)).toHaveLength(1)
    expect(k).toMatchObject({ from: 'mean', to: 'true', epoch: 1 })
    // Wording pins moved here from test/core/settings-epoch.test.ts (C1 request): the notice says for whom it changes.
    expect(k?.rationale).toMatch(/nothing while neither the chart nor the calendar ayanāṃśa is USER/)
    expect(k?.source).toMatch(/astro-core §2\.4/)
    expect(k?.source).toBe('astro-core §2.4.1 (USER mode); SE-PRG 11.1')
  })

  it('V: re-defaulted from the IAE value to the SE Lahiri value at t0, with the spec rationale and source', () => {
    expect(entry(V)).toEqual([
      {
        scope: 'calc',
        key: V,
        from: OLD_V,
        to: USER_AYANAMSA_DEFAULT_DEG,
        epoch: 1,
        rationale:
          'The USER ayanāṃśa now starts from the Swiss Ephemeris Lahiri value at its epoch (23°15′00.7963″ on 21 March 1956, nutation included), so an unedited USER mode gives exactly the Lahiri chart. Your settings keep 23°15′00.6580″ until you adopt this. It changes only what is computed with the USER ayanāṃśa: nothing while neither the chart nor the calendar ayanāṃśa is USER.',
        source: 'astro-core §2.4.1 (USER mode); SE-GEN 2.8.11',
      },
    ])
    // The two values the rationale prints are the registry values, to the printed 0.0001″.
    expect(arcsec(dms('23°15′00.7963″'), USER_AYANAMSA_DEFAULT_DEG)).toBeLessThan(5e-5)
    expect(arcsec(dms('23°15′00.6580″'), OLD_V)).toBeLessThan(5e-5)
  })

  it('an epoch-0 file is offered the new V only when it holds the old default; adopting sets it', () => {
    const app = (v: number): AppSettings => ({
      calc: mergeCalcSettings({ core: { ayanamsa: { mode: 'USER', userAyanT0Deg: v, userAyanT0Kind: 'mean' } } }),
      display: structuredClone(DEFAULT_DISPLAY_SETTINGS),
    })
    const id = `calc.${V}`
    const pending = pendingDefaultChanges(app(OLD_V), 0).find((p) => p.id === id)
    expect(pending).toMatchObject({ from: OLD_V, to: USER_AYANAMSA_DEFAULT_DEG })
    expect(pendingDefaultChanges(app(23.5), 0).some((p) => p.id === id)).toBe(false) // the user's own V
    expect(pendingDefaultChanges(app(OLD_V), 1).some((p) => p.id === id)).toBe(false) // already at epoch 1
    const { settings, adopted } = adoptDefaultChanges(app(OLD_V), 0, [id])
    expect(adopted).toEqual([id])
    expect(settings.calc.core.ayanamsa.userAyanT0Deg).toBe(USER_AYANAMSA_DEFAULT_DEG)
    expect(settings.calc.core.ayanamsa.userAyanT0Kind).toBe('mean') // the kind is its own change
  })
})

describe('astro-core §2.4.2 FAGAN_BRADLEY and USHA_SHASHI', () => {
  it('SE ids 0 and 4; selectable for the chart and the calendar, with every first-release mode', () => {
    expect([AYANAMSA_SE_ID.FAGAN_BRADLEY, AYANAMSA_SE_ID.USHA_SHASHI]).toEqual([0, 4])
    expect(applySiderealMode(withMode('FAGAN_BRADLEY'))).toBe(0)
    expect(applySiderealMode(withMode('USHA_SHASHI'))).toBe(4)
    expect([...SELECTABLE_AYANAMSA_MODES].sort()).toEqual([...AYANAMSA_MODES, 'FAGAN_BRADLEY', 'USHA_SHASHI'].sort())
    expect(new Set(SELECTABLE_AYANAMSA_MODES).size).toBe(SELECTABLE_AYANAMSA_MODES.length)
    expect(SELECTABLE_AYANAMSA_MODES.at(-1)).toBe('USER')
    expect(DEFAULT_CALC_SETTINGS.core.ayanamsa.mode).toBe('LAHIRI')
  })

  const dates = [2415020.5, 2433282.5, 2451544.5, 2460676.5] // 1 Jan 1900, 1950, 2000, 2025, 0h UT
  const rows: [AyanamsaMode, { true: number[]; mean: number[]; spica: string[] }][] = [
    [
      'FAGAN_BRADLEY',
      {
        true: [23.348580846, 24.041015209, 24.736411134, 25.0896057795],
        mean: [23.343738215, 24.041932776, 24.740280872, 25.089550741],
        spica: [`179°06'03.6515"`, `179°06'01.2399"`, `179°05'58.8074"`, `179°05'57.9528"`],
      },
    ],
    [
      'USHA_SHASHI',
      {
        true: [18.665821744, 19.358256182, 20.053652167, 20.406846837],
        mean: [18.660979113, 19.35917375, 20.057521905, 20.406791799],
        spica: [`183°47'01.5842"`, `183°46'59.1724"`, `183°46'56.7397"`, `183°46'55.8850"`],
      },
    ],
  ]
  it.each(rows)('%s: the §2.5 true and mean values and the Spica row', (mode, r) => {
    const s = withMode(mode)
    dates.forEach((t, i) => {
      expect(Math.abs(trueAyanamsaUt(t, s) - (r.true[i] as number)), `true ${t}`).toBeLessThan(6e-10)
      expect(Math.abs(meanAyanamsaUt(t, s) - (r.mean[i] as number)), `mean ${t}`).toBeLessThan(6e-10)
      expect(arcsec(fixedStarSiderealLongitude('Spica', t, s), dms(r.spica[i] as string)), `Spica ${t}`).toBeLessThan(6e-5)
    })
  })

  it('FAGAN_BRADLEY places Spica near 29°06′ Virgo (the definition: 29 vi 06′05″ without aberration)', () => {
    const lon = fixedStarSiderealLongitude('Spica', 2433282.5, withMode('FAGAN_BRADLEY'))
    expect(Math.floor(lon / 30)).toBe(5) // Virgo
    expect(Math.abs(lon - (150 + 29 + 6 / 60))).toBeLessThan(1 / 60)
  })
})
