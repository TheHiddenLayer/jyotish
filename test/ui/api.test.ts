/**
 * The renderer's IPC result helpers (src/renderer/src/api.ts): an error's text for a message is the message alone; the
 * engine's code is for a tooltip or a details line.
 */
import { describe, expect, it } from 'vitest'
import { EngineCallError, errorCode, errorDetail, errorText, unwrap } from '../../src/renderer/src/api'

describe('error text (api.ts)', () => {
  it('a message reads the message alone, never the code at the start of a sentence', () => {
    const e = new EngineCallError('INVALID_INPUT', 'The birth date is not a calendar date.')
    expect(errorText(e)).toBe('The birth date is not a calendar date.')
    expect(`Save failed: ${errorText(e)}`).toBe('Save failed: The birth date is not a calendar date.')
    expect(errorText(new Error('disk full'))).toBe('disk full')
    expect(errorText('plain')).toBe('plain')
  })

  it('the code is kept for a tooltip or a details line', () => {
    const e = new EngineCallError('ENGINE_UNAVAILABLE', 'The ephemeris files are missing.')
    expect(errorCode(e)).toBe('ENGINE_UNAVAILABLE')
    expect(errorDetail(e)).toBe('ENGINE_UNAVAILABLE: The ephemeris files are missing.')
    expect(errorCode(new Error('x'))).toBeNull()
    expect(errorDetail(new Error('x'))).toBe('x')
  })

  it('unwrap throws an EngineCallError carrying the result’s code', () => {
    expect(unwrap({ ok: true, value: 3 })).toBe(3)
    let caught: unknown = null
    try {
      unwrap({ ok: false, error: { code: 'DATE_OUT_OF_RANGE', message: 'Outside the ephemeris range.' } })
    } catch (err) {
      caught = err
    }
    expect(caught).toBeInstanceOf(EngineCallError)
    expect(errorText(caught)).toBe('Outside the ephemeris range.')
    expect(errorCode(caught)).toBe('DATE_OUT_OF_RANGE')
  })
})
