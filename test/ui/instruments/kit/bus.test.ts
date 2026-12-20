/**
 * The per-tab instrument store (INSTRUMENTS-PORT §4.8, §4.11 "bus", R-Q; IK.md §10): two tabs keep separate instants
 * and picked observer places; `N` restores `'now'`; each instrument's segment, X, reference, zoom, window and mode survive a view switch and a tab
 * switch in their own tab and never cross tabs; a new tab opens at the defaults; a closed tab's record is dropped, so
 * a chart reopened in a new tab starts again at the defaults.
 */
import { afterEach, describe, expect, it } from 'vitest'
import { createElement, type ReactElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import {
  INSTANT_END,
  INSTANT_MIN,
  TAB_DEFAULTS,
  instantInRange,
  instrumentView,
  onInstantRefused,
  pruneTabs,
  setInstant,
  setOpen,
  setPlace,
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
import { TRIAL_OFFSET_MAX_MS, type Place } from '@shared/types'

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

  it('the observer place picked in the Transits view is per tab; none picked is null; an equal place is no change', () => {
    const delhi: Place = { name: 'Delhi', lat: 28.61, lon: 77.21, elevation: 216, tz: 'Asia/Kolkata', countryCode: 'IN' }
    expect(TAB_DEFAULTS.place).toBeNull()
    let writes = 0
    const off = subscribe(() => (writes += 1))
    setPlace('tab-1', delhi)
    expect(tabBus('tab-1').place).toEqual(delhi)
    expect(tabBus('tab-2').place).toBeNull()
    // the same place, field by field (a new object): nothing written
    const kept = tabBus('tab-1')
    setPlace('tab-1', { ...delhi })
    expect(tabBus('tab-1')).toBe(kept)
    // another place, then none picked (the view's Reset)
    setPlace('tab-1', { ...delhi, name: 'New Delhi' })
    setPlace('tab-1', null)
    expect(tabBus('tab-1').place).toBeNull()
    expect(writes).toBe(3)
    off()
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

describe('the view instant is held to the transit chart’s span (SCOPE C90; IR-SU Request 14)', () => {
  it('is [1800-02-01 00:00:00, 2399-12-01 00:00:00) UT: JD 2378527.5 included, 2597610.5 excluded', () => {
    // 1800-02-01 is 31 days after JD 2378496.5 (1800-01-01 00:00 UT); 2399-12-01 is 31 days before JD 2597641.5
    // (2400-01-01 00:00 UT, 400 Gregorian years of 146097 days after JD 2451544.5, 2000-01-01 00:00 UT)
    expect([INSTANT_MIN, INSTANT_END]).toEqual([2378496.5 + 31, 2451544.5 + 146097 - 31])
    expect([INSTANT_MIN, INSTANT_END - 1e-6, 'now' as const].map(instantInRange)).toEqual([true, true, true])
    expect([INSTANT_MIN - 1e-6, INSTANT_END, NaN, Infinity, -Infinity].map(instantInRange)).toEqual([false, false, false, false, false])
    // read to the millisecond, as transitInput dates the chart (IR-SU Request 23): a JD less than 0.5 ms below a bound
    // reads as the bound, so 1e-9 d (0.09 ms) below the start is taken and below the end refused
    expect([INSTANT_MIN - 1e-9, INSTANT_END - 1e-9].map(instantInRange)).toEqual([true, false])
  })

  it('setInstant reads the instant to the millisecond: it takes what dates a served transit chart and refuses, the record unchanged, what does not (IR-SU Request 23: the raw JD took 12 JDs whose chart is refused)', () => {
    const jd = (ms: number): number => ms / 86_400_000 + 2440587.5
    const writes: number[] = []
    const off = subscribe(() => writes.push(1))
    // taken: the span's last millisecond, its first, and a JD 0.08 ms before the first, read as 1800-02-01 00:00:00.000
    for (const t of [jd(Date.UTC(2399, 10, 30, 23, 59, 59, 999)), jd(Date.UTC(1800, 1, 1)), 2378527.499999999]) {
      expect(setInstant('tab-1', t), `JD ${t}`).toBe(true)
      expect(tabBus('tab-1').instant).toBe(t)
    }
    expect(writes).toHaveLength(3)
    // refused: 2399-12-01 00:00:00.000 UT, a JD read as it, the millisecond before the span, a day beyond either end,
    // NaN and ±∞
    const held = tabBus('tab-1')
    writes.length = 0
    for (const t of [jd(Date.UTC(2399, 11, 1)), 2597610.499999999, jd(Date.UTC(1800, 0, 31, 23, 59, 59, 999)), jd(Date.UTC(2400, 0, 1, 12)), jd(Date.UTC(1799, 11, 31, 12)), NaN, Infinity, -Infinity])
      expect(setInstant('tab-1', t), `JD ${t}`).toBe(false)
    expect(tabBus('tab-1')).toBe(held)
    expect(writes).toEqual([])
    off()
  })

  it('every writer is bound: a move outside leaves the instant where it was, returns false and is heard with its tab; one inside is set', () => {
    expect(setInstant('tab-1', 2461000.25)).toBe(true)
    const before = tabBus('tab-1')
    const heard: string[] = []
    let writes = 0
    const off = onInstantRefused((tab) => heard.push(tab))
    const offW = subscribe(() => writes++)
    // the end itself; the dial's → from 2399-11-30 12:00 UT; the River's boundary steps past either end (IR-SU §4.1: a
    // chart of 2399-11-30 has its next mahādaśā at 2404-08-20 13:03:24 UT, one of 1800-02-01 its first at 1793-10-17
    // 14:46:37 UT); just before the start; a NaN
    const jd = (ms: number): number => ms / 86_400_000 + 2440587.5
    for (const t of [INSTANT_END, INSTANT_END + 0.5, jd(Date.UTC(2404, 7, 20, 13, 3, 24)), jd(Date.UTC(1793, 9, 17, 14, 46, 37)), INSTANT_MIN - 1e-6, NaN]) expect(setInstant('tab-1', t)).toBe(false)
    expect(tabBus('tab-1')).toBe(before)
    expect([writes, heard]).toEqual([0, ['tab-1', 'tab-1', 'tab-1', 'tab-1', 'tab-1', 'tab-1']])
    // the ends: the first instant is set, the last before the end too
    expect([setInstant('tab-1', INSTANT_MIN), tabBus('tab-1').instant]).toEqual([true, INSTANT_MIN])
    expect([setInstant('tab-2', INSTANT_END - 1 / 86400), tabBus('tab-2').instant]).toEqual([true, INSTANT_END - 1 / 86400])
    expect([setInstant('tab-1', 'now'), tabBus('tab-1').instant]).toEqual([true, 'now'])
    off()
    offW()
    // unsubscribed: no longer heard
    expect(setInstant('tab-1', INSTANT_END)).toBe(false)
    expect(heard).toHaveLength(6)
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
