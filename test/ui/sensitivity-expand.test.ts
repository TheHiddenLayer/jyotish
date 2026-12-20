/**
 * The Sensitivity strip's Expand (components/Sensitivity `SensitivityStrip`; SCOPE C134, U3 §1 The opening tab): while
 * the host says why it cannot act (`expandWait`: the intake's Sensitivity section is stale), the button is
 * `aria-disabled` and titled with why, its name unchanged; otherwise it is enabled and titled with what it does. The
 * host's press saying why, and the sheet staying open with no tab opened, are the e2e's (new-chart, the Expand step).
 */
import { resolve } from 'node:path'
import { createElement, type ReactElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeAll, describe, expect, it } from 'vitest'
import type { ChartInput, SensitivityResult } from '@shared/types'
import { computeChart, initEphemeris, mergeCalcSettings } from '@engine/index'

initEphemeris(resolve('resources/ephe'))

/** The e2e's Expand birth (new-chart): Chennai, 15 Mar 1980 06:45 IST, ±15 min. */
const INPUT: ChartInput = {
  name: 'E2E Expand',
  dateTime: { year: 1980, month: 3, day: 15, hour: 6, minute: 45, second: 0 },
  place: { name: 'Chennai', lat: 13.0878, lon: 80.2785, elevation: 14, tz: 'Asia/Kolkata', countryCode: 'IN' },
  timeMode: 'zone',
  offsetChoice: null,
  timeKnown: true,
  timeAccuracyMin: 15,
}
const WAIT = 'Expand waits for the sensitivity of the birth data as entered'

type StripProps = { s: SensitivityResult; names: object; onExpand?: () => void; expandWait?: string | null }
let strip: (p: StripProps) => ReactElement | null
let S: SensitivityResult

beforeAll(async () => {
  ;({ SensitivityStrip: strip } = (await import(/* @vite-ignore */ '../../src/renderer/src/components/Sensitivity' + '.tsx')) as { SensitivityStrip: typeof strip })
  S = computeChart(INPUT, mergeCalcSettings({})).sensitivity!
}, 60_000)

/** The Expand button's attributes as rendered (null where it is not drawn). */
function expandOf(p: Omit<StripProps, 's' | 'names'>): Record<string, string> | null {
  const names = { sign: (v: number) => `S${v}`, pada: (i: number) => `P${i}`, clock: {}, offset: (m: number) => `${m}`, birthOffsetMinutes: 330 }
  const html = renderToStaticMarkup(createElement(strip, { s: S, names, ...p }))
  const tag = /<button\b([^>]*)>Expand<\/button>/.exec(html)?.[1]
  return tag === undefined ? null : Object.fromEntries([...tag.matchAll(/\s([\w-]+)="([^"]*)"/g)].map((m) => [m[1]!, m[2]!]))
}

describe('the Sensitivity strip’s Expand (SCOPE C134)', () => {
  it('the reference birth has a window to draw', () => {
    expect(S.uncertaintySec).toBe(900)
  })

  it('enabled, it is titled with what it does', () => {
    const b = expandOf({ onExpand: () => undefined })
    expect(b).toEqual({ type: 'button', class: 'btn small', 'aria-label': 'Expand to the Sandhi Ladder', title: 'Open the Sandhi Ladder on the Overview' })
  })

  it('while the host says why it cannot act, it is aria-disabled and titled with why, its name unchanged', () => {
    const b = expandOf({ onExpand: () => undefined, expandWait: WAIT })
    expect(b).toEqual({ type: 'button', class: 'btn small', 'aria-label': 'Expand to the Sandhi Ladder', 'aria-disabled': 'true', title: WAIT })
  })

  it('with no onExpand there is no button', () => {
    expect(expandOf({})).toBeNull()
  })
})
