/**
 * The per-tab instrument store (INSTRUMENTS-PORT §4.8, §4.11 "bus", R-Q): two tabs keep separate instants; `N`
 * restores `'now'`; each instrument's segment, X, reference, zoom, window and mode survive a view switch and a tab
 * switch in their own tab and never cross tabs; a new tab opens at the defaults; a closed tab's record is dropped, so
 * a chart reopened in a new tab starts again at the defaults.
 */
import { afterEach, describe, expect, it } from 'vitest'
import { createElement, type ReactElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import {
  TAB_DEFAULTS,
  instrumentView,
  pruneTabs,
  setInstant,
  setOpen,
  setTrialOffset,
  setView,
  subscribe,
  tabBus,
  tabIdOf,
  toNow,
  useInstrumentView,
  useTabBus,
  type InstrumentView,
} from '../../../../src/renderer/src/instruments/kit/bus'
import { TRIAL_OFFSET_MAX_MS } from '@shared/types'

afterEach(() => pruneTabs([]))

const FULL: Required<InstrumentView> = { segment: 'Ju/Sa', x: 412.5, reference: 'Candra', zoom: 4, window: { start: 2460000.5, end: 2460365.75 }, mode: 'Sun-locked' }

describe('two tabs, kept apart', () => {
  it('each tab keeps its own instant; N restores now in that tab only', () => {
    setInstant('tab-1', 2461000.25)
    setInstant('tab-2', 2461500.75)
    expect(tabBus('tab-1').instant).toBe(2461000.25)
    expect(tabBus('tab-2').instant).toBe(2461500.75)
    toNow('tab-1')
    expect(tabBus('tab-1').instant).toBe('now')
    expect(tabBus('tab-2').instant).toBe(2461500.75)
  })

  it("every field of an instrument's state stays in its own tab; a tab never written reads the defaults", () => {
    setView('tab-1', 'dasha-clock', FULL)
    expect(instrumentView('tab-1', 'dasha-clock')).toEqual(FULL)
    expect(instrumentView('tab-2', 'dasha-clock')).toEqual({})
    expect(instrumentView('tab-1', 'other')).toEqual({})
    expect(tabBus('tab-3')).toBe(TAB_DEFAULTS)
    expect(tabBus(null)).toBe(TAB_DEFAULTS)
    expect(Object.isFrozen(TAB_DEFAULTS)).toBe(true)
  })

  it('the trial offset and the opened cards are per tab', () => {
    setTrialOffset('tab-1', 252_000)
    setOpen('tab-1', 'dashas/clock', true)
    expect(tabBus('tab-1')).toMatchObject({ trialOffsetMs: 252_000, open: { 'dashas/clock': true } })
    expect(tabBus('tab-2')).toMatchObject({ trialOffsetMs: 0, open: {} })
  })
})

describe('the trial offset as the engine takes it (IK §10, IC §10.1)', () => {
  it('keeps the whole milliseconds of the figure', () => {
    setTrialOffset('tab-1', 252_000.9)
    expect(tabBus('tab-1').trialOffsetMs).toBe(252_000)
    setTrialOffset('tab-1', -7_250.6)
    expect(tabBus('tab-1').trialOffsetMs).toBe(-7_250)
    setTrialOffset('tab-1', TRIAL_OFFSET_MAX_MS)
    expect(tabBus('tab-1').trialOffsetMs).toBe(TRIAL_OFFSET_MAX_MS)
    setTrialOffset('tab-1', -TRIAL_OFFSET_MAX_MS - 0.5)
    expect(tabBus('tab-1').trialOffsetMs).toBe(-TRIAL_OFFSET_MAX_MS)
  })

  it('a figure under 1 ms in size (−0 included) is no trial: 0, never −0', () => {
    for (const ms of [0.6, -0.4, -0, -0.999]) {
      setTrialOffset('tab-1', 5_000)
      setTrialOffset('tab-1', ms)
      expect(Object.is(tabBus('tab-1').trialOffsetMs, 0)).toBe(true)
    }
    // from the defaults, a sub-millisecond figure changes nothing
    let calls = 0
    const off = subscribe(() => calls++)
    setTrialOffset('tab-2', -0.4)
    off()
    expect(calls).toBe(0)
    expect(tabBus('tab-2')).toBe(TAB_DEFAULTS)
  })

  it('refuses a figure that is not finite or over 6 h, and leaves the bus as it was', () => {
    setTrialOffset('tab-1', 252_000)
    const before = tabBus('tab-1')
    let calls = 0
    const off = subscribe(() => calls++)
    for (const ms of [NaN, Infinity, -Infinity, TRIAL_OFFSET_MAX_MS + 1, -TRIAL_OFFSET_MAX_MS - 1, 1e300]) {
      expect(() => setTrialOffset('tab-1', ms)).toThrow(RangeError)
      expect(() => setTrialOffset('tab-2', ms)).toThrow(/a trial offset is a finite number of ms within ±21600000/)
    }
    off()
    expect(calls).toBe(0)
    expect(tabBus('tab-1')).toBe(before)
    expect(tabBus('tab-2')).toBe(TAB_DEFAULTS)
  })
})

describe('setView', () => {
  it('merges a patch, resets a field set to undefined, and keeps the record when nothing changes', () => {
    setView('tab-1', 'v', { zoom: 2, mode: 'a' })
    setView('tab-1', 'v', { x: 10 })
    expect(instrumentView('tab-1', 'v')).toEqual({ zoom: 2, mode: 'a', x: 10 })
    setView('tab-1', 'v', { mode: undefined })
    expect(instrumentView('tab-1', 'v')).toEqual({ zoom: 2, x: 10 })
    const before = tabBus('tab-1')
    let calls = 0
    const off = subscribe(() => calls++)
    setView('tab-1', 'v', { zoom: 2 })
    setView('tab-1', 'v', { mode: undefined })
    setInstant('tab-1', 'now')
    setTrialOffset('tab-1', 0)
    setOpen('tab-1', 'k', false)
    expect(tabBus('tab-1')).toBe(before)
    expect(calls).toBe(0)
    // an equal window is no change; a different one is
    setView('tab-1', 'v', { window: { start: 1, end: 2 } })
    expect(calls).toBe(1)
    setView('tab-1', 'v', { window: { start: 1, end: 2 } })
    expect(calls).toBe(1)
    setView('tab-1', 'v', { window: { start: 1, end: 3 } })
    expect(calls).toBe(2)
    off()
  })
})

describe('a view switch and a tab switch', () => {
  /** An instrument as a host view mounts it: it reads its own state from the active tab. */
  function Probe(p: { tabId: string | null }): ReactElement {
    const v = useInstrumentView(p.tabId, 'dasha-clock')
    const b = useTabBus(p.tabId)
    return createElement('i', null, JSON.stringify({ v, instant: b.instant }))
  }
  const render = (tabId: string | null): unknown => JSON.parse(renderToStaticMarkup(createElement(Probe, { tabId })).replace(/^<i>|<\/i>$/g, '').replace(/&quot;/g, '"'))

  it('a remount (the view switched away and back) reads the state its tab kept; the other tab never sees it', () => {
    setView('tab-1', 'dasha-clock', FULL)
    setInstant('tab-1', 2461000.25)
    expect(render('tab-1')).toEqual({ v: FULL, instant: 2461000.25 })
    // switch to tab-2: the defaults
    expect(render('tab-2')).toEqual({ v: {}, instant: 'now' })
    // and back
    expect(render('tab-1')).toEqual({ v: FULL, instant: 2461000.25 })
  })

  it('a closed tab is dropped: the same id reopened is at the defaults; open tabs keep theirs', () => {
    setView('tab-1', 'dasha-clock', FULL)
    setView('tab-2', 'dasha-clock', { zoom: 3 })
    let calls = 0
    const off = subscribe(() => calls++)
    pruneTabs(['tab-2'])
    expect(calls).toBe(1)
    pruneTabs(['tab-2'])
    expect(calls).toBe(1)
    off()
    expect(render('tab-1')).toEqual({ v: {}, instant: 'now' })
    expect(instrumentView('tab-2', 'dasha-clock')).toEqual({ zoom: 3 })
  })
})

describe('tabIdOf', () => {
  it("reads the chart tab id from an instrument's idPrefix", () => {
    expect(tabIdOf('dashas-tab-3')).toBe('tab-3')
    expect(tabIdOf('tab-12')).toBe('tab-12')
    expect(tabIdOf('chart-wheel-tab-1')).toBe('tab-1')
    expect(tabIdOf('dashas-tab-')).toBeNull()
    expect(tabIdOf('dashas')).toBeNull()
    expect(tabIdOf('mytab-3')).toBeNull()
  })
})
