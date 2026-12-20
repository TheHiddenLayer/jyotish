/**
 * The display save's e2e hook (state.tsx; IK.md §16 `window.__verify.flushDisplay`, test/e2e/lib/harness
 * `flushDisplayHook`): while the provider is mounted the page's verify object carries `flushDisplay`, which saves the
 * pending display patch at once and resolves true once it is stored; with nothing pending while the idle timer's save
 * is in flight, it answers as that save once it settles; false where nothing is pending or in flight (the harness then
 * reads the settings as two reads that agree) and where the save fails. Unmounted, the hook is gone.
 */
import { act, createElement, type ReactElement, type ReactNode } from 'react'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import type { JyotishApi } from '@shared/api'
import type { DeepPartial, DisplaySettings } from '@shared/types'
import { DEFAULT_CALC_SETTINGS, DEFAULT_DISPLAY_SETTINGS } from '@shared/settings'
import { installDom, type Dom } from './instruments/kit/fixtures/fakeDom'
import { renderInto } from './instruments/kit/fixtures/render'

type El = ReactElement
type Verify = { instruments: Record<string, unknown>; flushDisplay?: () => Promise<boolean> }
let AppProvider: (p: { api: JyotishApi; mock: boolean; initialSettings: unknown; children: ReactNode }) => El
let useApp: () => { setDisplay: (patch: DeepPartial<DisplaySettings>) => void }

beforeAll(async () => {
  // imported at run time: the node typecheck of the tests has no JSX
  ;({ AppProvider, useApp } = (await import(/* @vite-ignore */ '../../src/renderer/src/state' + '.tsx')) as { AppProvider: typeof AppProvider; useApp: typeof useApp })
}, 60_000)

describe('window.__verify.flushDisplay: the pending display save, stored on asking', () => {
  let dom: Dom
  afterEach(() => {
    dom.uninstall()
    vi.useRealTimers()
  })

  /** Mounts the provider over `saveSettings`; returns its `setDisplay`, the verify object and the unmount. */
  function mount(saveSettings: JyotishApi['saveSettings']): { set: (p: DeepPartial<DisplaySettings>) => void; verify: () => Verify | undefined; unmount: () => void } {
    vi.useFakeTimers()
    dom = installDom()
    let set: (p: DeepPartial<DisplaySettings>) => void = () => undefined
    const Probe = (): null => {
      set = useApp().setDisplay
      return null
    }
    const root = renderInto(dom)
    root.render(
      createElement(AppProvider, {
        api: { saveSettings } as JyotishApi,
        mock: true,
        initialSettings: { calc: DEFAULT_CALC_SETTINGS, display: DEFAULT_DISPLAY_SETTINGS },
        children: createElement(Probe),
      }),
    )
    return {
      set: (p) => set(p),
      verify: () => (globalThis as { window?: { __verify?: Verify } }).window?.__verify,
      unmount: () => root.unmount(),
    }
  }

  it('saves the pending patch at once and resolves true once it is stored; with nothing pending it resolves false and saves nothing', async () => {
    const saved: unknown[] = []
    const m = mount((req) => {
      saved.push(req)
      return Promise.resolve({ ok: true, value: { calc: DEFAULT_CALC_SETTINGS, display: DEFAULT_DISPLAY_SETTINGS } })
    })
    const flush = m.verify()?.flushDisplay
    expect(typeof flush).toBe('function')
    expect(await flush!()).toBe(false)
    expect(saved).toEqual([])
    act(() => m.set({ chartStyle: 'south' }))
    // before the 300 ms idle save: the hook stores it now, and the idle timer then saves nothing again
    expect(await m.verify()!.flushDisplay!()).toBe(true)
    expect(saved).toEqual([{ display: { chartStyle: 'south' } }])
    act(() => vi.advanceTimersByTime(1000))
    expect(saved).toHaveLength(1)
    m.unmount()
    expect(m.verify()?.flushDisplay).toBeUndefined()
  })

  it('with nothing pending while the idle save is in flight, it waits for that save and answers as it', async () => {
    // Port-C detail-QA frame-3: once the 300 ms timer had taken the patch, a flush resolved false at once and stayed
    // false after the save was stored, so the harness read the settings as two equal reads instead.
    const saved: unknown[] = []
    const answers: ((ok: boolean) => void)[] = []
    const m = mount((req) => {
      saved.push(req)
      return new Promise((res) => answers.push((ok) => res(ok ? { ok: true, value: { calc: DEFAULT_CALC_SETTINGS, display: DEFAULT_DISPLAY_SETTINGS } } : { ok: false, error: { code: 'IO_ERROR', message: 'disk full' } })))
    })
    for (const ok of [true, false]) {
      act(() => m.set({ chartStyle: ok ? 'north' : 'east' }))
      act(() => vi.advanceTimersByTime(301))
      expect(saved).toHaveLength(answers.length)
      let answer: boolean | 'waiting' = 'waiting'
      const flushed = m.verify()!.flushDisplay!().then((v) => (answer = v))
      await Promise.resolve()
      await Promise.resolve()
      expect(answer).toBe('waiting')
      answers.at(-1)!(ok)
      await flushed
      expect(answer).toBe(ok)
      // settled, the save is no longer in flight: a flush with nothing pending answers false again, saving nothing
      expect(await m.verify()!.flushDisplay!()).toBe(false)
    }
    expect(saved).toEqual([{ display: { chartStyle: 'north' } }, { display: { chartStyle: 'east' } }])
    m.unmount()
  })

  it('a save the store refuses resolves false', async () => {
    const m = mount(() => Promise.resolve({ ok: false, error: { code: 'IO_ERROR', message: 'disk full' } }))
    act(() => m.set({ chartStyle: 'east' }))
    expect(await m.verify()!.flushDisplay!()).toBe(false)
    m.unmount()
  })
})
