/**
 * Aṣṭakavarga grid (plan-redesign §3.6, display §8.4; U6 acceptance 4): the ramp step of each value, the totals
 * checked against the engine's expected totals, the prastāra in kakṣyā order with column sums, the column orders, the
 * cell text contrast of every ramp step the grid uses (≥ 4.5:1 in both themes, plan-final U6 tests), and the SAV
 * bands drawn in the grid exactly as the chart form draws them (one encoding in one view, U6.md §3), and the SAV row's
 * slot a reduced table keeps (the grid card one height in every Śodhana state).
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import type { JyotishApi } from '@shared/api'
import { DEFAULT_CALC_SETTINGS, DEFAULT_DISPLAY_SETTINGS } from '@shared/settings'
import { fixtureChart } from '../../src/renderer/src/mock/fixture'
import { AV_CELL_HEIGHT, AV_CONTRIBUTORS, AV_GRID_ROWS, AV_WHOLE_SR, avFormEdge, avIntegrityMessages, avInvariantViolations, avMarks, avWholeTitle, bavStep, columnSigns, prastaraRows, prastaraSums, savBand, totalCheck } from '../../src/renderer/src/model/ashtakavarga'
import { sizeClass } from '../../src/renderer/src/model/chartScene'
import { SEVEN_PLANET_IDS } from '../../src/shared/types'
import { resolve } from 'node:path'
import type { ChartInput } from '@shared/types'
import { computeChart, initEphemeris, mergeCalcSettings } from '@engine/index'
import { VARIES_SR, VARIES_TITLE } from '../../src/renderer/src/components/planetFacts'

const chart = fixtureChart()
const av = chart.ashtakavarga

describe('ramp steps', () => {
  it('maps a BAV value 0..8 linearly in eighths onto steps 1..5 (0 has no fill)', () => {
    expect([0, 1, 2, 3, 4, 5, 6, 7, 8].map(bavStep)).toEqual([0, 1, 2, 2, 3, 4, 4, 5, 5])
    expect(bavStep(-1)).toBe(0)
    expect(bavStep(Number.NaN)).toBe(0)
    expect(bavStep(9)).toBe(5)
  })

  it('bands a SAV value by BPHS 72.3–5 (display §8.4c boundary vectors)', () => {
    expect([0, 24, 25, 30, 31, 56].map(savBand)).toEqual(['C', 'C', 'B', 'B', 'A', 'A'])
  })
})

describe('totals', () => {
  it('checks a row against the expected total, with the integrity message on a mismatch', () => {
    expect(totalCheck([4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4], 48)).toEqual({ total: 48, expected: 48, ok: true, message: null })
    expect(totalCheck([4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 3], 48)).toEqual({ total: 47, expected: 48, ok: false, message: 'Expected 48: data integrity error' })
  })

  it('finds every row of the fixture chart equal to its expected total (48 49 39 54 56 52 39 / 337)', () => {
    expect(SEVEN_PLANET_IDS.map((p) => totalCheck(av.bav[p], av.expectedTotals.bav[p]).ok)).toEqual([true, true, true, true, true, true, true])
    expect(SEVEN_PLANET_IDS.map((p) => av.expectedTotals.bav[p])).toEqual([48, 49, 39, 54, 56, 52, 39])
    expect(totalCheck(av.sav, av.expectedTotals.sav)).toMatchObject({ total: 337, ok: true })
    expect(avInvariantViolations(av)).toEqual([])
  })
})

describe('integrity banner copy', () => {
  it('is empty for a consistent table', () => {
    expect(avIntegrityMessages(av, 'en')).toEqual([])
  })

  it('names the graha and the sign in the label mode, the figures in the numerals in force', () => {
    // Mars's BAV in Aries one higher than its prastāra column: the row total, that column and the SAV column disagree.
    const bad = { ...av, bav: { ...av.bav, Ma: av.bav.Ma.map((v, i) => (i === 0 ? v + 1 : v)) } }
    const want = av.expectedTotals.bav.Ma
    const ma0 = av.bav.Ma[0] ?? Number.NaN
    const sav0 = av.sav[0] ?? Number.NaN
    expect(avIntegrityMessages(bad, 'en')).toEqual([
      `The bhinnāṣṭakavarga of Mars totals ${want + 1}; its table expects ${want}.`,
      `Prastāra of Mars: Aries sums to ${ma0}, but its bhinnāṣṭakavarga shows ${ma0 + 1}.`,
      `Sarvāṣṭakavarga in Aries: ${sav0}, but the seven rows sum to ${sav0 + 1} there.`,
    ])
    const iast = avIntegrityMessages(bad, 'iast')
    expect(iast[0]).toBe(`The bhinnāṣṭakavarga of Maṅgala totals ${want + 1}; its table expects ${want}.`)
    expect(iast[1]).toMatch(/^Prastāra of Maṅgala: Meṣa sums to /)
    const deva = avIntegrityMessages(bad, 'en', (x) => String(x).replace(/\d/g, (d) => '०१२३४५६७८९'[Number(d)] ?? d))
    expect(deva[0]).not.toMatch(/\d/)
    // No developer notation: no "BAV Ma", no column numbers, no "(expected …)".
    for (const m of avIntegrityMessages(bad, 'en')) expect(m).not.toMatch(/\bBAV\b|\bSAV\b|column \d|\(expected/)
  })
})

describe('prastāra', () => {
  it('orders the contributors in kakṣyā order, the Lagna last', () => {
    expect(prastaraRows(av, 'Su', columnSigns(false, 0)).map((r) => r.contributor)).toEqual(['Sa', 'Ju', 'Ma', 'Su', 'Ve', 'Me', 'Mo', 'As'])
  })

  it('reads each mark from the engine in the grid column order', () => {
    const lagna = chart.lagna.sign
    const byHouse = columnSigns(true, lagna)
    for (const p of SEVEN_PLANET_IDS) {
      for (const r of prastaraRows(av, p, byHouse)) {
        expect(r.marks).toEqual(byHouse.map((s) => av.prastara[p][r.contributor][s]))
      }
    }
  })

  it('sums each column to the BAV value, and flags a column that does not', () => {
    for (const p of SEVEN_PLANET_IDS) expect(prastaraSums(av, p, columnSigns(false, 0)).every((c) => c.ok && c.sum === av.bav[p][c.sign])).toBe(true)
    const broken = structuredClone(av)
    broken.prastara.Ma.Sa[4] = broken.prastara.Ma.Sa[4] === 1 ? 0 : 1
    const sums = prastaraSums(broken, 'Ma', columnSigns(false, 0))
    expect(sums.filter((c) => !c.ok).map((c) => c.sign)).toEqual([4])
  })
})

describe('column order', () => {
  it('is Aries..Pisces by sign, and Lagna first by house', () => {
    expect(columnSigns(false, 5)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11])
    expect(columnSigns(true, 10)).toEqual([10, 11, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9])
  })
})

describe('cell contrast (D27 cell text --ink-on-N on --ink-N, steps 1–5)', () => {
  const tokens = readFileSync(join(__dirname, '../../src/renderer/src/styles/tokens.css'), 'utf8')
  const root = tokens.slice(tokens.indexOf(':root {'), tokens.indexOf('}', tokens.indexOf(':root {')))
  const pair = (name: string): [string, string] => {
    const m = new RegExp(`${name}:\\s*light-dark\\((#[0-9A-Fa-f]{6}),\\s*(#[0-9A-Fa-f]{6})\\)`).exec(root)
    if (!m?.[1] || !m[2]) throw new Error(`${name} not found as light-dark(#hex, #hex)`)
    return [m[1], m[2]]
  }
  const lum = (hex: string): number => {
    const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
    return 0.2126 * (c[0] ?? 0) + 0.7152 * (c[1] ?? 0) + 0.0722 * (c[2] ?? 0)
  }
  const contrast = (a: string, b: string): number => {
    const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p) as [number, number]
    return (x + 0.05) / (y + 0.05)
  }

  it.each([1, 2, 3, 4, 5])('step %i keeps ≥ 4.5:1 in the light and the dark theme', (n) => {
    const [bgL, bgD] = pair(`--ink-${n}`)
    const [fgL, fgD] = pair(`--ink-on-${n}`)
    expect(contrast(fgL, bgL)).toBeGreaterThanOrEqual(4.5)
    expect(contrast(fgD, bgD)).toBeGreaterThanOrEqual(4.5)
  })

  it('uses only the steps whose text token keeps that contrast', () => {
    const steps = new Set(Array.from({ length: 9 }, (_, v) => bavStep(v)))
    expect([...steps].sort()).toEqual([0, 1, 2, 3, 4, 5])
  })
})

describe('SAV bands: the grid draws them as the chart form does (one encoding, U6.md §3)', () => {
  const read = (f: string): string => readFileSync(join(__dirname, '../../src/renderer/src/styles', f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
  const rules = (css: string): Map<string, string> => new Map([...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => [(m[1] ?? '').trim(), m[2] ?? '']))
  const chart = rules(read('chart.css'))
  const grid = rules(read('views/ashtakavarga.css'))
  const decl = (r: Map<string, string>, sel: string, prop: string): string | undefined => new RegExp(`(?:^|;|\\s)${prop}:\\s*([^;]+)`).exec(r.get(sel) ?? '')?.[1]?.trim()

  it('fills band A with the chart’s A fill, band B with its B fill, and leaves band C unfilled', () => {
    expect(decl(chart, '.fill-band-A', 'fill')).toBe('var(--ink-2)')
    expect(decl(grid, '.view-ashtakavarga .avg td.bA', 'background-color')).toBe(decl(chart, '.fill-band-A', 'fill'))
    expect(decl(grid, '.view-ashtakavarga .avg td.bB', 'background-color')).toBe(decl(chart, '.fill-band-B', 'fill'))
    expect(decl(chart, '.fill-band-C', 'fill')).toBe('none')
    expect(decl(grid, '.view-ashtakavarga .avg td.bC', 'background-color')).toBeUndefined()
  })

  it('hatches band B with the chart’s hatch colour and dots band C with its dot colour', () => {
    const hatch = decl(chart, '.pat-line', 'stroke')
    const dot = decl(chart, '.pat-dot', 'fill')
    expect(hatch).toBe('var(--hatch)')
    expect(decl(grid, '.view-ashtakavarga .avg td.bB', 'background-image')).toContain(hatch)
    expect(decl(grid, '.view-ashtakavarga .avg td.bC', 'background-image')).toContain(dot)
  })

  it('sets each band’s figure on its fill’s own text token, on a knockout of the fill under a pattern', () => {
    expect(decl(grid, '.view-ashtakavarga .avg td.bA', 'color')).toBe('var(--ink-on-2)')
    expect(decl(grid, '.view-ashtakavarga .avg td.bB', 'color')).toBe('var(--ink-on-1)')
    expect(decl(grid, '.view-ashtakavarga .avg td.bB .kv', 'background-color')).toBe('var(--ink-1)')
    expect(decl(grid, '.view-ashtakavarga .avg td.bC .kv', 'background-color')).toBe('var(--bg-surface)')
  })

  // U6 fix round 3: B's 18 × 12 knockout left the hatch within 0.7 px of a two-figure value's sides (C's band did not).
  it('knocks the B and C patterns out in a band across the cell, so neither meets the figure', () => {
    for (const b of ['bB', 'bC']) {
      const sel = `.view-ashtakavarga .avg td.${b} .kv`
      expect(decl(grid, sel, 'width')).toBe('auto')
      expect(decl(grid, sel, 'margin-left')).toBe('0')
      expect(decl(grid, sel, 'left')).toMatch(/^[01](px)?$/)
      expect(decl(grid, sel, 'right')).toBe(decl(grid, sel, 'left'))
    }
  })

  // U6 fix round 3: the band legend replaces the foot line; at 16 px it moved the cards below 2 px when the bands toggled.
  it('sets the band legend on the foot line’s own line height, so toggling the bands moves nothing below', () => {
    expect(decl(grid, '.view-ashtakavarga .av-legend', 'line-height')).toBe('var(--lh-xs)')
    expect(decl(grid, '.view-ashtakavarga .h-note', 'line-height')).toBe('var(--lh-xs)')
    expect(decl(grid, '.view-ashtakavarga .av-legend', 'margin')).toBe(decl(grid, '.view-ashtakavarga .av-foot', 'margin'))
  })

  it('never uses the BAV ramp’s darker steps for a band (ink 1 is band B in both forms)', () => {
    for (const b of ['bA', 'bB', 'bC']) expect(grid.get(`.view-ashtakavarga .avg td.${b}`) ?? '').not.toMatch(/--ink-[3-8]\b/)
  })
})

// U6 QA (f3): at 1280 the Prastāra stood on a 20 px empty band. The grid's eight rows stepped down 32 px below 1440
// while the chart form's fixed edges (353, 340) stepped 13, so the columns no longer added up. The chart's edge is
// now derived from the grid's cell heights; this ties the derivation to the stylesheet that sets them.
describe('the two columns end level: the chart form steps with the grid (U6.md §3)', () => {
  const css = readFileSync(join(__dirname, '../../src/renderer/src/styles/views/ashtakavarga.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
  const at = css.indexOf('@media (max-width: 1439px)')
  const [full, compact] = [css.slice(0, at), css.slice(at)]
  /** The value of `prop` in the first rule of `block` whose selector list is exactly `sels`. */
  const decl = (block: string, sels: string[], prop: string): string | undefined => {
    for (const m of block.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      const list = (m[1] ?? '').split(',').map((x) => x.trim())
      if (list.length === sels.length && sels.every((x) => list.includes(x))) return new RegExp(`(?:^|;|\\s)${prop}:\\s*([^;]+)`).exec(m[2] ?? '')?.[1]?.trim()
    }
    return undefined
  }
  const px = (v: string | undefined): number => (v !== undefined && /^-?\d+(\.\d+)?px$/.test(v) ? parseFloat(v) : Number.NaN)
  const G = '.view-ashtakavarga'

  it('reads the grid cell heights of both tiers from the stylesheet', () => {
    expect(px(decl(full, [`${G} .avg td`], 'height'))).toBe(AV_CELL_HEIGHT.full)
    expect(px(decl(full, [`${G} .avg tbody th`, `${G} .pr tbody th`], 'height'))).toBe(AV_CELL_HEIGHT.full)
    expect(px(decl(compact, [`${G} .avg td`, `${G} .avg tbody th`], 'height'))).toBe(AV_CELL_HEIGHT.compact)
  })

  it('steps the chart form down by what the eight grid rows step, and keeps it in size class M in both tiers', () => {
    expect(AV_GRID_ROWS).toBe(8)
    expect(avFormEdge('full') - avFormEdge('compact')).toBe(AV_GRID_ROWS * (AV_CELL_HEIGHT.full - AV_CELL_HEIGHT.compact))
    expect([avFormEdge('full'), avFormEdge('compact')]).toEqual([352, 336])
    for (const tier of ['full', 'compact'] as const) expect(sizeClass(avFormEdge(tier)).k).toBe('M')
  })

  it('centres 5 × 4 whole dots of the band C pattern in the cell of either tier', () => {
    const w = { full: px(decl(full, [`${G} .avg td`], 'width')), compact: px(decl(compact, [`${G} .avg thead th`, `${G} .pr thead th`, `${G} .avg td`, `${G} .pr td`], 'width')) }
    const at0 = { x: px(decl(full, [`${G} .avg`, `${G} .pr`], '--av-dots-x')), y: px(decl(full, [`${G} .avg`, `${G} .pr`], '--av-dots-y')) }
    const at1 = { x: px(decl(compact, [`${G} .avg`], '--av-dots-x')), y: px(decl(compact, [`${G} .avg`], '--av-dots-y')) }
    expect(decl(full, [`${G} .avg td.bC`], 'background-size')).toBe('6px 6px')
    expect(decl(full, [`${G} .avg td.bC`], 'background-position')).toBe('var(--av-dots-x) var(--av-dots-y)')
    expect(at0).toEqual({ x: (w.full - 5 * 6) / 2, y: (AV_CELL_HEIGHT.full - 4 * 6) / 2 })
    expect(at1).toEqual({ x: (w.compact - 5 * 6) / 2, y: (AV_CELL_HEIGHT.compact - 4 * 6) / 2 })
  })
})

// U6 QA (cohesion round 3): a reduced table (Śodhana Trikoṇa or Ekādhipatya) had no SAV row, so the grid card stood
// 28–30 px shorter and the Prastāra under it took the difference as an empty band (foot 40 px against the Piṇḍa's
// 12). The grid now keeps the SAV row's slot in every state, holding the note that says why the row is absent.
describe('a reduced table keeps the SAV row’s slot (U6.md §3)', () => {
  type El = ReturnType<typeof createElement>
  const AV_GRID = '../../src/renderer/src/components/AvGrid' + '.tsx'
  const STATE = '../../src/renderer/src/state' + '.tsx'
  const cols = columnSigns(false, 0)
  const bavRows = SEVEN_PLANET_IDS.map((p) => ({ id: p, head: p, headTitle: p, values: av.trikona[p], step: bavStep, check: null }))
  const render = async (rows: readonly object[], savSlot?: string): Promise<string> => {
    const { AvGrid } = (await import(/* @vite-ignore */ AV_GRID)) as { AvGrid: (p: Record<string, unknown>) => El }
    const { AppProvider } = (await import(/* @vite-ignore */ STATE)) as { AppProvider: (p: { api: JyotishApi; mock: boolean; initialSettings: unknown; children: El }) => El }
    const grid = createElement(AvGrid, { rows, cols, lagnaSign0: 0, byHouse: false, display: DEFAULT_DISPLAY_SETTINGS, mode: 'en', numerals: 'latin', label: 'BAV', savSlot })
    return renderToStaticMarkup(createElement(AppProvider, { api: {} as JyotishApi, mock: true, initialSettings: { calc: DEFAULT_CALC_SETTINGS, display: DEFAULT_DISPLAY_SETTINGS }, children: grid }))
  }
  const bodyRows = (html: string): string[] => [...(/<tbody>([\s\S]*)<\/tbody>/.exec(html)?.[1] ?? '').matchAll(/<tr( class="([^"]*)")?>/g)].map((m) => m[2] ?? '')

  it('draws the seven reduced rows, then the slot under the SAV rule, one cell across the row holding the note', async () => {
    const html = await render(bavRows, 'Reduced values, so no SAV row and no fixed totals.')
    expect(bodyRows(html)).toHaveLength(AV_GRID_ROWS)
    expect(bodyRows(html).at(-1)).toBe('sav slot')
    expect(html).toMatch(new RegExp(`<tr class="sav slot"><td class="avg-slot" colSpan="${cols.length + 2}">Reduced values, so no SAV row and no fixed totals\\.</td></tr></tbody>`, 'i'))
  })

  it('draws no slot where the table has its SAV row, nor where no note is given', async () => {
    const sav = { id: 'SAV', head: 'SAV', headTitle: 'SAV', values: av.sav, check: totalCheck(av.sav, av.expectedTotals.sav), sav: true }
    const raw = bodyRows(await render([...bavRows, sav], 'unused'))
    expect(raw).toHaveLength(AV_GRID_ROWS)
    expect(raw.at(-1)).toBe('sav')
    expect(bodyRows(await render(bavRows))).toHaveLength(SEVEN_PLANET_IDS.length)
  })

  it('gives the slot the SAV row’s height in both tiers, its offset and its rule (no height of its own)', () => {
    const css = readFileSync(join(__dirname, '../../src/renderer/src/styles/views/ashtakavarga.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
    const block = (sel: string): string => [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter((m) => (m[1] ?? '').split(',').some((x) => x.trim() === sel)).map((m) => m[2] ?? '').join(';')
    const slot = block('.view-ashtakavarga .avg td.avg-slot')
    expect(slot).not.toMatch(/(^|[;\s])(min-|max-)?height:/)
    expect(slot).not.toMatch(/(^|[;\s])(position|top):/)
    // The SAV row's offset and rule are drawn for every `tr.sav` cell, the slot's included (it is `tr.sav.slot`).
    expect(block('.view-ashtakavarga .avg tr.sav > *')).toMatch(/top:\s*6px/)
    expect(block('.view-ashtakavarga .avg tr.sav > *::before')).toMatch(/height:\s*2px/)
    // Its cell is a `.avg td`, so its height is the grid cell's of either tier (28 / 26 px, read above).
    expect(block('.view-ashtakavarga .avg td')).toMatch(new RegExp(`height:\\s*${AV_CELL_HEIGHT.full}px`))
  })
})

describe('W14: on an unknown birth time each value is marked by its own engine key, never by the card (avMarks)', () => {
  it('per value: a cell, a SAV cell, a reduced total, a prastāra row and a piṇḍa each by its own key', () => {
    const m = avMarks({ indeterminate: ['ashtakavarga', 'ashtakavarga.bav.Su.3', 'ashtakavarga.sav.3', 'ashtakavarga.trikona.Mo.7', 'ashtakavarga.trikona.Mo.total', 'ashtakavarga.prastara.As', 'ashtakavarga.prastara.Sa', 'ashtakavarga.pinda.Ju.shodhya'] })
    expect([m.whole, m.any]).toEqual([false, true])
    expect([m.cell('bav', 'Su', 3), m.cell('bav', 'Su', 4), m.cell('trikona', 'Su', 3), m.cell('trikona', 'Mo', 7), m.cell('ekadhipatya', 'Mo', 7)]).toEqual([true, false, false, true, false])
    expect([m.sav(3), m.sav(4), m.total('trikona', 'Mo'), m.total('ekadhipatya', 'Mo')]).toEqual([true, false, true, false])
    // a contributor's row reads its own sign alone (strength §A3), so one key per contributor (INSTRUMENTS-PORT AV6)
    // marks its row in whichever prastāra is shown
    expect(AV_CONTRIBUTORS.filter((c) => m.prastara(c))).toEqual(['Sa', 'As'])
    expect([m.pinda('Ju', 'shodhya'), m.pinda('Ju', 'rasi')]).toEqual([true, false])
  })

  it('one key shape for a prastāra row: a key per prastāra and contributor (the shape before AV6) marks no row', () => {
    const m = avMarks({ indeterminate: ['ashtakavarga', 'ashtakavarga.prastara.Su.As', 'ashtakavarga.prastara.Su.Sa'] })
    expect([m.whole, m.any, AV_CONTRIBUTORS.some((c) => m.prastara(c))]).toEqual([false, true, false])
  })

  it('the record key alone: judged whole, no value marked; nothing listed: nothing', () => {
    const w = avMarks({ indeterminate: ['ashtakavarga', 'lagna'] })
    expect([w.whole, w.any, w.cell('bav', 'Su', 0), w.sav(0), w.prastara('As'), w.pinda('Su', 'rasi')]).toEqual([true, false, false, false, false, false])
    for (const indeterminate of [undefined, [], ['lagna']]) expect([avMarks({ indeterminate }).whole, avMarks({ indeterminate }).any]).toEqual([false, false])
  })

  it('the e2e unknown-time chart (Chennai 1980-03-15): judged whole on the record key alone; per value, exactly what the day moves', () => {
    initEphemeris(resolve('resources/ephe'))
    const CHENNAI = { name: 'Chennai', lat: 13.08784, lon: 80.27847, elevation: 14, tz: 'Asia/Kolkata' }
    const unk = computeChart({ name: 'x', dateTime: { year: 1980, month: 3, day: 15, hour: 12, minute: 0, second: 0 }, timeKnown: false, place: CHENNAI, timeMode: 'zone' } satisfies ChartInput, mergeCalcSettings({}))
    expect(unk.indeterminate).toContain('ashtakavarga')
    const m = avMarks(unk)
    // Two states, each held exactly: the per-value keys are requested of ENGINE (unknown-time UT-7.2), and until they
    // land the engine lists the record's key alone, which the view judges whole.
    if (!m.any) {
      expect(m.whole).toBe(true)
      return
    }
    // Per value. The prastāra rows of the Lagna (it crosses every sign) and of Saturn (retrograde 0.079°/day: 150.00004°
    // at 05:07 IST, 149.99998° at 05:08, so Virgo until 05:07:39 and Leo after), no other: every other graha keeps its
    // sign all day (the Moon Aquarius). Sampling the chart every 5 min over the day (Wave 2A residue QA) moves every BAV
    // cell and every piṇḍa.
    expect(m.whole).toBe(false)
    expect(AV_CONTRIBUTORS.filter((c) => m.prastara(c))).toEqual(['Sa', 'As'])
    expect(SEVEN_PLANET_IDS.flatMap((p) => Array.from({ length: 12 }, (_, s) => s).filter((s) => !m.cell('bav', p, s)).map((s) => `${p}.${s}`))).toEqual([])
    expect(SEVEN_PLANET_IDS.flatMap((p) => (['rasi', 'graha', 'shodhya'] as const).filter((part) => !m.pinda(p, part)).map((part) => `${p}.${part}`))).toEqual([])
  })

  type El = ReturnType<typeof createElement>
  const AV_GRID = '../../src/renderer/src/components/AvGrid' + '.tsx'
  const STATE = '../../src/renderer/src/state' + '.tsx'
  const cols = columnSigns(false, 0)
  const render = async (rows: readonly object[], extra: Record<string, unknown> = {}): Promise<string> => {
    const { AvGrid } = (await import(/* @vite-ignore */ AV_GRID)) as { AvGrid: (p: Record<string, unknown>) => El }
    const { AppProvider } = (await import(/* @vite-ignore */ STATE)) as { AppProvider: (p: { api: JyotishApi; mock: boolean; initialSettings: unknown; children: El }) => El }
    const grid = createElement(AvGrid, { rows, cols, lagnaSign0: 0, byHouse: false, display: DEFAULT_DISPLAY_SETTINGS, mode: 'en', numerals: 'latin', label: 'BAV', ...extra })
    return renderToStaticMarkup(createElement(AppProvider, { api: {} as JyotishApi, mock: true, initialSettings: { calc: DEFAULT_CALC_SETTINGS, display: DEFAULT_DISPLAY_SETTINGS }, children: grid }))
  }
  const tbody = (html: string): string => /<tbody>([\s\S]*)<\/tbody>/.exec(html)?.[1] ?? ''
  const raw = SEVEN_PLANET_IDS.map((p) => ({ id: p, head: p, headTitle: p, values: av.bav[p], step: bavStep, check: totalCheck(av.bav[p], av.expectedTotals.bav[p]) }))
  const sav = { id: 'SAV', head: 'SAV', headTitle: 'SAV', values: av.sav, check: totalCheck(av.sav, av.expectedTotals.sav), sav: true }

  it('judged whole: every row head carries the "may change" mark and its tooltip, no value and no total does', async () => {
    const tip = (p: string): string => avWholeTitle(`${p}’s points by sign`, 'sign')
    const html = await render([...raw.map((r) => ({ ...r, headWhole: tip(r.id) })), { ...sav, headWhole: tip('SAV') }])
    const body = tbody(html)
    expect((body.match(/<span class="vy">/g) ?? []).length).toBe(8)
    expect(body).toContain(`title="Su. ${tip('Su')}"`)
    expect(body).toContain(`<span class="vy">Su<span class="visually-hidden sr-text">${AV_WHOLE_SR}</span></span>`)
    expect(body).not.toMatch(/<td[^>]*class="[^"]*\bvy\b/)
    expect(body).not.toMatch(/class="t vy"/)
    expect(body).not.toContain(VARIES_SR)
    // the raw totals are the tables' own: the Total head stays plain
    expect(/<thead>[\s\S]*<\/thead>/.exec(html)?.[0]).not.toContain('class="vy"')
    expect(tip('Su')).toBe('Su’s points by sign may change within the birth day: the engine judges the aṣṭakavarga for the day as a whole, not sign by sign.')
  })

  it('by its own key: only that cell carries the mark, its title and the varies words; no row head does', async () => {
    const html = await render([...raw.map((r) => ({ ...r, vy: (s: number) => r.id === 'Su' && s === 3 })), { ...sav, vy: (s: number) => s === 3 }])
    const body = tbody(html)
    const marked = [...body.matchAll(/<td class="([^"]*\bvy\b[^"]*)" title="([^"]*)">([^<]*)<span class="visually-hidden sr-text">([^<]*)<\/span><\/td>/g)]
    expect(marked.map((m) => [m[2], m[4]])).toEqual([
      [VARIES_TITLE, VARIES_SR],
      [VARIES_TITLE, VARIES_SR],
    ])
    expect(marked.map((m) => m[3])).toEqual([String(av.bav.Su[3]), String(av.sav[3])])
    expect(marked[0]?.[1]).toBe(`k${bavStep(av.bav.Su[3] ?? 0)} vy`)
    expect(body).not.toContain('<span class="vy">')
  })

  it('a reduced row’s total by its own key; under a record judged whole, the Total head', async () => {
    const red = SEVEN_PLANET_IDS.map((p) => ({ id: p, head: p, headTitle: p, values: av.trikona[p], step: bavStep, check: null, totalVy: p === 'Mo' }))
    const body = tbody(await render(red))
    expect([...body.matchAll(/<span class="t vy" title="([^"]*)">(\d+)<span class="visually-hidden sr-text">([^<]*)<\/span><\/span>/g)].map((m) => [m[1], m[2], m[3]])).toEqual([[VARIES_TITLE, String(av.trikona.Mo.reduce((a, b) => a + b, 0)), VARIES_SR]])
    const whole = await render(red.map((r) => ({ ...r, totalVy: false })), { totalWhole: avWholeTitle('The reduced totals', 'row') })
    expect(/<thead>[\s\S]*<\/thead>/.exec(whole)?.[0]).toContain(`<th scope="col" class="avg-total" title="${avWholeTitle('The reduced totals', 'row')}"><span class="vy">Total<span class="visually-hidden sr-text">${AV_WHOLE_SR}</span></span></th>`)
  })

  it('the view per value (the per-value keys requested of ENGINE): the listed cells, prastāra rows and piṇḍas, no head, each card’s tag only over its marks', async () => {
    initEphemeris(resolve('resources/ephe'))
    const CHENNAI = { name: 'Chennai', lat: 13.08784, lon: 80.27847, elevation: 14, tz: 'Asia/Kolkata' }
    const base = computeChart({ name: 'x', dateTime: { year: 1980, month: 3, day: 15, hour: 12, minute: 0, second: 0 }, timeKnown: false, place: CHENNAI, timeMode: 'zone' } satisfies ChartInput, mergeCalcSettings({}))
    // On this day only the Lagna's and Saturn's prastāra rows move (Saturn enters Leo at 05:07:39 IST); the view shows
    // the Sun's prastāra first. A key of a table the view does not show (a reduced total, under Raw) marks nothing.
    const keys = ['ashtakavarga', 'ashtakavarga.bav.Su.3', 'ashtakavarga.sav.3', 'ashtakavarga.prastara.As', 'ashtakavarga.prastara.Sa', 'ashtakavarga.pinda.Ju.shodhya', 'ashtakavarga.trikona.Su.total']
    const chart = { ...base, indeterminate: [...(base.indeterminate ?? []).filter((k) => !k.startsWith('ashtakavarga')), ...keys] }
    const { Ashtakavarga } = (await import(/* @vite-ignore */ '../../src/renderer/src/views/Ashtakavarga' + '.tsx')) as { Ashtakavarga: (p: { chart: typeof chart }) => El }
    const { AppProvider } = (await import(/* @vite-ignore */ STATE)) as { AppProvider: (p: { api: JyotishApi; mock: boolean; initialSettings: unknown; children: El }) => El }
    // the chart form reads the device pixel ratio (ChartView), as the Jaimini view's static render does
    const view = (c: typeof chart): string => {
      vi.stubGlobal('window', { devicePixelRatio: 1 })
      try {
        return renderToStaticMarkup(createElement(AppProvider, { api: {} as JyotishApi, mock: true, initialSettings: { calc: DEFAULT_CALC_SETTINGS, display: DEFAULT_DISPLAY_SETTINGS }, children: createElement(Ashtakavarga, { chart: c }) }))
      } finally {
        vi.unstubAllGlobals()
      }
    }
    const html = view(chart)
    const cardIn = (h: string, cls: string): string => {
      const i = h.indexOf(`<section class="panel ${cls}"`)
      return i < 0 ? '' : h.slice(i, h.indexOf('</section>', i))
    }
    const card = (cls: string): string => cardIn(html, cls)
    const tagOf = (sec: string): string | null => /<span class="tag varies" title="([^"]*)"/.exec(sec)?.[1] ?? null
    // the one sentence of the Jaimini, Strength and Aṣṭakavarga card heads (W17)
    const MARKED = 'The birth time is unknown. Values with a dotted underline are the working chart’s, and they change with the birth time; the others hold all day.'
    // the grid: the Sun's Cancer cell and the SAV's, no row head, no total
    const grid = card('av-main')
    expect([...tbody(grid).matchAll(/<td class="[^"]*\bvy\b[^"]*" title="([^"]*)">(\d+)/g)].map((m) => [m[1], m[2]])).toEqual([
      [VARIES_TITLE, String(base.ashtakavarga.bav.Su[3])],
      [VARIES_TITLE, String(base.ashtakavarga.sav[3])],
    ])
    expect(grid).not.toContain('<span class="vy">')
    expect(grid).not.toContain('may change')
    expect(tagOf(grid)).toBe(MARKED)
    // the prastāra of the Sun, rows in kakṣyā order (Sa Ju Ma Su Ve Me Mo, then the Lagna): Saturn's and the Lagna's
    // heads, the Cancer column sum (the Sun's raw cell), no total, no BAV head
    const pr = card('av-pr')
    const prRows = tbody(pr).split('<tr').slice(1)
    expect(prRows.map((r) => /<th scope="row" title="[^"]*"><span class="vy">/.test(r))).toEqual([true, false, false, false, false, false, false, true, false])
    expect(prRows.filter((r) => /<th scope="row" title="[^"]*"><span class="vy">/.test(r)).every((r) => r.includes(VARIES_TITLE) && r.includes(VARIES_SR))).toBe(true)
    expect((prRows[8]?.match(/<td class="vy"/g) ?? []).length).toBe(1)
    expect(pr).not.toMatch(/class="tot[^"]*"[^>]*>\s*<span class="t vy"/)
    expect(pr).not.toContain('may change')
    expect(tagOf(pr)).toBe(MARKED)
    // the piṇḍas: Jupiter's śodhya piṇḍa alone, no head
    const pinda = card('av-pinda')
    expect([...tbody(pinda).matchAll(/<td class="r vy" title="([^"]*)">/g)].map((m) => m[1])).toEqual([VARIES_TITLE])
    expect(/<thead>[\s\S]*<\/thead>/.exec(pinda)?.[0]).not.toContain('class="vy"')
    expect(tagOf(pinda)).toBe(MARKED)
    // the chart form draws the SAV: the figures the grid's SAV row marks, and only those, carry the shared varies mark
    // (ChartView `numbersVaries`; QA w2r: every figure was drawn plain beside the grid's dotted SAV cells), so its tag
    // is the one sentence over its marks and its note, which names the numbers and never changes, is plain (W14)
    const form = card('av-form')
    const formNums = [...form.matchAll(/<text [^>]*class="(av-num[^"]*)"[^>]*data-sign="(\d+)"[^>]*>(\d+)<\/text>/g)].map((m) => ({ open: m[1] === 'av-num vy', s: Number(m[2]) - 1, v: m[3] }))
    expect(formNums).toHaveLength(12)
    for (const n of formNums) expect(n.v, `sign ${n.s}`).toBe(String(base.ashtakavarga.sav[n.s]))
    expect(formNums.filter((n) => n.open).map((n) => n.s)).toEqual([3])
    expect([...form.matchAll(/<line class="av-vu"[^>]*data-sign="(\d+)"/g)].map((m) => Number(m[1]) - 1)).toEqual([3])
    expect(form).toContain(`<title>Points. ${VARIES_TITLE}</title>`)
    expect(/<span class="h-note"[^>]*>/.exec(form)?.[0]).toBe('<span class="h-note">')
    expect(form).not.toContain('<span class="vy">')
    expect(tagOf(form)).toBe(MARKED)
    // the grid's foot says what its marks say, never that every cell changes
    expect(html).toContain('Dotted cells change with the birth time; the totals do not.')
    // judged whole (the record's key alone): no figure is marked, as no grid cell is; the note is, as the head of what
    // may change (the grid's row heads), and the tag says why the view cannot say which numbers do
    const wholeForm = cardIn(view({ ...chart, indeterminate: [...(base.indeterminate ?? []).filter((k) => !k.startsWith('ashtakavarga')), 'ashtakavarga'] }), 'av-form')
    expect([...wholeForm.matchAll(/<text [^>]*class="(av-num[^"]*)"/g)].map((m) => m[1])).toEqual(Array.from({ length: 12 }, () => 'av-num'))
    expect(wholeForm).not.toContain('class="av-vu"')
    expect(wholeForm).toContain(`<span class="h-note" title="${avWholeTitle('The points in each sign', 'sign')}"><span class="vy">`)
    expect(wholeForm).toContain(`<span class="visually-hidden sr-text">${AV_WHOLE_SR}</span>`)
    expect(tagOf(wholeForm)).toMatch(/^The birth time is unknown\. The note with a dotted underline may change: the engine judges the aṣṭakavarga for the day as a whole, so it cannot say which values do\.$/)
  })
})

