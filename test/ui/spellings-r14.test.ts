/**
 * SCOPE ruling 14 (spellings settled): *saṃkrānti* (the anusvāra always ṃ, संक्रान्ति), *Gocara* (गोचर) and *Brāhma
 * muhūrta* (ब्राह्म मुहूर्त) on every string the Pañcāṅga and Transit surfaces show (U5 converge-2). Three guards:
 * the strings the views build from the catalogue and the word tables (the Transit view's Disputed tooltip is
 * catalogue-derived, model/gochara `nodeRuleTitle`); the pañcāṅga parts as rendered in every label mode; and every string
 * literal and JSX text of U5's files, comments and identifiers aside (`gochara` stays a code name: the shared
 * `gochara()`, the settings key `transits.gochara.nodes`).
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { DEFAULT_CALC_SETTINGS, DEFAULT_DISPLAY_SETTINGS } from '@shared/settings'
import type { DayPanchanga, DisplaySettings } from '@shared/types'
import { nodeRuleTitle, settingPointer } from '../../src/renderer/src/model/gochara'
import type { LabelMode } from '../../src/renderer/src/model/names'
import { SANKRANTI_WORD, qual } from '../../src/renderer/src/model/panchangaDay'
import { mockDayPanchanga } from '../../src/renderer/src/mock/engineLite'

const ROOT = join(__dirname, '../..')

/** A shown string that breaks ruling 14: an ASCII or ṅ saṃkrānti, an h-spelled gocara, a short-a Brāhma. */
const BAD: readonly [RegExp, string][] = [
  [/\bgochara\b/i, 'Gocara (गोचर)'],
  [/\bsa[nṅ]kr[aā]nti\b/i, 'saṃkrānti'],
  [/\bBrahma\s+muh/i, 'Brāhma muhūrta'],
]
const faults = (s: string): string[] => BAD.filter(([re]) => re.test(s)).map(([, want]) => `${JSON.stringify(s.slice(0, 80))} (want ${want})`)

describe('SCOPE ruling 14 on the shown strings (U5 converge-2)', () => {
  it('the catalogue-derived Disputed tooltip and its settings pointer say Gocara', () => {
    for (const n of ['asSun', 'asSaturn'] as const) {
      expect(faults(nodeRuleTitle(n)), n).toEqual([])
      expect(nodeRuleTitle(n), n).toMatch(/in gocara\.$/)
    }
    // U5 f1 item 4: one path grammar in the app (`Settings › <group> › <label>`, as Yogas, Library and PrepBrief), not a
    // comma join that reads as a list where a group title holds commas.
    expect(settingPointer('transits.gochara.nodes')).toBe('Transit (gocara) › Rāhu and Ketu in gocara')
  })

  it('the saṃkrānti word in every label mode', () => {
    expect((['en', 'iast', 'hi'] as const).map((m) => qual(SANKRANTI_WORD, m).text)).toEqual(['saṃkrānti', 'saṃkrānti', 'संक्रान्ति'])
  })

  it('the pañcāṅga parts as rendered, in every label mode', async () => {
    type Ctx = { p: DayPanchanga; now: number | null; zone: { kind: 'iana'; zone: string }; zoneName: string; mode: LabelMode; d: DisplaySettings; masaShow: 'both' | 'amanta' | 'purnimanta' }
    type Parts = Record<'DayCalendar' | 'DayKalas' | 'DayLimbs' | 'DayFlagLine', (p: { c: Ctx }) => ReturnType<typeof createElement>>
    const m = (await import(/* @vite-ignore */ '../../src/renderer/src/components/DayParts' + '.tsx')) as Parts
    const place = { name: 'Chennai', lat: 13.0827, lon: 80.2707, elevation: 6, tz: 'Asia/Kolkata' } as never
    // A saṃkrānti day (the Sun enters Makara on 2027-01-14) and an ordinary one.
    for (const date of ['2027-01-14', '2026-12-07']) {
      const p = mockDayPanchanga(date, place, 330, DEFAULT_CALC_SETTINGS)
      for (const mode of ['en', 'iast', 'hi'] as const) {
        const d = mode === 'hi' ? { ...DEFAULT_DISPLAY_SETTINGS, labels: { ...DEFAULT_DISPLAY_SETTINGS.labels, script: 'hi' as const } } : DEFAULT_DISPLAY_SETTINGS
        const c: Ctx = { p, now: null, zone: { kind: 'iana', zone: 'Asia/Kolkata' }, zoneName: 'IST', mode, d, masaShow: 'both' }
        for (const k of ['DayCalendar', 'DayKalas', 'DayLimbs', 'DayFlagLine'] as const) {
          const html = renderToStaticMarkup(createElement(m[k], { c }))
          // the text and every title
          const shown = [html.replace(/<[^>]+>/g, ' '), ...[...html.matchAll(/title="([^"]*)"/g)].map((x) => x[1]!)]
          expect(shown.flatMap(faults), `${date} ${mode} ${k}`).toEqual([])
        }
      }
    }
  })

  it('every string literal and JSX text of the Pañcāṅga and Transit surfaces', () => {
    const files = [
      'src/renderer/src/views/Panchanga.tsx',
      'src/renderer/src/views/Transits.tsx',
      'src/renderer/src/components/DayParts.tsx',
      'src/renderer/src/components/Choghadiya.tsx',
      'src/renderer/src/components/NakshatraWheel.tsx',
      'src/renderer/src/components/TodayPanel.tsx',
      'src/renderer/src/model/gochara.ts',
      'src/renderer/src/model/saturnCycle.ts',
      'src/renderer/src/model/panchangaDay.ts',
      'src/renderer/src/model/wheel.ts',
    ]
    const bad: string[] = []
    let n = 0
    for (const f of files) {
      // Comments aside (a `//` inside a string is not one: none of these files writes a URL).
      const src = readFileSync(join(ROOT, f), 'utf8')
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .replace(/(^|[^:'"`])\/\/.*$/gm, '$1')
      const lits = [...src.matchAll(/'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"|`((?:[^`\\]|\\.)*)`|>([^<>{}]*[A-Za-zā-ṿ][^<>{}]*)</g)].map((x) => x[1] ?? x[2] ?? x[3] ?? x[4] ?? '')
      for (const lit of lits) {
        // a code name, never shown: a module path, a dotted settings key, a property key (`TransitSettings['gochara']`)
        if (/^[.@/]|^[\w-]+(\.[\w-]+)+$|^gochara$/.test(lit.trim())) continue
        n++
        // and inside a string: a CSS class (`tr-gochara`) or a settings key (`transits.gochara.nodes`)
        const s = lit.replace(/[\w-]+-gochara\b|\bgochara-[\w-]+|[\w.]*\.gochara\.[\w.]+/g, '')
        for (const x of faults(s)) bad.push(`${f}: ${x}`)
      }
    }
    expect(n).toBeGreaterThan(500)
    expect(bad).toEqual([])
  })
})
