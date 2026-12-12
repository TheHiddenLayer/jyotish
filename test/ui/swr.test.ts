/** Stale-while-revalidate with a request sequence guard (plan-redesign P8; U5 acceptance 1). */
import { describe, expect, it } from 'vitest'
import { swrInitial, swrReducer, type SwrAction, type SwrState } from '../../src/renderer/src/model/swr'

const run = (actions: SwrAction<string>[]): SwrState<string> => actions.reduce((s, a) => swrReducer(s, a), swrInitial<string>())

describe('swrReducer', () => {
  it('keeps the last value while the next request is pending (never blank on recompute)', () => {
    const s = run([
      { type: 'request', seq: 1, key: 'd1' },
      { type: 'resolve', seq: 1, value: 'day 1' },
      { type: 'request', seq: 2, key: 'd2' },
    ])
    expect(s.value).toBe('day 1')
    expect(s.valueKey).toBe('d1')
    expect(s.key).toBe('d2')
    expect(s.pending).toBe(true)
  })
  it('drops an out-of-order response: the older answer arriving last never overwrites the newer', () => {
    const s = run([
      { type: 'request', seq: 1, key: 'd1' },
      { type: 'request', seq: 2, key: 'd2' },
      { type: 'resolve', seq: 2, value: 'day 2' },
      { type: 'resolve', seq: 1, value: 'day 1' },
    ])
    expect(s.value).toBe('day 2')
    expect(s.valueKey).toBe('d2')
    expect(s.pending).toBe(false)
  })
  it('drops a superseded response while the newest is still pending', () => {
    const s = run([
      { type: 'request', seq: 1, key: 'd1' },
      { type: 'resolve', seq: 1, value: 'day 1' },
      { type: 'request', seq: 2, key: 'd2' },
      { type: 'request', seq: 3, key: 'd3' },
      { type: 'resolve', seq: 2, value: 'day 2' },
    ])
    expect(s.value).toBe('day 1')
    expect(s.pending).toBe(true)
    expect(s.key).toBe('d3')
  })
  it('ignores a request whose sequence number is not newer', () => {
    const a = run([{ type: 'request', seq: 5, key: 'd5' }])
    const b = swrReducer(a, { type: 'request', seq: 4, key: 'd4' })
    expect(b).toBe(a)
  })
  it('a failure of the newest request keeps the last value and records the error; a stale failure is dropped', () => {
    const s = run([
      { type: 'request', seq: 1, key: 'd1' },
      { type: 'resolve', seq: 1, value: 'day 1' },
      { type: 'request', seq: 2, key: 'd2' },
      { type: 'reject', seq: 1, error: 'old' },
    ])
    expect(s.error).toBeNull()
    expect(s.pending).toBe(true)
    const f = swrReducer(s, { type: 'reject', seq: 2, error: 'engine failed' })
    expect(f.value).toBe('day 1')
    expect(f.error).toBe('engine failed')
    expect(f.pending).toBe(false)
  })
  it('a new request clears the previous error', () => {
    const s = run([
      { type: 'request', seq: 1, key: 'd1' },
      { type: 'reject', seq: 1, error: 'x' },
      { type: 'request', seq: 2, key: 'd2' },
    ])
    expect(s.error).toBeNull()
  })
  it('a retry of the same key (an error\'s "Try again", U5 QA2 #16) is a new request: it clears the error, keeps the value', () => {
    const failed = run([
      { type: 'request', seq: 1, key: 'd1' },
      { type: 'resolve', seq: 1, value: 'day 1' },
      { type: 'request', seq: 2, key: 'd2' },
      { type: 'reject', seq: 2, error: 'engine failed' },
    ])
    const retry = swrReducer(failed, { type: 'request', seq: 3, key: 'd2' })
    expect(retry.error).toBeNull()
    expect(retry.pending).toBe(true)
    expect(retry.value).toBe('day 1')
    expect(retry.key).toBe('d2')
    const ok = swrReducer(retry, { type: 'resolve', seq: 3, value: 'day 2' })
    expect(ok).toMatchObject({ value: 'day 2', valueKey: 'd2', pending: false, error: null })
    // the failed attempt answering late changes nothing
    expect(swrReducer(ok, { type: 'reject', seq: 2, error: 'late' })).toBe(ok)
  })
})
