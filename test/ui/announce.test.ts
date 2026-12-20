/**
 * The app's one polite live region (display §12; state.tsx `announce`): a message is debounced 250 ms, the region is
 * cleared, and the message is set on the next frame, so a repeated identical message changes the region twice and is
 * spoken again. The clear is committed at once (`flushSync`): left to React's scheduler, a clear and the frame's set
 * could land in one commit when the frame ran first, and a region already holding the message would not change at all
 * (S16 and S17, wave 3: a repeated Copy as text went unheard, 1 press in 15 at 1280).
 */
import { act, createElement, type ReactElement, type ReactNode } from 'react'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import type { JyotishApi } from '@shared/api'
import { DEFAULT_CALC_SETTINGS, DEFAULT_DISPLAY_SETTINGS } from '@shared/settings'
import { installDom, type Dom, type FakeElement } from './instruments/kit/fixtures/fakeDom'
import { renderInto } from './instruments/kit/fixtures/render'

type El = ReactElement
let AppProvider: (p: { api: JyotishApi; mock: boolean; initialSettings: unknown; children: ReactNode }) => El
let useApp: () => { announce: (msg: string) => void }

beforeAll(async () => {
  // imported at run time: the node typecheck of the tests has no JSX
  ;({ AppProvider, useApp } = (await import(/* @vite-ignore */ '../../src/renderer/src/state' + '.tsx')) as { AppProvider: typeof AppProvider; useApp: typeof useApp })
}, 60_000)

describe('announce: the polite live region', () => {
  let dom: Dom
  afterEach(() => {
    dom.uninstall()
    vi.useRealTimers()
  })

  /** Mounts the provider with a child that hands out its `announce`; returns it and the live region. */
  function mount(): { say: (msg: string) => void; region: () => FakeElement } {
    vi.useFakeTimers()
    dom = installDom()
    let say: (msg: string) => void = () => undefined
    const Probe = (): null => {
      say = useApp().announce
      return null
    }
    renderInto(dom).render(
      createElement(AppProvider, {
        api: {} as JyotishApi,
        mock: true,
        initialSettings: { calc: DEFAULT_CALC_SETTINGS, display: DEFAULT_DISPLAY_SETTINGS },
        children: createElement(Probe),
      }),
    )
    const region = (): FakeElement => {
      const r = dom.container.children.find((c) => c.getAttribute('aria-live') === 'polite')
      if (!r) throw new Error('no polite live region')
      return r
    }
    return { say: (msg) => say(msg), region }
  }

  it('a message is set 250 ms after the call, on the frame after its clear', () => {
    const m = mount()
    act(() => m.say('Copied Rāśi as text'))
    act(() => vi.advanceTimersByTime(249))
    expect(m.region().textContent).toBe('')
    act(() => vi.advanceTimersByTime(1))
    expect(dom.framesQueued()).toBe(1)
    act(() => dom.frame())
    expect(m.region().textContent).toBe('Copied Rāśi as text')
  })

  it('the same message twice, 300 ms apart, reaches the region twice: its clear commits before the frame, even when the frame comes before React’s render', () => {
    const m = mount()
    const MSG = 'Copied Bhāveśa Web as text'
    act(() => m.say(MSG))
    act(() => vi.advanceTimersByTime(250))
    act(() => dom.frame())
    expect(m.region().textContent).toBe(MSG)
    act(() => vi.advanceTimersByTime(50))
    act(() => m.say(MSG))
    dom.takeMutations()
    // the debounce's timer and the frame in one turn of React's batching (the order the defect needed): what the
    // region holds between them, and every text it is given
    const between: string[] = []
    act(() => {
      vi.advanceTimersByTime(250)
      between.push(m.region().textContent)
      dom.frame()
    })
    expect(between).toEqual([''])
    expect(m.region().textContent).toBe(MSG)
    const texts = dom.takeMutations().filter((w) => w.kind === 'text' || w.kind === 'child')
    expect(texts.length).toBeGreaterThanOrEqual(2)
  })
})
