/**
 * The Transit view's instant held to the transit chart's span (SCOPE C90, option (a); IR-SU §11 Request 14): a typed
 * instant (views/Transits.tsx `typedProblem`) stands only in [1800-02-01 00:00:00, 2399-12-01 00:00:00) UT, the span
 * `DATE_RANGE_MESSAGE` names and the tab's instant takes (kit/bus `instantInRange`), never the ephemeris range's ~31
 * days beyond it at either end. The field takes whole minutes, so the request's last second (23:59:59) is typed as its
 * minute.
 */
import { describe, expect, it } from 'vitest'
import { DATE_RANGE_MESSAGE } from '../../src/renderer/src/model/parseInput'
import type { ZoneSpec } from '../../src/renderer/src/model/time'

interface TransitsModule {
  typedProblem: (text: string, z: ZoneSpec) => string | null
}
const transits = async (): Promise<TransitsModule> => (await import(/* @vite-ignore */ '../../src/renderer/src/views/Transits' + '.tsx')) as TransitsModule

const UTC: ZoneSpec = { kind: 'iana', zone: 'UTC', label: 'UTC' }
/** A fixed +05:30 (Asia/Kolkata kept local mean time, +05:53:28, until 1854: a fixed offset keeps the two ends alike). */
const PLUS_0530: ZoneSpec = { kind: 'fixed', offsetMinutes: 330, label: '+05:30' }

describe('the Transit view’s typed instant inside the transit chart’s span (SCOPE C90)', () => {
  it('UT: 1800-02-01 00:00 and 2399-11-30 23:59 stand; 1800-01-31 23:59, 2399-12-01 00:00 and 2399-12-31 12:00 are refused with the span named', async () => {
    const { typedProblem } = await transits()
    for (const text of ['1800-02-01 00:00', '2399-11-30 23:59']) expect(typedProblem(text, UTC), text).toBeNull()
    for (const text of ['1800-01-31 23:59', '2399-12-01 00:00', '2399-12-31 12:00']) expect(typedProblem(text, UTC), text).toBe(DATE_RANGE_MESSAGE)
    expect(DATE_RANGE_MESSAGE).toBe('Dates from 1 February 1800 to 30 November 2399 are supported.')
    expect(typedProblem('2399-11-30', UTC)).toBe('Write the date and time as YYYY-MM-DD HH:MM.')
  })

  it('on the observer’s clock the span is still UT: at +05:30 1800-02-01 05:30 stands and 05:29 is refused; 2399-12-01 05:29 stands and 05:30 is refused', async () => {
    const { typedProblem } = await transits()
    expect(typedProblem('1800-02-01 05:30', PLUS_0530)).toBeNull()
    expect(typedProblem('1800-02-01 05:29', PLUS_0530)).toBe(DATE_RANGE_MESSAGE)
    expect(typedProblem('2399-12-01 05:29', PLUS_0530)).toBeNull()
    expect(typedProblem('2399-12-01 05:30', PLUS_0530)).toBe(DATE_RANGE_MESSAGE)
  })
})
