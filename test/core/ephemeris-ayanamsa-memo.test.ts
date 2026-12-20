import { mkdtempSync, readdirSync, rmSync, symlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import type { AyanamsaMode, CalcSettings } from '@shared/types'
import { ephemerisRange, fixedStarSiderealLongitude, initEphemeris, siderealLongitude, siderealPosition, withUserDeltaT } from '@engine/ephemeris'
import { mergeCalcSettings } from '@engine/settings'

/**
 * astro-core §2.2.1 "Cost" (IR-PA3 R15, IR-GO R21): (2) costs one SE call at a new instant and its rate two more; a
 * longitude alone takes (2) without its rate; the engine keeps (2) and its rate per instant, in two tables of up to
 * 2^16 instants each (a full current table becomes the previous one; IR-GO R23 (3), Port-C ruling C55), emptied when
 * the sidereal mode, the ΔT model or the ephemeris path changes. The calls to `get_ayanamsa_ex_ut` are counted through
 * a pass-through wrapper of the module's own function.
 */
const calls = vi.hoisted(() => ({ ayanamsa: 0 }))
vi.mock('sweph', async (importOriginal) => {
  const m = await importOriginal<typeof import('sweph')>()
  return {
    ...m,
    get_ayanamsa_ex_ut: (...a: Parameters<typeof m.get_ayanamsa_ex_ut>) => {
      calls.ayanamsa += 1
      return m.get_ayanamsa_ex_ut(...a)
    },
  }
})
// The test's own reference values come from the module itself, never counted.
const { calc_ut, constants: SE, get_ayanamsa_ex_ut } = await vi.importActual<typeof import('sweph')>('sweph')

const EPHE = resolve('resources/ephe')
beforeAll(() => initEphemeris(EPHE))
beforeEach(() => {
  calls.ayanamsa = 0
})

const withMode = (mode: AyanamsaMode): CalcSettings => mergeCalcSettings({ core: { ayanamsa: { mode } } })
/** The engine's ayanāṃśa calls made by `fn`. */
const count = (fn: () => unknown): number => {
  calls.ayanamsa = 0
  fn()
  return calls.ayanamsa
}
const NOGDEFL_NONUT = SE.SEFLG_SWIEPH | SE.SEFLG_NOGDEFL | SE.SEFLG_NONUT
const norm = (x: number): number => ((x % 360) + 360) % 360

describe('astro-core §2.2.1 Cost: the memo of (2) and its rate (IR-PA3 R15, IR-GO R21)', () => {
  // Instants no other case of this file reads, so each starts as a new instant of the memo.
  let next = 2461300.123
  const fresh = (): number => (next += 0.37)

  it('a longitude alone takes one call at a new instant and none at a known one; a full position takes three, or two once (2) is known', () => {
    for (const mode of ['TRUE_CITRA', 'TRUE_REVATI', 'TRUE_PUSHYA'] as const) {
      const s = withMode(mode)
      let t = fresh()
      expect(count(() => siderealLongitude(t, 'Sa', s)), `${mode} longitude, new instant`).toBe(1)
      expect(count(() => siderealLongitude(t, 'Ju', s)), `${mode} longitude, known instant`).toBe(0)
      expect(count(() => siderealPosition(t, 'Sa', s)), `${mode} position after a longitude: the rate alone`).toBe(2)
      expect(count(() => siderealPosition(t, 'Ma', s)), `${mode} position, rate known`).toBe(0)
      t = fresh()
      expect(count(() => fixedStarSiderealLongitude('Spica', t, s)), `${mode} star, new instant`).toBe(1)
      t = fresh()
      expect(count(() => siderealPosition(t, 'Mo', s)), `${mode} position, new instant`).toBe(3)
      expect(count(() => siderealLongitude(t, 'Mo', s)), `${mode} longitude after a position`).toBe(0)
    }
  })

  it('the memo is emptied when the sidereal mode changes, and kept for one mode across instants', () => {
    const t = fresh()
    const u = fresh()
    expect(count(() => siderealLongitude(t, 'Sa', withMode('TRUE_CITRA')))).toBe(1)
    expect(count(() => siderealLongitude(u, 'Sa', withMode('TRUE_CITRA')))).toBe(1)
    expect(count(() => siderealLongitude(t, 'Sa', withMode('TRUE_CITRA')))).toBe(0)
    expect(count(() => siderealLongitude(t, 'Sa', withMode('TRUE_PUSHYA')))).toBe(1)
    expect(count(() => siderealLongitude(t, 'Sa', withMode('TRUE_CITRA')))).toBe(1)
  })

  it('under a fixed ΔT the memo is emptied: values are SE’s under that ΔT, bit for bit, and SE’s own again after it', () => {
    const s = withMode('TRUE_PUSHYA')
    const t = 2461253.815 // the 2026 passage of δ Cnc (C1 entry of the Review log)
    const h = 2 ** -10 // §2.2.1 (3)
    const { jdUtMin, jdUtMax } = ephemerisRange()
    /** §2.2.1 (4) from SE called directly under the ΔT in force: the position and its speed. */
    const direct = (): { lon: number; speed: number } => {
      const d = calc_ut(t, SE.SE_SATURN, SE.SEFLG_SWIEPH | SE.SEFLG_SPEED | SE.SEFLG_NONUT).data as number[]
      const M = (x: number): number => get_ayanamsa_ex_ut(x, NOGDEFL_NONUT).data
      const lo = Math.max(t - h, jdUtMin)
      const hi = Math.min(t + h, jdUtMax)
      return { lon: norm((d[0] as number) - M(t)), speed: (d[3] as number) - (M(hi) - M(lo)) / (hi - lo) }
    }
    const before = siderealPosition(t, 'Sa', s)
    expect({ lon: before.lon, speed: before.speedLon }).toEqual(direct())
    expect(count(() => siderealPosition(t, 'Sa', s)), 'known instant').toBe(0)
    const inside = withUserDeltaT(0.01, () => {
      let p = before
      expect(count(() => (p = siderealPosition(t, 'Sa', s))), 'the same instant under a fixed ΔT: recomputed').toBe(3)
      expect({ lon: p.lon, speed: p.speedLon }).toEqual(direct())
      expect(siderealLongitude(t, 'Sa', s)).toBe(p.lon)
      return p
    })
    // ΔT 0.01 d moves Saturn by about 0.3″; the ayanāṃśa part a stale memo entry would carry is about 0.001″.
    expect(Math.abs(inside.lon - before.lon) * 3600).toBeGreaterThan(0.2)
    let after = inside
    expect(count(() => (after = siderealPosition(t, 'Sa', s))), 'SE’s own ΔT again: recomputed').toBe(3)
    expect([after.lon, after.speedLon]).toEqual([before.lon, before.speedLon])
  })

  describe('the ephemeris path', () => {
    let other = ''
    beforeAll(() => {
      other = mkdtempSync(join(tmpdir(), 'jyotish-ephe-'))
      for (const f of readdirSync(EPHE)) symlinkSync(join(EPHE, f), join(other, f))
    })
    afterAll(() => {
      initEphemeris(EPHE)
      rmSync(other, { recursive: true, force: true })
    })

    it('a new path empties the memo; the same path keeps it', () => {
      const s = withMode('TRUE_REVATI')
      const t = fresh()
      const first = siderealLongitude(t, 'Ve', s)
      initEphemeris(EPHE) // the same path: no change
      expect(count(() => siderealLongitude(t, 'Ve', s))).toBe(0)
      initEphemeris(other) // the same files under another path: every result is recomputed
      expect(count(() => expect(siderealLongitude(t, 'Ve', s)).toBe(first))).toBe(1)
    })
  })

  it('two tables of 2^16 instants (C55): a full table becomes the previous one and is still read, so an instant survives the next 2^16 new ones; it goes when that table is dropped', () => {
    const s = withMode('TRUE_CITRA')
    const t0 = 2400000.25
    const at = (i: number): number => t0 + i * 2 ** -8
    siderealLongitude(t0 + 0.5, 'Su', withMode('TRUE_PUSHYA'))
    expect(count(() => siderealLongitude(t0, 'Su', s))).toBe(1) // the mode changed: the memo now holds t0 alone
    for (let i = 1; i < 2 ** 16; i++) siderealLongitude(at(i), 'Su', s)
    expect(count(() => siderealLongitude(t0, 'Su', s)), '2^16 instants held').toBe(0)
    expect(count(() => siderealLongitude(at(2 ** 16), 'Su', s)), 'a new instant: the full table becomes the previous one').toBe(1)
    // a single table emptied when full (before C55) recomputed t0 here, partway through a request
    expect(count(() => siderealLongitude(t0, 'Su', s)), 't0 is read from the previous table').toBe(0)
    for (let i = 2 ** 16 + 1; i < 2 ** 17; i++) siderealLongitude(at(i), 'Su', s)
    expect(count(() => siderealLongitude(t0, 'Su', s)), 'the current table is full again; t0 still held').toBe(0)
    expect(count(() => siderealLongitude(at(2 ** 17), 'Su', s)), 'a new instant: the previous table, with t0, is dropped').toBe(1)
    expect(count(() => siderealLongitude(t0, 'Su', s)), 't0 went with the previous table').toBe(1)
    expect(count(() => siderealLongitude(at(2 ** 16), 'Su', s)), 'the instants of the former current table are held').toBe(0)
  })
})
