/**
 * Independent ephemeris check against JPL DE440 (astro-core §8 "Oracle procedure for positions", §3.3, §2.3/§2.5).
 *
 * - With JYOTISH_JPL_IN and JYOTISH_JPL_OUT set (scripts/jpl-ts.mjs, called by oracle/jpl_check.py), it writes the
 *   app-side values for the full 250-instant Python check and nothing else.
 * - Otherwise it checks the app against `test/fixtures/jpl-de440.json`: DE440 apparent geocentric longitudes (true
 *   ecliptic and equinox of date, skyfield) precomputed by `oracle/jpl_check.py --write-fixture` for a fixed subset of
 *   24 seeded random instants 1900–2100 plus the four §2.5 dates. The fixture holds only DE440 values; every app value
 *   is recomputed here, so CI needs neither skyfield nor the kernel.
 *
 * Comparison (astro-core §2.2, §8): app sidereal λ vs norm(λ_DE440,true-equinox − app TRUE ayanamsa) at the SAME TT
 * (SE sidereal = mean-equinox tropical − mean ayanamsa ≡ true − true). Tolerances: astro-core §8 0.05″ (planets and
 * Moon; GOALS.md acceptance < 1″ planets, < 2″ Moon), true node 0.5″ (§3.3).
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import type { SevenPlanetId } from '@shared/types'
import { initEphemeris } from '@engine/ephemeris'
import { norm, signedDiff } from '@engine/math'
import { appInstant, EPHE_DIR, runJplAppFile, SEVEN, type JplAppInstant } from './jpl-runner'

const IN_ENV = process.env['JYOTISH_JPL_IN']
const OUT_ENV = process.env['JYOTISH_JPL_OUT']

describe.runIf(IN_ENV !== undefined && OUT_ENV !== undefined)('JPL check app-side runner (env)', () => {
  it('writes the app values', () => {
    const r = runJplAppFile(IN_ENV as string, OUT_ENV as string)
    process.stdout.write(`[jpl-ts] SE ${r.se_version}: ${r.instants.length} instants, ${r.ayanamsa.length} ayanamsa rows\n`)
    expect(r.instants.length + r.ayanamsa.length).toBeGreaterThan(0)
  })
})

type De440Key = SevenPlanetId | 'Ra_osc' | 'Spica'
interface FixtureCase {
  id: string
  jd_ut: number
  jd_tt: number
  de440_true_ecliptic_of_date: Record<De440Key, number>
}

/** astro-core §8: engine vs DE440, planets and Moon. */
const TOL_SPEC = 0.05
/** GOALS.md "Correctness (cross-check)". */
const TOL_GOALS: Record<SevenPlanetId, number> = { Su: 1, Mo: 2, Ma: 1, Me: 1, Ju: 1, Ve: 1, Sa: 1 }
/** astro-core §3.3 / §8: true node vs DE440 osculating node. */
const TOL_TRUE_NODE = 0.5
/** jpl_check.py: Spica-based checks use the §8 bound. */
const TOL_SPICA = 0.05

/** |app − (DE440 tropical − app true ayanamsa)| in arcseconds. */
const errArcsec = (appSid: number, de440Trop: number, ayan: number): number =>
  Math.abs(signedDiff(appSid, norm(de440Trop - ayan))) * 3600

describe.skipIf(IN_ENV !== undefined)('app vs JPL DE440 (committed fixture, astro-core §8)', () => {
  const fixture = JSON.parse(readFileSync(resolve('test/fixtures/jpl-de440.json'), 'utf8')) as { cases: FixtureCase[] }
  const cases = fixture.cases
  const app = new Map<string, JplAppInstant>()

  beforeAll(() => {
    initEphemeris(EPHE_DIR)
    for (const c of cases) app.set(c.id, appInstant({ id: c.id, jd_ut: c.jd_ut }))
  })
  const get = (id: string): JplAppInstant => {
    const a = app.get(id)
    if (!a) throw new Error(`no app value for ${id}`)
    return a
  }

  it('fixture covers 24 random instants 1900–2100 plus the four §2.5 dates', () => {
    expect(cases.filter((c) => /^r\d{3}$/.test(c.id))).toHaveLength(24)
    expect(cases.filter((c) => c.id.startsWith('ref-'))).toHaveLength(4)
    for (const c of cases) {
      expect(c.jd_ut).toBeGreaterThanOrEqual(2415020.5)
      expect(c.jd_ut).toBeLessThan(2488434.5)
    }
  })

  it('the app evaluates at the fixture TT (same ΔT model: |Δ jd_tt| < 1e-9 d)', () => {
    // The DE440 values were computed at jd_ut + ΔT_app; a changed ΔT model would compare different instants.
    for (const c of cases) expect(Math.abs(get(c.id).jd_tt - c.jd_tt), c.id).toBeLessThan(1e-9)
  })

  it.each(SEVEN)('%s sidereal longitude within 0.05″ (GOALS: 1″ planets, 2″ Moon)', (b) => {
    let max = 0
    for (const c of cases) {
      const a = get(c.id)
      const e = errArcsec(a.lon[b], c.de440_true_ecliptic_of_date[b], a.ayan_true)
      expect(e, `${b} ${c.id}`).toBeLessThan(TOL_SPEC)
      max = Math.max(max, e)
    }
    expect(max).toBeLessThan(TOL_GOALS[b])
  })

  it('negative control: the same comparison 1 s of TT later fails for the Moon (the check has teeth)', () => {
    // Moon ≈ 0.5″/s: an app evaluated at the wrong instant (e.g. a ΔT or UT/TT mix-up of ≥ 0.1 s) cannot pass.
    for (const c of cases) {
      const shifted = appInstant({ id: c.id, jd_ut: c.jd_ut + 1 / 86400 })
      expect(errArcsec(shifted.lon.Mo, c.de440_true_ecliptic_of_date.Mo, shifted.ayan_true), c.id).toBeGreaterThan(0.3)
    }
  })

  it('true Rahu (nodes.type = true) vs DE440 osculating node within 0.5″', () => {
    for (const c of cases) {
      const a = get(c.id)
      expect(errArcsec(a.lon.Ra_true, c.de440_true_ecliptic_of_date.Ra_osc, a.ayan_true), c.id).toBeLessThan(TOL_TRUE_NODE)
    }
  })

  it('Lahiri: app Spica sidereal = DE440 apparent Spica − app ayanamsa, about 1′ short of 180° (§2.3)', () => {
    for (const c of cases) {
      const a = get(c.id)
      const de = c.de440_true_ecliptic_of_date.Spica
      expect(errArcsec(a.spica_lahiri, de, a.ayan_true), c.id).toBeLessThan(TOL_SPICA)
      // SE-GEN 2.8.5: LAHIRI puts Spica ~1′ short of 180° (179°58′58″ in 2000); annual aberration moves it ±20.5″.
      const short = (180 - norm(de - a.ayan_true)) * 3600
      expect(short, c.id).toBeGreaterThan(0)
      expect(short, c.id).toBeLessThan(90)
    }
  })

  it('TRUE_CITRA: DE440 apparent Spica − app TRUE_CITRA ayanamsa = 180° plus Spica\'s light deflection, and so is the app\'s Spica (§2.3, §2.2.1, C1)', () => {
    // d, Spica's light deflection by the Sun (SE's, `spica_deflection`): under C1 the ayanāṃśa leaves it out, so an
    // apparent Spica (DE440's, which keeps it, and the app's) stands at 180° plus it: −0.0061″ at r000, −0.077″ at r130
    // (the Sun 5.3° from Spica; pyswisseph 2.10.03), at most about 0.11″ in size near the Sun.
    for (const c of cases) {
      const a = get(c.id)
      const d = a.spica_deflection
      expect(errArcsec(180 + d, c.de440_true_ecliptic_of_date.Spica, a.ayan_true_citra), c.id).toBeLessThan(TOL_SPICA)
      expect(Math.abs(signedDiff(a.spica_true_citra, 180) - d) * 3600, c.id).toBeLessThan(6e-5)
    }
  })
})
