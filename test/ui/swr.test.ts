/**
 * Stale-while-revalidate with a request sequence guard (plan-redesign P8; U5 acceptance 1), and `useSwr` on a section
 * shown again (U1 Chart tabs stay mounted, SCOPE C148).
 */
import { Activity, createElement, type ReactElement } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { swrInitial, swrReducer, useDelayed, useSwr, type SwrAction, type SwrState } from '../../src/renderer/src/model/swr'
import { installDom, type Dom } from './instruments/kit/fixtures/fakeDom'
import { acted, actNow, renderInto, type Rendered } from './instruments/kit/fixtures/render'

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

/**
 * A section shown again under `<Activity>` has its effects created again. `useSwr` asked its key again, so the answer
 * it held showed as pending, and `useDelayed`, still holding that key from the first slow answer, was true from the
 * first render, before its 150 ms: Transit's Saturn panel drew its progress row for two frames, 26 px too tall
 * (detail-QA round 1, G1). Now an effect created again for the key and attempt it last asked asks nothing; a new key
 * or a retry still asks.
 */
describe('useSwr on a section shown again', () => {
  let dom: Dom
  let view: Rendered
  afterEach(() => {
    view.unmount()
    vi.useRealTimers()
    dom.uninstall()
  })

  /** What one render of the section returned. */
  interface Seen {
    slow: boolean
    value: string | null
    pending: boolean
  }

  /**
   * A section that asks its key, each answer left to the test (`answer`): the keys it asked, what each render returned,
   * its retry, and the tree that shows or hides it.
   */
  function section(): { asked: string[]; seen: Seen[]; answer: (v: string) => void; retry: () => void; tree: (mode: 'visible' | 'hidden', key?: string) => ReactElement } {
    const asked: string[] = []
    const seen: Seen[] = []
    let answer: (v: string) => void = () => undefined
    let retry: () => void = () => undefined
    function Section({ k }: { k: string }): null {
      const swr = useSwr(k, () => {
        asked.push(k)
        return new Promise<string>((res) => (answer = res))
      })
      const slow = useDelayed(swr.pending ? swr.key : null, 150)
      retry = swr.retry
      seen.push({ slow, value: swr.value, pending: swr.pending })
      return null
    }
    return {
      asked,
      seen,
      answer: (v) => answer(v),
      retry: () => retry(),
      tree: (mode, key = 'k') => createElement(Activity, { mode, children: createElement(Section, { k: key }) }),
    }
  }

  it('with its answer held, it asks nothing again and is not slow before 150 ms', async () => {
    dom = installDom()
    vi.useFakeTimers()
    view = renderInto(dom)
    const s = section()
    view.render(s.tree('visible'))
    actNow(() => vi.advanceTimersByTime(200)) // the first answer is slow: useDelayed holds the key
    expect(s.seen.at(-1)).toEqual({ slow: true, value: null, pending: true })
    await acted(() => s.answer('v'))
    view.render(s.tree('hidden'))
    s.seen.length = 0
    view.render(s.tree('visible'))
    expect(s.asked).toEqual(['k'])
    expect(s.seen.length).toBeGreaterThan(0)
    expect(s.seen.every((r) => !r.slow && !r.pending && r.value === 'v')).toBe(true)
  })

  it('with its answer still to come, it asks nothing again and the answer lands', async () => {
    dom = installDom()
    vi.useFakeTimers()
    view = renderInto(dom)
    const s = section()
    view.render(s.tree('visible'))
    view.render(s.tree('hidden'))
    view.render(s.tree('visible'))
    expect(s.asked).toEqual(['k'])
    await acted(() => s.answer('v'))
    expect(s.seen.at(-1)).toEqual({ slow: false, value: 'v', pending: false })
  })

  it('a retry and a new key still ask, and a slow retry shows its progress', async () => {
    dom = installDom()
    vi.useFakeTimers()
    view = renderInto(dom)
    const s = section()
    view.render(s.tree('visible'))
    await acted(() => s.answer('v'))
    view.render(s.tree('hidden'))
    view.render(s.tree('visible'))
    actNow(() => s.retry())
    expect(s.asked).toEqual(['k', 'k'])
    actNow(() => vi.advanceTimersByTime(150))
    expect(s.seen.at(-1)).toEqual({ slow: true, value: 'v', pending: true })
    await acted(() => s.answer('w'))
    view.render(s.tree('visible', 'k2'))
    expect(s.asked).toEqual(['k', 'k', 'k2'])
    expect(s.seen.at(-1)).toEqual({ slow: false, value: 'w', pending: true })
  })
})
