/** Birth form parsing / validation (astro-core §1.3 range, §4.1 time modes). */
import { describe, expect, it } from 'vitest'
import { EMPTY_FIELDS, buildInput, fieldsFromInput, formatOffsetInput, inSupportedRange, parseDate, parseOffset, parseTime } from '../../src/renderer/src/model/birthInput'

describe('birth input', () => {
  it('parses offsets', () => {
    expect(parseOffset('+05:30')).toBe(330)
    expect(parseOffset('-4')).toBe(-240)
    expect(parseOffset('+05:53:28')).toBeCloseTo(353 + 28 / 60, 9)
    expect(parseOffset('5:3')).toBeNull()
    expect(parseOffset('+15:00')).toBeNull()
    expect(formatOffsetInput(330)).toBe('+05:30')
    expect(formatOffsetInput(-210)).toBe('-03:30')
  })
  it('parses dates and times with seconds', () => {
    expect(parseDate('2000-02-29')).toEqual({ year: 2000, month: 2, day: 29 })
    expect(parseDate('1900-02-29')).toBeNull()
    expect(parseTime('17:30:05')).toEqual({ hour: 17, minute: 30, second: 5 })
    expect(parseTime('24:00')).toBeNull()
  })
  it('supported range 1800-02-01 .. 2399-11-30', () => {
    expect(inSupportedRange({ year: 1800, month: 2, day: 1 })).toBe(true)
    expect(inSupportedRange({ year: 1800, month: 1, day: 31 })).toBe(false)
    expect(inSupportedRange({ year: 2399, month: 12, day: 1 })).toBe(false)
  })
  it('builds a ChartInput and reports field errors', () => {
    const bad = buildInput({ ...EMPTY_FIELDS, date: 'x' })
    expect(bad.input).toBeNull()
    expect(Object.keys(bad.errors).sort()).toEqual(['date', 'lat', 'lon', 'tz'])
    const ok = buildInput({ ...EMPTY_FIELDS, name: 'A', date: '2000-01-01', time: '17:30:00', lat: '28.6139', lon: '77.209', tz: 'Asia/Kolkata', placeName: 'New Delhi' })
    expect(ok.errors).toEqual({})
    expect(ok.input?.dateTime).toEqual({ year: 2000, month: 1, day: 1, hour: 17, minute: 30, second: 0 })
    expect(ok.input?.timeMode).toBe('zone')
    expect(ok.input && fieldsFromInput(ok.input).time).toBe('17:30:00')
  })
  it('fixed offset mode carries the offset', () => {
    const r = buildInput({ ...EMPTY_FIELDS, date: '1940-05-01', lat: '19', lon: '72.8', tz: '', timeMode: 'fixedOffset', fixedOffset: '+04:51' })
    expect(r.errors).toEqual({})
    expect(r.input?.fixedOffsetMinutes).toBe(291)
  })
})
