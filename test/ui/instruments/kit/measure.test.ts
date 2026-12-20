/**
 * Instrument text widths (INSTRUMENTS-PORT §4.11, the closing pass's "measure"): every fit ladder compares fractional
 * pixels with fractional room, the figures the `clipped` audit reads, so a text the fit accepts never clips (09's
 * `fitCaption` rounded to whole pixels, and its captions clipped at 1390 and 1394 px); tabular digits share one advance,
 * so a changing figure is measured once. A face that arrives late (`document.fonts` `loadingdone`, and `ready` when the
 * page was still loading its faces) turns the kit's fonts generation: the width cache is dropped, so a width taken with
 * the fallback face is measured again, and a mounted instrument is laid out again at the new generation. A page whose
 * faces had all loaded is not measured again when `ready` settles (IK.md §5).
 */
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { createElement } from 'react'
import { auditScene } from '../../../../src/renderer/src/instruments/kit/audit'
import { SceneBuilder, type Scene } from '../../../../src/renderer/src/instruments/kit/scene'
import { DEVA_EM as DEVA_EM_NODE } from '../../../../src/renderer/src/instruments/kit/fit'
import { testMeasure } from '../../../../src/renderer/src/model/layout'
import { installDom, type Dom, type FakeElement } from './fixtures/fakeDom'
import { acted, actNow, renderInto } from './fixtures/render'

// measure.ts probes the page (the DOM library, which this test project does not type): imported at run time, typed here.
interface MeasureApi {
  digitNormal: (text: string) => string
  kitMeasure: (text: string, size: number, weight: 400 | 500 | 600) => number
  fitLadder: (options: readonly string[], room: number, width: (text: string) => number) => number
}
let M: MeasureApi
let MeasuredMount: (p: { id: string; label: string; width: number; height: number; layout: (box: { w: number; h: number }, fonts: number) => Scene }) => ReturnType<typeof createElement>
beforeAll(async () => {
  M = (await import(/* @vite-ignore */ '../../../../src/renderer/src/instruments/kit/measure' + '.ts')) as MeasureApi
  ;({ MeasuredMount } = (await import(/* @vite-ignore */ '../../../../src/renderer/src/instruments/ui/MeasuredMount' + '.tsx')) as { MeasuredMount: typeof MeasuredMount })
})

describe('digits', () => {
  it('every Latin digit reads as 0 (tabular figures), nothing else changes', () => {
    expect(M.digitNormal('Sa 12°34′56″ · 2031-07')).toBe('Sa 00°00′00″ · 0000-00')
    expect(M.digitNormal('१२°')).toBe('१२°')
  })

  it('without a DOM the kit measures by measure.ts’s fallback rule, one width for every figure of a length', () => {
    expect(M.kitMeasure('12°34′', 10, 400)).toBe(testMeasure('00°00′', 10))
    expect(M.kitMeasure('98°76′', 10, 400)).toBe(M.kitMeasure('12°34′', 10, 400))
  })
})

describe('fitLadder: fractional room, as the clipped audit reads it', () => {
  // a measure with fractional advances: 9.96 px a character
  const width = (t: string): number => 9.96 * [...t].length

  it('takes the first rung that fits; 99.6 px never fits 99.5; -1 when none does (the caller drops the text)', () => {
    const rungs = ['abcdefghij', 'abcdefg', 'abc']
    expect(M.fitLadder(rungs, 99.6, width)).toBe(0)
    expect(M.fitLadder(rungs, 99.5, width)).toBe(1)
    expect(M.fitLadder(rungs, 69.72, width)).toBe(1)
    expect(M.fitLadder(rungs, 69.71, width)).toBe(2)
    expect(M.fitLadder(rungs, 29, width)).toBe(-1)
  })

  it.each([99.6, 99.61, 120])('a text the fit accepts in %s px never clips in a region of that width', (room) => {
    const rungs = ['abcdefghij', 'abc']
    const i = M.fitLadder(rungs, room, width)
    const sb = new SceneBuilder(400, 40, width)
    sb.region('caption', { x0: 10, y0: 0, x1: 10 + room, y1: 40 })
    sb.text({ id: 'c', x: 10, y: 20, text: rungs[i]!, size: 10, weight: 400, cls: 't', region: 'caption' })
    expect(auditScene(sb.build()).clipped).toBe(0)
  })

  it('a whole-pixel fit (the prototype’s) would accept a text that clips: the kit’s does not', () => {
    const room = 99.5
    // whole pixels: 99.6 rounds to 100 and "fits" 100
    expect(Math.round(width('abcdefghij')) <= Math.round(room)).toBe(true)
    const sb = new SceneBuilder(400, 40, width)
    sb.region('caption', { x0: 10, y0: 0, x1: 10 + room, y1: 40 })
    sb.text({ id: 'c', x: 10, y: 20, text: 'abcdefghij', size: 10, weight: 400, cls: 't', region: 'caption' })
    expect(auditScene(sb.build()).clipped).toBe(1)
    expect(M.fitLadder(['abcdefghij'], room, width)).toBe(-1)
  })
})

describe('the family measured in, and a word space (the probe drops spaces at a text’s edges)', () => {
  let dom: Dom
  afterEach(() => {
    dom.uninstall()
  })

  it('a text is measured in the family asked for, each family cached apart; wordGap is `0 0` less `00`', async () => {
    dom = installDom()
    vi.resetModules()
    const fresh = (await import(/* @vite-ignore */ '../../../../src/renderer/src/instruments/kit/measure' + '.ts')) as MeasureApi & {
      kitMeasure: (text: string, size: number, weight: 400 | 500 | 600, family?: 'ui' | 'deva') => number
      wordGap: (size: number, weight?: 400 | 500 | 600, family?: 'ui' | 'deva') => number
      DEVA_EM: number
    }
    const ui = fresh.kitMeasure('मंगल', 10, 400)
    const probe = dom.document.body.children.find((c) => c.getAttribute('aria-hidden') === 'true')?.children[0] as FakeElement
    expect(probe.style.fontFamily).toBe('var(--font-ui)')
    // the probe now reads the family it is set in: the Devanagari face 1.25 times as wide as the fake's rule
    const rule = probe.getComputedTextLength.bind(probe)
    probe.getComputedTextLength = () => rule() * (probe.style.fontFamily === 'var(--font-deva)' ? 1.25 : 1)
    expect(fresh.kitMeasure('मंगल', 10, 400, 'deva')).toBe(ui * 1.25)
    expect(probe.style.fontFamily).toBe('var(--font-deva)')
    // the UI family's width is still its own (the cache keys on the family), measured again or not
    expect(fresh.kitMeasure('मंगल', 10, 400)).toBe(ui)
    expect(fresh.kitMeasure('मंगल', 10, 400, 'ui')).toBe(ui)
    // a word space: what `0 0` adds to `00`, a positive advance, in either family
    expect(fresh.wordGap(10)).toBe(fresh.kitMeasure('0 0', 10, 400) - fresh.kitMeasure('00', 10, 400))
    expect(fresh.wordGap(10)).toBeGreaterThan(0)
    expect(fresh.wordGap(10, 400, 'deva')).toBe(fresh.kitMeasure('0 0', 10, 400, 'deva') - fresh.kitMeasure('00', 10, 400, 'deva'))
    // base.css's 1.1em, held in kit/fit.ts, which needs no DOM (a model under the node typecheck imports it), and
    // re-exported here as the one value
    expect(fresh.DEVA_EM).toBe(1.1)
    expect(fresh.DEVA_EM).toBe(DEVA_EM_NODE)
  })
})

describe('a face that arrives late turns the fonts generation (document.fonts)', () => {
  let dom: Dom
  afterEach(() => {
    dom.uninstall()
  })

  it('loadingdone and ready each drop the width cache and lay a mounted instrument out again', async () => {
    dom = installDom()
    // the page's FontFaceSet: its loadingdone listeners, and a ready the test resolves
    const listeners: (() => void)[] = []
    let ready: () => void = () => undefined
    Object.assign(dom.document, {
      fonts: {
        status: 'loading',
        addEventListener: (type: string, l: () => void) => {
          if (type === 'loadingdone') listeners.push(l)
        },
        ready: new Promise<void>((r) => (ready = r)),
      },
    })
    const laid: { fonts: number; w: number }[] = []
    const layout = (box: { w: number; h: number }, fonts: number): Scene => {
      const sb = new SceneBuilder(box.w, box.h, M.kitMeasure)
      const t = sb.text({ id: 'g', x: 10, y: 20, text: 'मंगल', size: 10, weight: 500, cls: 'inst-g' })
      laid.push({ fonts, w: t.w })
      return sb.build()
    }
    const r = renderInto(dom)
    r.render(createElement(MeasuredMount, { id: 'fonts', label: 'Fonts', width: 200, height: 40, layout }))
    expect(listeners).toHaveLength(1)
    expect(laid).toHaveLength(1)
    const g0 = laid[0]!.fonts
    // measured with the face the page had: the probe's width, then cached
    // (the kit's off-screen probe: an aria-hidden svg the kit appends to the body, its one text)
    const probe = dom.document.body.children.find((c) => c.getAttribute('aria-hidden') === 'true')?.children[0] as FakeElement
    expect(probe.localName).toBe('text')
    const fallback = laid[0]!.w
    expect(M.kitMeasure('मंगल', 10, 500)).toBe(fallback)
    // the Devanagari 500 face arrives: the probe now measures it, but the cache still holds the fallback's width
    probe.getComputedTextLength = () => 31.25
    expect(M.kitMeasure('मंगल', 10, 500)).toBe(fallback)
    actNow(() => listeners[0]!())
    expect(M.kitMeasure('मंगल', 10, 500)).toBe(31.25)
    expect(laid.at(-1)).toEqual({ fonts: g0 + 1, w: 31.25 })
    // ready resolving turns it once more
    await acted(async () => {
      ready()
      await Promise.resolve()
    })
    expect(laid.at(-1)!.fonts).toBe(g0 + 2)
    r.unmount()
  })

  /**
   * The race between a mount's first render, which measures, and its subscription, which comes after: a face that
   * finishes loading in between (its `loadingdone` fired, `ready` settled, the set's status `loaded`) must still drop
   * the widths taken with the fallback face. The kit watches from its first measure (IK.md §5).
   */
  it.each<'loadingdone' | 'ready'>(['loadingdone', 'ready'])('a face that finishes between the first measure and the first subscriber (its %s): the widths are measured again', async (event) => {
    dom = installDom()
    const listeners: (() => void)[] = []
    let ready: () => void = () => undefined
    const fonts = {
      status: 'loading',
      addEventListener: (type: string, l: () => void) => {
        if (type === 'loadingdone') listeners.push(l)
      },
      ready: new Promise<void>((r) => (ready = r)),
    }
    Object.assign(dom.document, { fonts })
    vi.resetModules()
    const fresh = (await import(/* @vite-ignore */ '../../../../src/renderer/src/instruments/kit/measure' + '.ts')) as MeasureApi & { useKitFonts: () => number }
    // the first render measures with the fallback face (the kit's probe, its one text)
    const fallback = fresh.kitMeasure('मंगल', 10, 500)
    const probe = dom.document.body.children.find((c) => c.getAttribute('aria-hidden') === 'true')?.children[0] as FakeElement
    // the face arrives before any component has subscribed: the page's set says so, then settles
    probe.getComputedTextLength = () => 31.25
    fonts.status = 'loaded'
    if (event === 'loadingdone') for (const l of [...listeners]) l()
    await acted(async () => {
      ready()
      for (let i = 0; i < 5; i++) await Promise.resolve()
    })
    // the cache was dropped: the face's own width, never the fallback's
    expect(fresh.kitMeasure('मंगल', 10, 500)).toBe(31.25)
    expect(fallback).not.toBe(31.25)
    // and a mount that subscribes now reads the turned generation
    const seen: number[] = []
    const Probe = (): null => {
      seen.push(fresh.useKitFonts())
      return null
    }
    const r = renderInto(dom)
    r.render(createElement(Probe))
    expect(seen.at(-1)).toBeGreaterThan(0)
    r.unmount()
  })

  it('a page whose faces had all loaded: ready settling turns nothing; a later loadingdone still does', async () => {
    dom = installDom()
    const listeners: (() => void)[] = []
    Object.assign(dom.document, {
      fonts: {
        status: 'loaded',
        addEventListener: (type: string, l: () => void) => {
          if (type === 'loadingdone') listeners.push(l)
        },
        // a loaded FontFaceSet's ready has already settled
        ready: Promise.resolve(),
      },
    })
    // the generation watch is set up once per module: a fresh measure.ts, so this page's FontFaceSet is the one watched
    vi.resetModules()
    const fresh = (await import(/* @vite-ignore */ '../../../../src/renderer/src/instruments/kit/measure' + '.ts')) as { useKitFonts: () => number }
    const seen: number[] = []
    const Probe = (): null => {
      seen.push(fresh.useKitFonts())
      return null
    }
    const r = renderInto(dom)
    r.render(createElement(Probe))
    expect(listeners).toHaveLength(1)
    await acted(async () => {
      for (let i = 0; i < 5; i++) await Promise.resolve()
    })
    expect(seen).toEqual([0])
    actNow(() => listeners[0]!())
    expect(seen).toEqual([0, 1])
    r.unmount()
  })
})
