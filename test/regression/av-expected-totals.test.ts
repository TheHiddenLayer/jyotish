/**
 * Regression (review finding "Aṣṭakavarga view hard-codes the BPHS totals"). Under the selectable
 * `strength.ashtakavarga.bavVariant = bphsLiteralText` the engine legitimately gives Ju 54 / SAV 335 (strength §A2.2)
 * and reports invariantsOk = true, but the renderer's invariant check (display §8.4a) compared with the hard-coded
 * 56 / 337 and showed a false "invariant violated" error banner. Fix: the engine reports the expected totals of the
 * table in force (AshtakavargaResult.expectedTotals) and the display asserts against them.
 */
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { computeChart, DEFAULT_CALC_SETTINGS, initEphemeris, mergeCalcSettings } from '@engine/index'
import { avInvariantViolations, sum } from '../../src/renderer/src/model/ashtakavarga'

initEphemeris(resolve('resources/ephe'))

const input = {
  name: 'x',
  dateTime: { year: 1990, month: 5, day: 10, hour: 9, minute: 0, second: 0 },
  place: { name: 'Delhi', lat: 28.61, lon: 77.21, elevation: 0, tz: 'Asia/Kolkata' },
  timeMode: 'zone' as const,
}

describe('ashtakavarga display invariants follow the BAV variant (strength §A2.2, display §8.4a)', () => {
  it('bphsLiteralText: Ju 54, SAV 335, no violation', () => {
    const av = computeChart(input, mergeCalcSettings({ strength: { ashtakavarga: { bavVariant: 'bphsLiteralText' } } })).ashtakavarga
    expect(av.invariantsOk).toBe(true)
    expect(av.expectedTotals.bav.Ju).toBe(54)
    expect(av.expectedTotals.sav).toBe(335)
    expect(sum(av.sav)).toBe(335)
    expect(avInvariantViolations(av)).toEqual([])
  })
  it('default BPHS: Ju 56, SAV 337, no violation; a corrupted total is still caught', () => {
    const av = computeChart(input, DEFAULT_CALC_SETTINGS).ashtakavarga
    expect(av.expectedTotals.sav).toBe(337)
    expect(avInvariantViolations(av)).toEqual([])
    const bad = { ...av, expectedTotals: { ...av.expectedTotals, bav: { ...av.expectedTotals.bav, Ju: 54 } } }
    expect(avInvariantViolations(bad).some((v) => v.startsWith('BAV Ju total 56 (expected 54)'))).toBe(true)
  })
})
