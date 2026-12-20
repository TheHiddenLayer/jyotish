/**
 * The Transit view's gocara table titles under the Numerals setting (views/Transits.tsx `GocharaTable`, `GocharaCell`;
 * detail-QA round 3, r2-29): every figure a title writes is in the display's digits (display §4.4), a citation's verse
 * as written (`Phaladīpikā 26.2`, SCOPE C99): the Gocara and Kakṣyā headers, each row's gocara source and the Rāhu and
 * Ketu rows' Disputed tag under both node rules. The Śani timeline's bar titles are drawn only at a measured width and
 * are checked in the app (test/e2e/steps/transits.mjs, the Devanagari numerals step).
 */
import { resolve } from 'node:path'
import { createElement, type ReactElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeAll, describe, expect, it } from 'vitest'
import type { JyotishApi } from '@shared/api'
import { DEFAULT_CALC_SETTINGS, DEFAULT_DISPLAY_SETTINGS } from '@shared/settings'
import type { ChartInput, ChartResult, DisplaySettings } from '@shared/types'
import { computeChart, initEphemeris, mergeCalcSettings } from '@engine/index'
import { gocharaAlts, gocharaRows, type GocharaAlt, type GocharaViewRow } from '../../src/renderer/src/model/gochara'

type El = ReactElement
type NodeRule = ChartResult['settings']['transits']['gochara']['nodes']
type Numerals = DisplaySettings['format']['numerals']
let GocharaTable: (p: { rows: GocharaViewRow[]; transit: ChartResult; natal: ChartResult; alts: GocharaAlt[] | null; nodes: NodeRule }) => El
let transitInput: (place: ChartInput['place'], jd: number) => ChartInput
let AppProvider: (p: { api: JyotishApi; mock: boolean; initialSettings: unknown; children: El }) => El

/** Chennai as the gazetteer gives it, the place of the probe's charts (24 August 1987, noon and time unknown). */
const CHENNAI = { name: 'Chennai', lat: 13.08784, lon: 80.27847, elevation: 14, tz: 'Asia/Kolkata' }
let known: ChartResult
let unknown: ChartResult

beforeAll(async () => {
  initEphemeris(resolve('resources/ephe'))
  const input = { name: 'x', dateTime: { year: 1987, month: 8, day: 24, hour: 12, minute: 0, second: 0 }, place: CHENNAI, timeMode: 'zone' } satisfies Omit<ChartInput, 'timeKnown'>
  known = computeChart({ ...input, timeKnown: true }, mergeCalcSettings({}))
  unknown = computeChart({ ...input, timeKnown: false }, mergeCalcSettings({}))
  ;({ GocharaTable, transitInput } = (await import(/* @vite-ignore */ '../../src/renderer/src/views/Transits' + '.tsx')) as { GocharaTable: typeof GocharaTable; transitInput: typeof transitInput })
  ;({ AppProvider } = (await import(/* @vite-ignore */ '../../src/renderer/src/state' + '.tsx')) as { AppProvider: typeof AppProvider })
}, 60_000)

/** The table's title attributes, unescaped, for the natal chart at 2026-12-18 12:00 UT under a node rule and numerals. */
function titles(natal: ChartResult, nodes: NodeRule, numerals: Numerals): string[] {
  const display = { ...DEFAULT_DISPLAY_SETTINGS, format: { ...DEFAULT_DISPLAY_SETTINGS.format, numerals } }
  const transit = computeChart(transitInput(natal.input.place, Date.UTC(2026, 11, 18, 12) / 86_400_000 + 2440587.5), natal.settings)
  const html = renderToStaticMarkup(
    createElement(AppProvider, {
      api: {} as JyotishApi,
      mock: true,
      initialSettings: { calc: DEFAULT_CALC_SETTINGS, display },
      children: createElement(GocharaTable, { rows: gocharaRows(natal, transit, display), transit, natal, alts: gocharaAlts(natal, transit), nodes }),
    }),
  )
  return [...html.matchAll(/ title="([^"]*)"/g)].map((m) => m[1]!.replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/&amp;/g, '&'))
}
/** A title's Latin digits outside its citations (`Phaladīpikā 26`, `Phaladīpikā 26.2`). */
const latin = (t: string): boolean => /[0-9]/.test(t.replace(/Phaladīpikā \d+(?:\.\d+)*/g, ''))
const one = (ts: string[], start: string): string => {
  const hit = ts.filter((t) => t.startsWith(start))
  expect(hit.length, start).toBeGreaterThan(0)
  return hit[0]!
}

describe('the gocara table’s titles under the Numerals setting (r2-29)', () => {
  it('under Devanagari numerals no title writes a Latin figure but a citation’s verse: the headers, the gocara sources and the Disputed tag, under both node rules, at a known and an unknown time', () => {
    for (const natal of [known, unknown])
      for (const nodes of ['asSun', 'asSaturn'] as const) {
        const ts = titles(natal, nodes, 'devanagari')
        const what = `${natal.unknownTime ? 'unknown' : 'known'} time, nodes ${nodes}`
        expect(ts.filter(latin), what).toEqual([])
        expect(one(ts, 'The ३°४५′ kakṣyā'), what).toBe('The ३°४५′ kakṣyā the graha transits, its lord, and whether that lord gave this graha a point in the sign (prastāra)')
        expect(one(ts, 'Favourable house from the Moon'), what).toBe(
          `Favourable house from the Moon (Phaladīpikā 26; Rāhu and Ketu ${nodes === 'asSun' ? 'as the Sun, Phaladīpikā 26.2' : 'as Saturn, no verse located'}, disputed), and the vedha that obstructs it`,
        )
        // the Disputed tag on Rāhu and Ketu: the rule's houses in Devanagari, its verse as written
        const tag = ts.filter((t) => t.startsWith('Disputed: '))
        expect(tag.length, what).toBe(2)
        expect(tag[0], what).toContain(nodes === 'asSun' ? '(३, ६, १०, ११; Phaladīpikā 26.2)' : 'Saturn’s favourable houses (३, ६, ११)')
        // each row's verdict names its source: the nodes' houses in Devanagari, the verse as written
        const src = nodes === 'asSun' ? 'nodes as the Sun: houses ३, ६, १०, ११, Phaladīpikā 26.2; disputed' : 'nodes as Saturn: houses ३, ६, ११, no verse located; disputed'
        expect(ts.filter((t) => t.includes(`(${src})`)).length, what).toBe(2)
        expect(ts.filter((t) => t.includes('(Phaladīpikā 26)')).length, what).toBe(7)
      }
  })

  it('under Latin numerals the titles read as written', () => {
    const ts = titles(known, 'asSun', 'latin')
    expect(one(ts, 'The 3°45′ kakṣyā')).toBe('The 3°45′ kakṣyā the graha transits, its lord, and whether that lord gave this graha a point in the sign (prastāra)')
    expect(ts.filter((t) => t.includes('(nodes as the Sun: houses 3, 6, 10, 11, Phaladīpikā 26.2; disputed)')).length).toBe(2)
    expect(one(ts, 'Disputed: ')).toContain('(3, 6, 10, 11; Phaladīpikā 26.2)')
  })
})
