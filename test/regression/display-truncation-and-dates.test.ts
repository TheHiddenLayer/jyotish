/**
 * Regressions (review findings on display rounding and day navigation).
 *
 * 1. Combustion distance, Jaimini in-sign advancement, dasha balance and elapsed % were printed with toFixed, which
 *    rounds: an advancement of 29.99996° to 4 places became "30.0000" (the next sign), a combustion distance of
 *    9.996° read "10.00". astro-core §1.4 / display §4.1: display truncates, never rounds. Fix: formatTruncated.
 * 2. Panchanga day navigation built the next date by string arithmetic that accepted malformed or impossible dates
 *    ("2023-02-30") and produced NaN dates; a throw in any view then unmounted the whole window. Fix: shiftCivilDate
 *    validates and returns null, and views render inside an ErrorBoundary that resets on tab / chart change.
 */
import { describe, expect, it } from 'vitest'
import { formatTruncated } from '@shared/format'
import { shiftCivilDate } from '../../src/renderer/src/model/time'
import { boundaryErrorState, boundaryResetState } from '../../src/renderer/src/model/errorBoundary'

describe('formatTruncated never rounds up', () => {
  it.each([
    [9.996, 2, '9.99'],
    [29.99996, 4, '29.9999'],
    [0.12999999, 3, '0.129'],
    [-1.239, 2, '-1.23'],
    [5, 2, '5.00'],
    [1.005, 2, '1.00'],
  ] as const)('%s to %s places', (x, d, out) => {
    expect(formatTruncated(x, d)).toBe(out)
  })
})

describe('shiftCivilDate', () => {
  it('crosses month, leap day and year', () => {
    expect(shiftCivilDate('2024-02-28', 1)).toBe('2024-02-29')
    expect(shiftCivilDate('2024-02-29', 1)).toBe('2024-03-01')
    expect(shiftCivilDate('2023-12-31', 1)).toBe('2024-01-01')
    expect(shiftCivilDate('2024-01-01', -1)).toBe('2023-12-31')
  })
  it('rejects malformed or impossible dates', () => {
    expect(shiftCivilDate('2024-1', 1)).toBeNull()
    expect(shiftCivilDate('2023-02-30', 1)).toBeNull()
    expect(shiftCivilDate('', 1)).toBeNull()
  })
})

describe('ErrorBoundary state transitions', () => {
  it('captures a render error and resets when the key changes', () => {
    expect(boundaryErrorState(new Error('boom'))).toMatchObject({ error: { message: 'boom' } })
    expect(boundaryErrorState('x')).toMatchObject({ error: { message: 'x' } })
    const failed = { error: new Error('boom'), key: 'planets|1' }
    expect(boundaryResetState('planets|1', failed)).toBeNull()
    expect(boundaryResetState('dasha|1', failed)).toEqual({ error: null, key: 'dasha|1' })
  })
})
