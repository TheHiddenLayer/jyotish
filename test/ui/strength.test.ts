/**
 * Strength bars (plan-redesign §3.7, NORTH-STAR §6.11.4; U6 acceptance 1, 2, 4): the stack and negative-hatch layout,
 * the shared domain, the axis ticks, ranks with ties, the stylesheet rule that bars are ink only (never red, green
 * or the accent), and the figures as the view prints them: truncated without losing a hundredth to binary noise (the
 * Vargas view's figure for the same Viṃśopaka score), ranked on the engine's unrounded values with the rows that print
 * alike and rank apart named (U6 fix round 3; Bhāva bala in rūpas), in the numerals in force (U6 fix round 2); and
 * on an unknown birth time the marks of the Viṃśopaka scores and the Avasthā states (Bālādi, Dīptādi with its clause,
 * Jāgradādi) are their grahas' own engine keys (W8), never the coarse key that marked values the day cannot move.
 */
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import type { JyotishApi } from '@shared/api'
import { DEFAULT_CALC_SETTINGS, DEFAULT_DISPLAY_SETTINGS } from '@shared/settings'
import type { CalcSettings, ChartInput, ChartResult } from '@shared/types'
import { computeChart, initEphemeris, mergeCalcSettings } from '@engine/index'
import { BHAVA_BALA_INK, SHADBALA_INK, avasthaMarks, axisLabel, axisTicks, barDomain, bhavaBalaRanks, deductedLabels, figure, pct, rankCollisions, rankLabels, shadbalaNotComputedReason, shadbalaRanks, stackLayout, strengthMarks, type BarPart } from '../../src/renderer/src/components/strengthLayout'
import { fixtureChart } from '../../src/renderer/src/mock/fixture'
import { UNDETERMINED_TITLE, scoreDayText, scoreRangeTitle, truncFixed, variesOf, vimshopakaDay, vimshopakaVaries } from '../../src/renderer/src/model/vargaView'
import { VARIES_SR, VARIES_TITLE } from '../../src/renderer/src/components/planetFacts'
import { PLANET_IDS, SEVEN_PLANET_IDS } from '../../src/shared/types'

initEphemeris(resolve('resources/ephe'))

/** Chennai as the gazetteer gives it (resources/geo/places.json), the place of the e2e chart and of the review's cases. */
const CHENNAI = { name: 'Chennai', lat: 13.08784, lon: 80.27847, elevation: 14, tz: 'Asia/Kolkata' }
const chennai = (year: number, month: number, day: number, hour: number, minute: number): ChartResult =>
  computeChart({ name: 'x', dateTime: { year, month, day, hour, minute, second: 0 }, place: CHENNAI, timeMode: 'zone' } satisfies ChartInput, mergeCalcSettings({}))

/** Truncation done on the decimal text of the value at 12 significant digits (independent of `figure` and `truncFixed`). */
const truncText = (x: number, dec: number): string => {
  const [i = '0', f = ''] = Math.abs(Number(x.toPrecision(12))).toString().split('.')
  return `${x < 0 ? '−' : ''}${i}.${f.padEnd(dec, '0').slice(0, dec)}`
}

const part = (key: string, value: number, step: BarPart['step'] = 4): BarPart => ({ key, label: key, value, step })

describe('stackLayout', () => {
  it('stacks the positive parts end to end from zero, in order, keeping zero parts', () => {
    const l = stackLayout([part('sthana', 3), part('dig', 0), part('kala', 1.5), part('cheshta', 0.5)])
    expect(l.segments.map((s) => [s.key, s.x0, s.x1])).toEqual([
      ['sthana', 0, 3],
      ['dig', 3, 3],
      ['kala', 3, 4.5],
      ['cheshta', 4.5, 5],
    ])
    expect(l.deductions).toEqual([])
    expect(l).toMatchObject({ pos: 5, neg: 0, end: 5 })
  })

  it('draws a negative part as a deduction leftward from the end of the positive stack', () => {
    // Ṣaḍbala order: Sthāna, Dig, Kāla, Ceṣṭā, Naisargika, then a negative Dṛk bala of −0.5 rūpa.
    const l = stackLayout([part('sthana', 2), part('dig', 1), part('kala', 2), part('cheshta', 0.5), part('naisargika', 0.5), part('drik', -0.5)])
    expect(l.pos).toBe(6)
    expect(l.neg).toBe(-0.5)
    expect(l.end).toBe(5.5)
    expect(l.deductions).toEqual([{ key: 'drik', label: 'drik', value: -0.5, x0: 5.5, x1: 6 }])
    // the deduction does not move the positive segments
    expect(l.segments.at(-1)).toMatchObject({ key: 'naisargika', x0: 5.5, x1: 6 })
  })

  it('chains several deductions, each leftward from the previous one', () => {
    const l = stackLayout([part('a', 4), part('b', -1), part('c', 2), part('d', -0.5)])
    expect(l.pos).toBe(6)
    expect(l.deductions.map((d) => [d.key, d.x0, d.x1])).toEqual([
      ['b', 5, 6],
      ['d', 4.5, 5],
    ])
    expect(l.end).toBe(4.5)
  })

  it('lets a deduction run past zero when the net total is negative', () => {
    const l = stackLayout([part('a', 0.25), part('b', -1)])
    expect(l.deductions[0]).toMatchObject({ x0: -0.75, x1: 0.25 })
    expect(l.end).toBe(-0.75)
  })

  it('names each deducted part once, in the parts order, for the legend (Bhāva bala can deduct Occupants and Dṛṣṭi)', () => {
    const order = [part('a', 0), part('occupants', 0), part('drishti', 0)]
    const rows = [stackLayout([part('a', 4), part('occupants', 1), part('drishti', -1)]), stackLayout([part('a', 4), part('occupants', -0.5), part('drishti', -0.25)]), stackLayout([part('a', 4), part('drishti', 0)])]
    expect(deductedLabels(rows, order)).toEqual(['occupants', 'drishti'])
    expect(deductedLabels([stackLayout([part('a', 1), part('b', 0)])], order)).toEqual([])
  })
})

describe('barDomain', () => {
  it('runs from 0 to the whole unit above the largest positive stack or mark', () => {
    const a = stackLayout([part('a', 4.2), part('b', 2.1)])
    const b = stackLayout([part('a', 5), part('b', 1), part('c', -0.75)])
    expect(barDomain([a, b])).toEqual([0, 7]) // max Σpos 6.3 → 7
    expect(barDomain([a, b], [6.5, 7.5])).toEqual([0, 8]) // the required tick of 7.5 must fit
    expect(barDomain([a, b], [null, undefined, Number.NaN])).toEqual([0, 7])
  })

  it('uses Σpos, not the net end, for the top (the hatched deduction is drawn)', () => {
    const l = stackLayout([part('a', 6.9), part('b', -2)])
    expect(l.end).toBeCloseTo(4.9, 12)
    expect(barDomain([l])).toEqual([0, 7])
  })

  it('reaches below zero only when a drawn deduction does', () => {
    expect(barDomain([stackLayout([part('a', 3), part('b', -1)])])[0]).toBe(0) // deduction ends at 2
    expect(barDomain([stackLayout([part('a', 0.5), part('b', -1.25)])])).toEqual([-1, 1])
  })

  it('never returns an empty domain', () => {
    expect(barDomain([stackLayout([part('a', 0)])])).toEqual([0, 1])
    expect(barDomain([])).toEqual([0, 1])
  })

  it('covers every Ṣaḍbala bar and required tick of the fixture chart, with no bar past the end', () => {
    const sb = fixtureChart().strength.shadbala
    expect(sb).not.toBeNull()
    if (!sb) return
    const keys = ['sthana', 'dig', 'kala', 'cheshta', 'naisargika', 'drik'] as const
    const lays = SEVEN_PLANET_IDS.map((p) => stackLayout(keys.map((k) => part(k, sb[p][k] / 60))))
    const req = SEVEN_PLANET_IDS.map((p) => sb[p].required / 60)
    const [lo, hi] = barDomain(lays, req)
    for (const [i, l] of lays.entries()) {
      expect(l.end).toBeCloseTo(sb[SEVEN_PLANET_IDS[i] ?? 'Su'].rupas, 9) // the drawn end is the engine's total
      expect(l.pos).toBeLessThanOrEqual(hi)
      expect(l.end).toBeGreaterThanOrEqual(lo)
    }
    for (const r of req) expect(r).toBeLessThanOrEqual(hi)
    expect(Number.isInteger(lo) && Number.isInteger(hi)).toBe(true)
  })
})

describe('axisTicks and pct', () => {
  it('picks 1, 2 or 5 × 10ⁿ steps within the tick budget', () => {
    expect(axisTicks([0, 10], 10)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10])
    expect(axisTicks([0, 12], 10)).toEqual([0, 2, 4, 6, 8, 10, 12])
    expect(axisTicks([0, 25], 10)).toEqual([0, 5, 10, 15, 20, 25])
    expect(axisTicks([-1, 9], 12)).toEqual([-1, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9])
    expect(axisTicks([0, 1], 10)).toEqual([0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1])
  })

  it('places values in percent of the track, clamped', () => {
    expect(pct(0, [0, 8])).toBe(0)
    expect(pct(6.5, [0, 8])).toBe(81.25)
    expect(pct(0, [-2, 8])).toBe(20)
    expect(pct(9, [0, 8])).toBe(100)
    expect(pct(-1, [0, 8])).toBe(0)
  })
})

describe('rankLabels', () => {
  it('writes the ranks in the numerals in force', () => {
    expect(rankLabels([1.2, 1.5, 1.5, 0.9], 'devanagari')).toEqual(['३', '=१', '=१', '४'])
  })

  it('ranks highest first and marks ties as "=n" (competition ranking)', () => {
    expect(rankLabels([1.2, 1.5, 1.5, 0.9])).toEqual(['3', '=1', '=1', '4'])
    expect(rankLabels([1.3, 1.1, 1.1, 1.1, 0.7, 1.4, 1.0])).toEqual(['2', '=3', '=3', '=3', '7', '1', '6'])
  })

  // U6 fix round 3 (accuracy): a tie is two equal engine values. Judged at the printed precision, Jupiter's 0.8682 and
  // Mars's 0.8605 (Chennai 1980) both ranked "=6", hiding that Jupiter is the stronger; rankCollisions names such rows.
  it('ranks on the unrounded values: values that print alike rank apart, floating noise is still a tie', () => {
    expect(rankLabels([1.149, 1.141, 1.16])).toEqual(['2', '3', '1'])
    expect(rankLabels([0.1 + 0.2, 0.3, 0.2])).toEqual(['=1', '=1', '3'])
  })
})

describe('rankCollisions', () => {
  it('names the rows that print alike and rank apart, highest first, with the decimals that tell them apart', () => {
    expect(rankCollisions([1.149, 1.141, 1.16], 2)).toEqual([{ indices: [0, 1], digits: 3 }])
    expect(rankCollisions([0.86047, 0.86818, 1.2], 2)).toEqual([{ indices: [1, 0], digits: 3 }])
    expect(rankCollisions([6.43121, 6.43129, 5], 2)).toEqual([{ indices: [1, 0], digits: 5 }])
  })

  it('leaves out rows that print apart, and true ties', () => {
    expect(rankCollisions([1.15, 1.14, 1.16], 2)).toEqual([])
    expect(rankCollisions([0.1 + 0.2, 0.3], 2)).toEqual([])
  })

  it('keeps a true tie inside a group with a third row that ranks apart', () => {
    expect(rankCollisions([1.141, 1.149, 1.141], 2)).toEqual([{ indices: [1, 0, 2], digits: 3 }])
  })
})

describe('the bars are ink only (plan-redesign §3.7: never red or green; D27)', () => {
  const css = readFileSync(join(__dirname, '../../src/renderer/src/styles/views/strength.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
  const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({ sel: (m[1] ?? '').trim(), body: m[2] ?? '' }))
  const barRules = rules.filter((r) => /\.(sbar|mb|sw|seg|ded|req|net)\b|\.k[1-8]\b/.test(r.sel))

  it('styles the bar parts', () => {
    expect(barRules.length).toBeGreaterThan(8)
  })

  it.each(['--positive', '--negative', '--accent'])('no bar rule uses %s', (token) => {
    expect(barRules.filter((r) => r.body.includes(`var(${token}`)).map((r) => r.sel)).toEqual([])
  })

  // Ruling C65: the Viṃśopaka day span copies the Vargas view's caution wash (one quantity, one drawing), the one
  // exception, and only on the span's own rules (`i.mb-span`, its Increase Contrast forms included); every other bar
  // rule stays clear of --caution
  const SPAN = /(^|\s|>)i\.mb-span$/
  it('no bar rule uses --caution but the Viṃśopaka day span’s (C65)', () => {
    expect(barRules.filter((r) => r.body.includes('var(--caution') && !SPAN.test(r.sel)).map((r) => r.sel)).toEqual([])
  })

  it('draws the Viṃśopaka day span as the Vargas view does: the caution wash in a dotted caution outline (C65)', () => {
    const span = rules.filter((r) => SPAN.test(r.sel))
    expect(span.map((r) => r.sel)).toEqual(['.view-strength .st-vst .mb > i.mb-span', '.view-strength .st-vst .mb > i.mb-span', ".view-strength:where(:root[data-contrast='more'] *) .st-vst .mb > i.mb-span"])
    expect(span[0]?.body).toMatch(/background:\s*var\(--caution-wash\)/)
    expect(span[0]?.body).toMatch(/border:\s*1px dotted [^;]*var\(--caution\)/)
    // under Increase Contrast (the OS's and the app's) the outline takes the full caution colour
    for (const r of span.slice(1)) expect(r.body.trim()).toBe('border-color: var(--caution);')
  })

  it('fills the Ṣaḍbala and Bhāva bala parts from the ink ramp', () => {
    for (const k of new Set([...Object.values(SHADBALA_INK), ...Object.values(BHAVA_BALA_INK)])) expect(rules.find((r) => r.sel === `.view-strength .k${k}`)?.body).toContain(`var(--ink-${k})`)
  })
})

/**
 * U6 QA round 3 (161-strength-1440-dark.png): on steps 3, 2, 1 the dark Ceṣṭā, Naisargika and Dṛk parts were
 * rgb(74,77,85), (52,55,63) and (35,38,46) on a (18,23,37) track, told apart by their outlines alone; the light Dṛk
 * (ink 1) was 3 L* from its track. A part is named by its ink against the legend, so every pair of neighbours in a bar,
 * and the last part against the track it ends on, must differ by at least 8 in CIELAB L*, in both schemes. Measured on
 * the tokens themselves (tokens.css `light-dark(light, dark)`), so a change of the ramp is caught too.
 */
describe('the bar parts are told apart by their ink (ΔL* ≥ 8 between neighbours and against the track)', () => {
  const tokens = readFileSync(join(__dirname, '../../src/renderer/src/styles/tokens.css'), 'utf8')
  /** The first definition of a `light-dark(#light, #dark)` token (the default theme block; the contrast overrides come later). */
  const pair = (name: string): [string, string] => {
    const m = new RegExp(`--${name}:\\s*light-dark\\((#[0-9A-Fa-f]{6}),\\s*(#[0-9A-Fa-f]{6})\\)`).exec(tokens)
    if (!m) throw new Error(`no light-dark hex pair for --${name}`)
    return [m[1] as string, m[2] as string]
  }
  /** CIELAB L* of an sRGB hex colour (D65), from its relative luminance. */
  const lstar = (hex: string): number => {
    const lin = (c: number): number => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
    const [r, g, b] = [1, 3, 5].map((i) => lin(parseInt(hex.slice(i, i + 2), 16) / 255)) as [number, number, number]
    const y = 0.2126 * r + 0.7152 * g + 0.0722 * b
    return y > 216 / 24389 ? 116 * Math.cbrt(y) - 16 : (24389 / 27) * y
  }
  const track = pair('seg-a')
  const surface = pair('bg-surface')

  it.each([
    ['Ṣaḍbala', Object.values(SHADBALA_INK)],
    ['Bhāva bala', Object.values(BHAVA_BALA_INK)],
  ] as const)('%s: neighbours, the last part on the track and every swatch on the legend’s surface', (_, steps) => {
    for (const [scheme, i] of [
      ['light', 0],
      ['dark', 1],
    ] as const) {
      const ls = steps.map((k) => lstar(pair(`ink-${k}`)[i]))
      const gaps = ls.slice(1).map((l, j) => Math.abs(l - (ls[j] ?? l)))
      expect(Math.min(...gaps), `${scheme}: L* ${ls.map((l) => l.toFixed(1)).join(', ')}`).toBeGreaterThanOrEqual(8)
      expect(Math.abs((ls.at(-1) ?? 0) - lstar(track[i])), `${scheme}: last part on the track`).toBeGreaterThanOrEqual(8)
      expect(Math.min(...ls.map((l) => Math.abs(l - lstar(surface[i])))), `${scheme}: swatches on the surface`).toBeGreaterThanOrEqual(8)
    }
  })

  it('stacks the parts from the most ink down, one step per kind of part in both tables', () => {
    const sb = Object.values(SHADBALA_INK)
    expect(sb.every((k, j) => j === 0 || k < (sb[j - 1] ?? 0))).toBe(true)
    expect([BHAVA_BALA_INK.adhipati, BHAVA_BALA_INK.dig, BHAVA_BALA_INK.dayNight, BHAVA_BALA_INK.occupation, BHAVA_BALA_INK.drishti]).toEqual([SHADBALA_INK.sthana, SHADBALA_INK.dig, SHADBALA_INK.kala, SHADBALA_INK.cheshta, SHADBALA_INK.drik])
  })
})

describe('the bar marks (plan-redesign §3.7)', () => {
  const css = readFileSync(join(__dirname, '../../src/renderer/src/styles/views/strength.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
  const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({ sel: (m[1] ?? '').trim(), body: m[2] ?? '' }))
  const barRules = rules.filter((r) => /\.(sbar|mb|sw|seg|ded|req|net)\b|\.k[1-8]\b/.test(r.sel))
  // U6 fix round 3: drawn over the stack (opaque, leftward from its end), the deduction hid whole parts that the legend
  // keyed (Saturn's Ceṣṭā and Naisargika on Chennai 1980). It lies in a lane below the track now, clear of the axis
  // ticks' 2 px overhang, and the net total is a mark through the track and the lane.
  it('draws a deduction in a lane under the track, never over a part, and marks the net total', () => {
    const ded = rules.find((r) => r.sel === '.view-strength .sbar .ded')?.body ?? ''
    expect(ded).toMatch(/top:\s*calc\(100% \+ 3px\)/)
    expect(ded).toMatch(/height:\s*4px/)
    const tick = rules.find((r) => r.sel === '.view-strength .sbar-track > s')?.body ?? ''
    expect(tick).toMatch(/bottom:\s*-2px/)
    const net = rules.find((r) => r.sel === '.view-strength .sbar .net')?.body ?? ''
    expect(net).toMatch(/bottom:\s*-7px/)
    expect(net).toMatch(/width:\s*2px/)
  })

  // QA round 2: a 1 px --bg-surface halo around the net mark cut the part it stood in into two outlined boxes (a
  // five-part Ṣaḍbala bar read as six, a split Adhipati as two). The mark paints nothing but its own ink: no shadow, no
  // pseudo-element, nothing in the surface colour; a 3 px cap above the track keeps it legible on ink 8.
  it('draws the net total as a plain rule that opens no gap in the part under it', () => {
    const net = rules.find((r) => r.sel === '.view-strength .sbar .net')?.body ?? ''
    expect(net).toMatch(/top:\s*-3px/)
    expect(net).toMatch(/background-color:\s*var\(--text-1\)/)
    expect(net).not.toMatch(/box-shadow|outline|border/)
    expect(rules.filter((r) => /\.net\b/.test(r.sel) && /::?(before|after)/.test(r.sel)).map((r) => r.sel)).toEqual([])
    expect(barRules.filter((r) => /\.(net|req)\b/.test(r.sel) && r.body.includes('--bg-surface')).map((r) => r.sel)).toEqual([])
  })

  // QA round 2: the required minimum was a 1 × 14 rule through the track, told from the net rule only by its weight and
  // read as a part's edge where it fell inside one. It is a caret above the track now, pointing down, never inside it.
  it('marks the required minimum with a caret above the track, and its legend swatch with the same caret', () => {
    const req = rules.find((r) => r.sel === '.view-strength .sbar .req')?.body ?? ''
    const px = (prop: string, body: string): number => Number(new RegExp(`(?:^|;|\\s)${prop}:\\s*(-?[\\d.]+)px`).exec(body)?.[1] ?? Number.NaN)
    expect(px('top', req) + px('height', req)).toBeLessThanOrEqual(0) // ends above the track's top edge
    expect(req).not.toMatch(/bottom:/)
    const caret = /clip-path:\s*polygon\(0 0, 100% 0, 50% 100%\)/
    expect(req).toMatch(caret)
    expect(req).toMatch(/background-color:\s*var\(--text-1\)/)
    const sw = rules.find((r) => r.sel === '.view-strength .sbar-legend .sw.req')?.body ?? ''
    expect(sw).toMatch(caret)
    expect([px('width', req), px('height', req)]).toEqual([7, 4])
    expect([px('width', sw), px('height', sw)]).toEqual([7, 4])
  })
})

describe('figures as the view prints them (display §4: cut, never rounded)', () => {
  it('keeps a value whose double sits a hair under it (8.8, 9.95, 7.75), as the Vargas view does', () => {
    expect(figure(8.799999999999999, 2)).toBe('8.80')
    expect(figure(9.949999999999999, 2)).toBe('9.95')
    expect(figure(7.749999999999998, 2)).toBe('7.75')
    for (const x of [8.799999999999999, 9.949999999999999, 7.749999999999998, 368 / 40, 1.999]) expect(figure(x, 2)).toBe(truncFixed(x, 2))
  })

  it('still cuts, never rounds up', () => {
    expect(figure(1.999, 2)).toBe('1.99')
    expect(figure(19.975, 2)).toBe('19.97')
    expect(figure(0.0049, 2)).toBe('0.00')
  })

  it('writes U+2212 for a negative value, never for one that prints as zero, and the numerals in force', () => {
    expect(figure(-1.5, 2)).toBe('−1.50')
    expect(figure(-0.004, 2)).toBe('0.00')
    expect(figure(8.8, 2, 'devanagari')).toBe('८.८०')
    expect(figure(-12.345, 2, 'devanagari')).toBe('−१२.३४')
  })

  it('labels the axis without trailing zeros, before the digits change script', () => {
    expect([0, 1, 2, 10, 0.5, 0.25, -1].map((t) => axisLabel(t))).toEqual(['0', '1', '2', '10', '0.5', '0.25', '−1'])
    expect([0, 1, 9, 0.5].map((t) => axisLabel(t, 'devanagari'))).toEqual(['०', '१', '९', '०.५'])
  })
})

describe('the engine’s figures in the view (default settings, Chennai)', () => {
  it('prints every Viṃśopaka score at its decimal value: Ma 8.80, Ve 9.95 (Ṣaḍvarga), Mo 7.75 (Ṣoḍaśavarga) on the e2e chart', () => {
    const vs = chennai(1980, 3, 15, 6, 45).vargas.vimshopaka
    const off: string[] = []
    let n = 0
    for (const scheme of ['shadvarga', 'saptavarga', 'dasavarga', 'shodasavarga'] as const)
      for (const p of PLANET_IDS) {
        const v = vs[scheme][p]
        if (!v) continue
        n += 1
        if (figure(v.score, 2) !== truncText(v.score, 2)) off.push(`${scheme} ${p}: ${figure(v.score, 2)} for ${v.score}`)
      }
    expect(n).toBeGreaterThanOrEqual(28)
    expect(off).toEqual([])
    expect(figure(vs.shadvarga.Ma?.score ?? Number.NaN, 2)).toBe('8.80')
    expect(figure(vs.shadvarga.Ve?.score ?? Number.NaN, 2)).toBe('9.95')
    expect(figure(vs.shodasavarga.Mo?.score ?? Number.NaN, 2)).toBe('7.75')
  })

  it.each([
    ['1956-07-11 06:10', [1956, 7, 11, 6, 10], [5, 9]],
    ['1958-09-05 16:10', [1958, 9, 5, 16, 10], [5, 11]],
  ] as const)('ranks Bhāva bala on the unrounded totals: %s, bhāvas %j print alike, rank apart, and are named', (_, [y, mo, d, h, mi], pair) => {
    const rows = chennai(y, mo, d, h, mi).strength.bhavaBala
    expect(rows).not.toBeNull()
    if (!rows) return
    const ranks = bhavaBalaRanks(rows)
    const totals = rows.map((r) => r.total / 60)
    const printed = totals.map((t) => figure(t, 2))
    const [a, b] = pair.map((h) => rows.findIndex((r) => r.bhava === h)) as [number, number]
    expect(printed[a]).toBe(printed[b])
    expect(ranks[a]).not.toBe(ranks[b])
    // In general: one bhāva ranks above another exactly when the engine's total is greater (competition ranking).
    const num = (r: string | undefined): number => Number((r ?? '').replace('=', ''))
    for (let i = 0; i < rows.length; i++) for (let j = 0; j < rows.length; j++) if ((totals[i] ?? 0) > (totals[j] ?? 0)) expect(num(ranks[i])).toBeLessThan(num(ranks[j]))
    // The pair is named, higher total first, with decimals that print the two apart.
    const g = rankCollisions(totals, 2).find((x) => x.indices.includes(a))
    expect(g?.indices.slice().sort()).toEqual([a, b].sort())
    expect(g && figure(totals[a] ?? 0, g.digits)).not.toBe(g && figure(totals[b] ?? 0, g.digits))
  })

  it('ranks Ṣaḍbala on the unrounded ratios: Jupiter (0.868) above Mars (0.860) on the e2e chart, both printed 0.86', () => {
    const sb = chennai(1980, 3, 15, 6, 45).strength.shadbala
    expect(sb).not.toBeNull()
    if (!sb) return
    const ranks = shadbalaRanks(sb)
    const ratios = SEVEN_PLANET_IDS.map((p) => sb[p].ratio)
    expect([figure(sb.Ju.ratio, 2), figure(sb.Ma.ratio, 2)]).toEqual(['0.86', '0.86'])
    expect([ranks[SEVEN_PLANET_IDS.indexOf('Ju')], ranks[SEVEN_PLANET_IDS.indexOf('Ma')]]).toEqual(['6', '7'])
    expect(rankCollisions(ratios, 2)).toEqual([{ indices: [SEVEN_PLANET_IDS.indexOf('Ju'), SEVEN_PLANET_IDS.indexOf('Ma')], digits: 3 }])
    expect([figure(sb.Ju.ratio, 3), figure(sb.Ma.ratio, 3)]).toEqual(['0.868', '0.860'])
  })
})

describe('W8: on an unknown birth time a Viṃśopaka score and an Avasthā state are marked by their graha’s own key', () => {
  // The e2e step's unknown-time chart (Chennai, 15 March 1980, time unknown). The card read the coarse
  // `vargas.vimshopaka` and greyed every score, so it marked five the day cannot move (QA: Su and Ve in Saptavarga; Su,
  // Me and Ve in Ṣaḍvarga) and disagreed with the Vargas tab; it reads `vimshopakaVaries` now, the Vargas view's lookup.
  const unk = computeChart({ name: 'x', dateTime: { year: 1980, month: 3, day: 15, hour: 12, minute: 0, second: 0 }, timeKnown: false, place: CHENNAI, timeMode: 'zone' } satisfies ChartInput, mergeCalcSettings({}))
  const keys = new Set(unk.indeterminate ?? [])
  const vr = variesOf(unk)

  it('marks exactly the scores the engine lists per graha and scheme, and none of the five that hold all day', () => {
    // the coarse key is there (a varga sign under some record moves); alone it marks no score
    expect(keys.has('vargas.vimshopaka')).toBe(true)
    const marked: string[] = []
    const held: string[] = []
    for (const scheme of ['shadvarga', 'saptavarga', 'dasavarga', 'shodasavarga'] as const)
      for (const p of PLANET_IDS) {
        if (!unk.vargas.vimshopaka[scheme][p]) continue
        const on = vimshopakaVaries('score', scheme, p, vr)
        expect(on, `${scheme} ${p}`).toBe(keys.has(`vargas.vimshopaka.${scheme}.${p}`))
        ;(on ? marked : held).push(`${scheme} ${p}`)
      }
    expect(marked.length).toBeGreaterThan(0)
    expect(held).toEqual(expect.arrayContaining(['saptavarga Su', 'saptavarga Ve', 'shadvarga Su', 'shadvarga Me', 'shadvarga Ve']))
  })

  // Changed (Wave 2A close, ruling W8): this test said Dīptādi and Jāgradādi "are judged whole", when the engine had no
  // per-graha key for them and the card marked their column heads. The engine now keys both per graha (unknown-time
  // UT-7.2 `avasthas.deeptadi.<P>`, `avasthas.jagradadi.<P>`, with the record's key beside them), and on this chart it
  // leaves only Saturn's two states open, so marking the columns whole greyed eight grahas' states the day cannot move.
  it('the engine leaves open the Moon’s Bālādi state and Saturn’s Dīptādi and Jāgradādi states, no other', () => {
    const own = (kind: string): string[] => PLANET_IDS.filter((p) => keys.has(`avasthas.${kind}.${p}`))
    expect([own('baladi'), own('deeptadi'), own('jagradadi')]).toEqual([['Mo'], ['Sa'], ['Sa']])
    expect([keys.has('avasthas.deeptadi'), keys.has('avasthas.jagradadi')]).toEqual([true, true])
    const am = avasthaMarks(unk)
    expect([[...am.baladi.cells], [...am.deeptadi.cells], [...am.jagradadi.cells]]).toEqual([['Mo'], ['Sa'], ['Sa']])
    expect([am.baladi.whole, am.deeptadi.whole, am.jagradadi.whole]).toEqual([false, false, false])
  })

  it('takes a column whole only where the record’s key is listed and no graha’s own key of that kind is', () => {
    const recordOnly = avasthaMarks({ indeterminate: ['avasthas.deeptadi', 'avasthas.jagradadi', 'avasthas.baladi.Mo'] })
    expect([recordOnly.deeptadi.whole, recordOnly.deeptadi.cells.size, recordOnly.jagradadi.whole, recordOnly.jagradadi.cells.size]).toEqual([true, 0, true, 0])
    expect([...recordOnly.baladi.cells]).toEqual(['Mo'])
    // one graha's own key makes the column per graha: the record's key beside it marks nothing more
    const keyed = avasthaMarks({ indeterminate: ['avasthas.deeptadi', 'avasthas.deeptadi.Ju', 'avasthas.jagradadi'] })
    expect([keyed.deeptadi.whole, [...keyed.deeptadi.cells], keyed.jagradadi.whole]).toEqual([false, ['Ju'], true])
    const known = avasthaMarks({ indeterminate: undefined })
    expect([known.baladi, known.deeptadi, known.jagradadi].every((c) => !c.whole && c.cells.size === 0)).toBe(true)
  })

  type El = ReturnType<typeof createElement>
  const STRENGTH_VIEW = '../../src/renderer/src/views/Strength' + '.tsx'
  const STATE = '../../src/renderer/src/state' + '.tsx'
  /** The Avasthā table as rendered: each column head's mark, and per row (PLANET_IDS order) each cell's mark and tooltip. */
  const avasthaTable = async (chart: ChartResult): Promise<{ heads: boolean[]; rows: { marked: boolean[]; tips: string[] }[] }> => {
    const { Strength } = (await import(/* @vite-ignore */ STRENGTH_VIEW)) as { Strength: (p: { chart: ChartResult }) => El }
    const { AppProvider } = (await import(/* @vite-ignore */ STATE)) as { AppProvider: (p: { api: JyotishApi; mock: boolean; initialSettings: unknown; children: El }) => El }
    const html = renderToStaticMarkup(createElement(AppProvider, { api: {} as JyotishApi, mock: true, initialSettings: { calc: DEFAULT_CALC_SETTINGS, display: DEFAULT_DISPLAY_SETTINGS }, children: createElement(Strength, { chart }) }))
    const at = html.indexOf('<table class="ptable st-avt"')
    const table = html.slice(at, html.indexOf('</table>', at))
    const thead = table.slice(table.indexOf('<thead>'), table.indexOf('</thead>'))
    // Updated (W18): the mark also carries the shared varies class (`st-varies vy`), which gives its rule the shared depth.
    const marked = (s: string): boolean => s.includes('class="st-varies vy"')
    return {
      heads: thead.split(/<th[\s>]/).slice(1).map(marked),
      rows: table
        .slice(table.indexOf('<tbody>'))
        .split('<tr')
        .slice(1)
        .map((tr) => {
          const tds = tr.split(/<td[\s>]/).slice(1)
          return { marked: tds.map(marked), tips: tds.map((td) => /^[^>]*title="([^"]*)"/.exec(td)?.[1] ?? '') }
        }),
    }
  }

  it('marks on the card exactly those states, each in its own cell: Saturn’s Dīptādi with its deciding clause, Saturn’s Jāgradādi, the Moon’s Bālādi; no column head', async () => {
    const t = await avasthaTable(unk)
    // Graha, Dīptādi, Decided by, Bālādi, Jāgradādi
    expect(t.heads).toEqual([false, false, false, false, false])
    expect(t.rows).toHaveLength(PLANET_IDS.length)
    // cells: Dīptādi, Decided by, Bālādi, Jāgradādi. The Dīptādi key covers the state, its rule and its varga-test flag
    // (UT-7.2), so the clause that decides Saturn's state is the same open fact, marked with it (W8: wherever stated).
    const want: Partial<Record<(typeof PLANET_IDS)[number], boolean[]>> = { Mo: [false, false, true, false], Sa: [true, true, false, true] }
    PLANET_IDS.forEach((p, i) => expect(t.rows[i]?.marked, p).toEqual(want[p] ?? [false, false, false, false]))
    // a marked state says so in its tooltip, its own words first and the shared unknown-time title last (W16: it was
    // the spoken words ", varies with birth time" or "This may change within the birth day."); no unmarked one does
    PLANET_IDS.forEach((p, i) => {
      const tips = t.rows[i]?.tips ?? []
      expect([tips[0], tips[2], tips[3]].map((x) => (x ?? '').endsWith(` ${VARIES_TITLE}`)), p).toEqual([want[p]?.[0] ?? false, want[p]?.[2] ?? false, want[p]?.[3] ?? false])
      expect([tips[0], tips[2], tips[3]].some((x) => (x ?? '').includes(VARIES_SR) || (x ?? '').includes('This may change')), p).toBe(false)
    })
    expect(t.rows[PLANET_IDS.indexOf('Mo')]?.tips[2]).toMatch(/^Bālādi avasthā: [a-z]+\. The birth time is unknown: /)
  })

  it('marks a column at its head, and none of its cells, only for a record key without any graha’s own; nothing on a known time', async () => {
    const recordOnly: ChartResult = { ...unk, indeterminate: (unk.indeterminate ?? []).filter((k) => !/^avasthas\.(deeptadi|jagradadi)\./.test(k)) }
    const t = await avasthaTable(recordOnly)
    expect(t.heads).toEqual([false, true, true, false, true])
    PLANET_IDS.forEach((p, i) => expect(t.rows[i]?.marked, p).toEqual([false, false, p === 'Mo', false]))
    const known = await avasthaTable(chennai(1980, 3, 15, 6, 45))
    expect(known.heads.some(Boolean) || known.rows.some((r) => r.marked.some(Boolean))).toBe(false)
  })
})

describe('W14: on an unknown birth time each Strength value is marked by its own engine key, never by the card', () => {
  // The e2e step's unknown-time chart (Chennai, 15 March 1980, time unknown). Each card carried one "varies with birth
  // time" tag from the whole `strength` key and marked no value, so the tag stood over Naisargika bala and Required
  // (constants per graha) while every moving figure was drawn plain (QA, ruling W14).
  const unk = computeChart({ name: 'x', dateTime: { year: 1980, month: 3, day: 15, hour: 12, minute: 0, second: 0 }, timeKnown: false, place: CHENNAI, timeMode: 'zone' } satisfies ChartInput, mergeCalcSettings({}))
  const keys = new Set(unk.indeterminate ?? [])
  const m = strengthMarks(unk)

  it('follows the engine’s per-graha keys: the moving components and totals marked, Naisargika and Required never', () => {
    for (const p of SEVEN_PLANET_IDS) {
      for (const c of ['sthana', 'dig', 'kala', 'cheshta', 'drik', 'uchcha', 'kendradi', 'paksha', 'ayana'] as const) expect(m.component(c, p), `${c} ${p}`).toBe(true)
      expect([m.component('naisargika', p), m.required(p), keys.has(`strength.shadbala.naisargika.${p}`), keys.has(`strength.shadbala.required.${p}`)], p).toEqual([false, false, false, false])
      expect([m.total(p), m.ishtaKashta(p)], p).toEqual([true, true])
      for (const c of ['abda', 'masa', 'yuddha'] as const) expect(m.component(c, p), `${c} ${p}`).toBe(keys.has(`strength.shadbala.${c}.${p}`))
    }
    expect(m.rank).toBe(true)
    // the window holds the sunrise of the 15th: Śukravāra before it, Śanivāra after, so the two lords' Vāra bala move
    expect(SEVEN_PLANET_IDS.filter((p) => m.component('vara', p))).toEqual(['Ve', 'Sa'])
    // Mercury's Natonnata is 60 at every hour, Jupiter's Tribhāga 60 at every hour (unknown-time UT-7.2)
    expect([m.component('natonnata', 'Me'), m.component('tribhaga', 'Ju')]).toEqual([false, false])
  })

  it('marks each Kāla context fact by the row of seven that reads it: the birth’s part, the Vāra and Horā lords; not the Abda or Māsa lord', () => {
    expect(unk.strength.context).not.toBeNull()
    expect([m.context.birth, m.context.vara, m.context.hora, m.context.abda, m.context.masa]).toEqual([true, true, true, false, false])
    // no graha's nature moves on this day (the Moon waxes all day; Mercury keeps its co-tenants)
    expect(SEVEN_PLANET_IDS.some((p) => m.context.nature(p))).toBe(false)
    // the Moon's own pakṣa value: constant under alwaysBenefic (the default), her nature under byNature
    expect([m.context.moonPaksha('alwaysBenefic'), m.context.moonPaksha('byNature'), m.context.moonPaksha(undefined)]).toEqual([false, false, false])
    const moonOpen = strengthMarks({ indeterminate: ['natures.Mo'] })
    expect([moonOpen.context.moonPaksha('alwaysBenefic'), moonOpen.context.moonPaksha('byNature'), moonOpen.context.moonPaksha('ramanAshtami')]).toEqual([false, true, false])
    // a war is marked by either party's Yuddha key
    const war = strengthMarks({ indeterminate: ['strength.shadbala.yuddha.Ma', 'strength.shadbala.yuddha'] })
    expect([war.context.yuddha('Ju', 'Ma'), war.context.yuddha('Ma', 'Ju'), war.context.yuddha('Ve', 'Me')]).toEqual([true, true, false])
    // the birth's part of the day or night by either row that reads it: Tribhāga (its third) or Natonnata (its class)
    expect(['strength.shadbala.tribhaga', 'strength.shadbala.natonnata', 'strength.shadbala.natonnata.Mo', 'strength.shadbala.hora'].map((k) => strengthMarks({ indeterminate: [k] }).context.birth)).toEqual([true, true, false, false])
  })

  it('reads a key for itself only: a graha’s own key marks nothing beside it, and a known time marks nothing', () => {
    const one = strengthMarks({ indeterminate: ['strength', 'strength.shadbala.vara.Sa', 'strength.shadbala.saptavargaja.D2.Su'] })
    expect([one.component('vara', 'Sa'), one.component('vara', 'Su'), one.context.vara, one.saptavargaja('D2', 'Su'), one.saptavargaja('D9', 'Su'), one.component('saptavargaja', 'Su')]).toEqual([true, false, false, true, false, false])
    // the record's key alone moves no value
    expect([one.total('Su'), one.rank, one.ishtaKashta('Su'), one.context.birth]).toEqual([false, false, false, false])
    const known = strengthMarks({ indeterminate: undefined })
    expect([known.total('Su'), known.rank, known.context.birth, known.component('sthana', 'Su')]).toEqual([false, false, false, false])
  })

  type El = ReturnType<typeof createElement>
  const STRENGTH_VIEW = '../../src/renderer/src/views/Strength' + '.tsx'
  const STATE = '../../src/renderer/src/state' + '.tsx'
  const html = async (chart: ChartResult): Promise<string> => {
    const { Strength } = (await import(/* @vite-ignore */ STRENGTH_VIEW)) as { Strength: (p: { chart: ChartResult }) => El }
    const { AppProvider } = (await import(/* @vite-ignore */ STATE)) as { AppProvider: (p: { api: JyotishApi; mock: boolean; initialSettings: unknown; children: El }) => El }
    return renderToStaticMarkup(createElement(AppProvider, { api: {} as JyotishApi, mock: true, initialSettings: { calc: DEFAULT_CALC_SETTINGS, display: DEFAULT_DISPLAY_SETTINGS }, children: createElement(Strength, { chart }) }))
  }
  const MARK = 'class="st-varies vy"'
  const section = (h: string, cls: string): string => {
    const at = h.indexOf(`<section class="panel ${cls}"`)
    return at < 0 ? '' : h.slice(at, h.indexOf('</section>', at))
  }
  /** Per body row: the row head's text and each value cell's mark. */
  const rowsOf = (sec: string): { head: string; marked: boolean[] }[] =>
    sec
      .slice(sec.indexOf('<tbody>'))
      .split('<tr')
      .slice(1)
      .map((tr) => ({ head: (/<th[^>]*>(.*?)<\/th>/.exec(tr)?.[1] ?? '').replace(/<[^>]+>/g, ''), marked: tr.split(/<td[\s>]/).slice(1).map((td) => td.includes(MARK)) }))
  const tagOf = (sec: string): string | null => /<span class="tag varies" title="([^"]*)"/.exec(sec)?.[1] ?? null

  it('draws the Components card so: every moving value marked in its cell, the Naisargika and Required rows plain, the tag over the marks', async () => {
    const comp = section(await html(unk), 'st-comp')
    const rows = rowsOf(comp)
    expect(rows.map((r) => r.head)).toEqual(['Sthāna bala', 'Dig bala', 'Kāla bala', 'Ceṣṭā bala', 'Naisargika bala', 'Dṛk bala', 'Total', 'Required'])
    for (const r of rows) expect(r.marked, r.head).toEqual(SEVEN_PLANET_IDS.map(() => !/^(Naisargika bala|Required)$/.test(r.head)))
    // the one sentence of the Jaimini, Strength and Aṣṭakavarga card heads (W17; Strength had its own)
    expect(tagOf(comp)).toBe('The birth time is unknown. Values with a dotted underline are the working chart’s, and they change with the birth time; the others hold all day.')
  })

  it('marks Iṣṭa and Kaṣṭa per graha, the Kāla context’s birth part, Vāra and Horā lords and Ahargaṇa, and nothing on a known time', async () => {
    const h = await html(unk)
    const ik = section(h, 'st-ik')
    expect(rowsOf(ik).map((r) => r.marked)).toEqual(SEVEN_PLANET_IDS.map(() => [false, true, false, true]))
    expect(ik.match(/<td class="is-varies">/g)?.length).toBe(14)
    expect(tagOf(ik)).not.toBeNull()
    const ctx = section(h, 'st-ctx')
    const kv = ctx
      .split('<div class="kv"')
      .slice(1)
      .map((x) => [(/<dt>(.*?)<\/dt>/.exec(x)?.[1] ?? '').replace(/<[^>]+>/g, ''), x.includes(MARK)] as const)
    // the Ahargaṇa by its own key `strength.ahargana`, which the engine lists: the local mean date turns at 00:08:53 IST
    // on this day, 714,404,152,474 before and …475 after (it was asked of ENGINE and stayed plain until then)
    expect(keys.has('strength.ahargana')).toBe(true)
    expect(Object.fromEntries(kv)).toEqual({ Birth: true, 'Abda lord': false, 'Māsa lord': false, 'Vāra lord': true, 'Horā lord': true, Natures: false, 'Candra pakṣa': false, Ahargaṇa: true })
    expect(tagOf(ctx)).not.toBeNull()
    // the count takes the mark, its title and the varies words; the words after it stay plain
    const ah = ctx.split('<div class="kv"').find((x) => (/<dt>(.*?)<\/dt>/.exec(x)?.[1] ?? '').replace(/<[^>]+>/g, '') === 'Ahargaṇa') ?? ''
    expect(ah).toContain(`<span class="st-varies vy" title="${VARIES_TITLE}"><span class="num">714,404,152,475</span><span class="visually-hidden">, varies with birth time</span></span> <span class="t3">days from creation, elapsed</span>`)
    expect(strengthMarks({ indeterminate: ['strength.ahargana'] }).context).toMatchObject({ ahargana: true, birth: false, abda: false, masa: false })
    // the Ṣaḍbala card: each total, ratio and rank marked, the requirement never
    const sb = rowsOf(section(h, 'st-sb'))
    expect(sb.map((r) => r.marked)).toEqual(SEVEN_PLANET_IDS.map(() => [false, true, false, true, true]))
    const known = await html(chennai(1980, 3, 15, 6, 45))
    expect([known.includes(MARK), known.includes('class="tag varies"')]).toEqual([false, false])
  })

  it('titles every mark with the shared unknown-time title, after the host’s own words where it has them (W16)', async () => {
    // QA (Wave 2A residue): the marks drew the dotted rule with no title, so a marked total, component, Iṣṭa, lord,
    // Ahargaṇa, Bhāva bala figure or Viṃśopaka score gave no tooltip, or a rank's alone
    const h = await html(unk)
    const unescape = (x: string): string => x.replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')
    const marks = [...h.matchAll(/<span class="st-varies vy"(?: title="([^"]*)")?>/g)].map((x) => (x[1] === undefined ? null : unescape(x[1])))
    expect(marks.length).toBeGreaterThan(100)
    expect(marks.filter((t) => t === null || !t.endsWith(VARIES_TITLE))).toEqual([])
    // a host's own title comes first: a rank's tie, a Bhāva's sign, a score and its grade, a state
    expect(marks.filter((t) => t !== VARIES_TITLE).every((t) => t?.endsWith(`. ${VARIES_TITLE}`))).toBe(true)
    expect(marks.some((t) => t?.startsWith('Bhāva 1: '))).toBe(true)
    // The Viṃśopaka scores take ruling C7's form, never a score under the varies mark: an open score prints VA2's day
    // range titled with it (`st-rng`), a held one plain with no mark, one with no day range `undetermined` in the shared
    // mark with its own title; the bar's wrapper keeps the host's words first (`Saptavarga: <the score>, <grades>`)
    const vs = section(h, 'st-vs')
    expect(vs).not.toBe('')
    expect(vs).not.toContain(MARK)
    const vr = variesOf(unk)
    const grahas = PLANET_IDS.filter((p) => unk.vargas.vimshopaka.saptavarga[p])
    const trs = vs.slice(vs.indexOf('<tbody>')).split('<tr').slice(1)
    expect(trs).toHaveLength(grahas.length)
    const seen = { range: 0, held: 0, none: 0 }
    grahas.forEach((p, i) => {
      // the row's cells in the scheme order Ṣaḍvarga, Saptavarga, Daśavarga, Ṣoḍaśavarga
      const td = trs[i]?.split(/<td[\s>]/)[2] ?? ''
      const title = unescape(/<span class="vb" title="([^"]*)"/.exec(td)?.[1] ?? '')
      const sd = vimshopakaDay(unk, 'saptavarga', p, vr)!.score
      if (sd === null) {
        seen.none++
        expect(title, p).toMatch(/^Saptavarga: undetermined, /)
        expect(td, p).toContain(`<span class="st-undet vy" title="${UNDETERMINED_TITLE}">undetermined</span>`)
      } else if (sd.lo === sd.hi) {
        seen.held++
        expect(title, p).toMatch(new RegExp(`^Saptavarga: ${truncFixed(sd.lo, 2)} of 20, `))
        expect([td.includes('st-rng'), td.includes('st-undet')], p).toEqual([false, false])
      } else {
        seen.range++
        expect(title, p).toMatch(new RegExp(`^Saptavarga: ${truncFixed(sd.lo, 2)} to ${truncFixed(sd.hi, 2)} of 20 over the birth day, `))
        expect(td, p).toContain(`<span class="st-rng" title="${scoreRangeTitle(sd)}">${scoreDayText(sd)}<span class="visually-hidden"> over the birth day</span></span>`)
      }
    })
    // the chart has open and held Saptavarga scores (W8's test: Su and Ve hold all day)
    expect([seen.range > 0, seen.held > 0]).toEqual([true, true])
    // a lord's name inside a mark keeps its own tooltip, so it carries the title too; an unmarked lord's does not
    const ctx = section(h, 'st-ctx')
    for (const kv of ctx.split('<div class="kv"').slice(1)) {
      const k = (/<dt>(.*?)<\/dt>/.exec(kv)?.[1] ?? '').replace(/<[^>]+>/g, '')
      const refs = [...kv.matchAll(/<span class="gref" title="([^"]*)"/g)].map((x) => unescape(x[1] ?? ''))
      for (const t of refs) expect(t.endsWith(`. ${VARIES_TITLE}`), `${k}: ${t}`).toBe(kv.includes(MARK))
    }
  })

  it('SCOPE C143, C151: every title in a marked Ṣaḍbala or Bhāva bala row but the graha button’s ends in the unknown-time title, the bars’ included, and no marked ratio says a verdict', async () => {
    // detail-QA round 1: the bars' titles gave the noon parts and total (`total 6.53 of 6.50 required`) as plain fact,
    // a Bhāva bala row head's title named the noon sign plainly, and a marked ratio told a screen reader `below the
    // required minimum` (Candra and Maṅgala meet it at some hour of this day)
    const unescape = (x: string): string => x.replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')
    const VERDICT = /meets the required minimum|below the required minimum/
    /** Per body row of a bars table: every title but the graha button's (a graha's name, which no birth time changes: SCOPE C151 amends C143 so), the bar's title, and the ratio cell (the fifth cell) as markup. */
    const rows = (sec: string): { titles: string[]; bar: string | null; ratio: string }[] =>
      sec
        .slice(sec.indexOf('<tbody>'))
        .split('<tr')
        .slice(1)
        .map((tr) => ({
          titles: [...tr.matchAll(/<(\w+)([^>]*?) title="([^"]*)"/g)].filter((x) => !/class="st-g"/.test(x[2] ?? '')).map((x) => unescape(x[3] ?? '')),
          bar: /<span class="sbar"[^>]* title="([^"]*)"/.exec(tr)?.[1] ?? null,
          ratio: tr.split(/<td[\s>]/)[4] ?? '',
        }))
    const h = await html(unk)
    const sb = rows(section(h, 'st-sb'))
    expect(sb).toHaveLength(7)
    sb.forEach((r, i) => {
      const p = SEVEN_PLANET_IDS[i]!
      // every Ṣaḍbala row is marked on this chart (each total is listed), so each of its titles ends in the mark's
      expect(m.total(p), p).toBe(true)
      expect(r.bar, p).not.toBeNull()
      expect(r.titles.length, p).toBeGreaterThanOrEqual(3)
      expect(r.titles.filter((t) => !t.endsWith(` ${VARIES_TITLE}`) && t !== VARIES_TITLE), p).toEqual([])
      expect(unescape(r.bar ?? '').startsWith(`${['Sūrya', 'Candra', 'Maṅgala', 'Budha', 'Guru', 'Śukra', 'Śani'][i]}: Sthāna `), p).toBe(true)
      expect(VERDICT.test(r.ratio), `${p}: ${r.ratio}`).toBe(false)
    })
    const bb = rows(section(h, 'st-bb'))
    expect([keys.has('strength'), bb.length]).toEqual([true, 12])
    bb.forEach((r, i) => {
      expect(r.bar, `bhāva ${i + 1}`).not.toBeNull()
      expect(r.titles.length, `bhāva ${i + 1}`).toBeGreaterThanOrEqual(4)
      expect(r.titles.filter((t) => !t.endsWith(` ${VARIES_TITLE}`) && t !== VARIES_TITLE), `bhāva ${i + 1}`).toEqual([])
    })
    // a known time: the same titles plain, and each ratio says its verdict once
    const known = await html(chennai(1980, 3, 15, 6, 45))
    const ksb = rows(section(known, 'st-sb'))
    const kbb = rows(section(known, 'st-bb'))
    expect([...ksb, ...kbb].flatMap((r) => r.titles).filter((t) => t.includes(VARIES_TITLE))).toEqual([])
    expect(ksb.map((r) => r.ratio.match(new RegExp(VERDICT.source, 'g'))?.length ?? 0)).toEqual(SEVEN_PLANET_IDS.map(() => 1))
  })

  it('SCOPE C151: the Viṃśopaka bala panel names the UNVERIFIED rules in force with their Badges under its head, as the Vargas table’s note does; none under the defaults', async () => {
    // detail-QA round 1: under all three settings the panel printed the Moon's Saptavarga score 6.52 (8.10 under the
    // defaults), and under the dignity mode alone its Ṣoḍaśavarga score 6.12 (7.75), with no rule and no Badge on it
    const unescape = (x: string): string => x.replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')
    const flat = (x: string): string => unescape(x.replace(/<[^>]+>/g, ''))
    const input = { name: 'x', dateTime: { year: 1980, month: 3, day: 15, hour: 6, minute: 45, second: 0 }, place: CHENNAI, timeMode: 'zone' } satisfies ChartInput
    const base = mergeCalcSettings({})
    const under = (vim: Partial<CalcSettings['vargas']['vimshopaka']>): ChartResult => computeChart(input, { ...base, vargas: { ...base.vargas, vimshopaka: { ...base.vargas.vimshopaka, ...vim } } })
    const read = async (c: ChartResult) => {
      const vs = section(await html(c), 'st-vs')
      const line = /<p class="h-note st-vs-rules">(.*?)<\/p>/.exec(vs)
      const moon = vs.slice(vs.indexOf('<tbody>')).split('<tr').slice(1)[1] ?? ''
      return {
        line: line ? flat(line[1]!) : null,
        // under the head, before the table
        placed: line !== null && vs.indexOf('</header>') < (line.index ?? -1) && (line.index ?? -1) < vs.indexOf('<table'),
        items: line ? [...line[1]!.matchAll(/<span class="vg-rule" title="([^"]*)">(.*?)<span class="badge badge-unverified">Unverified<\/span><\/span>/g)].map((m) => ({ title: unescape(m[1]!), words: flat(m[2]!) })) : [],
        // the Moon's figures in the scheme order Ṣaḍvarga, Saptavarga, Daśavarga, Ṣoḍaśavarga
        moon: [...moon.matchAll(/<span class="v">(.*?)<\/span><\/span>/g)].map((m) => flat(m[1]!)),
      }
    }
    const dignity = await read(under({ dignityMode: 'exaltMtOwnFull' }))
    const all = await read(under({ dignityMode: 'exaltMtOwnFull', saptavargaWeights: 'chapter6Order', horaSpecial: true }))
    const plain = await read(chennai(1980, 3, 15, 6, 45))
    for (const [name, r, words] of [
      ['the dignity mode alone', dignity, ['exalted, mūlatrikoṇa or own: full']],
      ['all three', all, ['Saptavarga weights BPHS ch. 6 order', 'exalted, mūlatrikoṇa or own: full', 'special horā']],
    ] as const) {
      expect(r.line, name).toBe(`Rules in force: ${words.map((w) => `${w} Unverified`).join(' · ')}.`)
      expect(r.placed, name).toBe(true)
      // each item its words, a word space and the shared Badge, the two titled with why (the Vargas view's items)
      expect(r.items.map((i) => i.words), name).toEqual(words.map((w) => `${w} `))
      expect(r.items.every((i) => i.title.startsWith('Unverified')), name).toBe(true)
    }
    expect([plain.line, plain.items]).toEqual([null, []])
    // the scores the line explains: the Moon's Saptavarga and Ṣoḍaśavarga as each setting prints them
    expect([plain.moon[1], plain.moon[3]]).toEqual(['8.10', '7.75'])
    expect([dignity.moon[3], all.moon[1]]).toEqual(['6.12', '6.52'])
  })
})

describe('the reason Ṣaḍbala is not computed (U6.md §2.3)', () => {
  const TROMSO = { name: 'Tromsø', lat: 69.6492, lon: 18.9553, elevation: 10, tz: 'Europe/Oslo' }
  const polar = computeChart({ name: 'x', dateTime: { year: 1990, month: 12, day: 15, hour: 12, minute: 0, second: 0 }, place: TROMSO, timeMode: 'zone' } satisfies ChartInput, mergeCalcSettings({}))

  it('gives the engine’s own SUNRISE_POLAR sentence for the polar night, in the display spelling', () => {
    expect(polar.strength.shadbala).toBeNull()
    const own = polar.warnings.filter((w) => w.code === 'SUNRISE_POLAR' && w.source.startsWith('strength §B3.0'))
    expect(own).toHaveLength(1)
    const text = shadbalaNotComputedReason(polar.warnings)
    expect(text).toMatch(/^Ṣaḍbala and Bhāva bala are not computed: this Vedic day has no sunrise at this place \(.+\)\.$/)
    expect(text).not.toMatch(/\b(Shadbala|Bhava)\b/)
  })

  it('keeps that reason when the engine writes the names in IAST (QA round 2 asks it to), and when its source moves', () => {
    const iast = polar.warnings.map((w) => ({ ...w, message: w.message.replace(/\bShadbala\b/g, 'Ṣaḍbala').replace(/\bBhava bala\b/g, 'Bhāva bala') }))
    expect(shadbalaNotComputedReason(iast)).toBe(shadbalaNotComputedReason(polar.warnings))
    const moved = iast.map((w) => ({ ...w, source: w.source.startsWith('strength') ? 'strength §B3.0a' : w.source }))
    expect(shadbalaNotComputedReason(moved)).toBe(shadbalaNotComputedReason(polar.warnings))
  })

  it('never takes the special lagnas’ or the upagrahas’ SUNRISE_POLAR, and says so plainly when there is no reason', () => {
    const others = polar.warnings.filter((w) => w.code === 'SUNRISE_POLAR' && !w.source.startsWith('strength'))
    expect(others.length).toBeGreaterThan(0)
    expect(shadbalaNotComputedReason(others)).toBe('Ṣaḍbala and Bhāva bala are not computed for this chart.')
  })

  it('reads a refused rule in either spelling', () => {
    const refused = { code: 'UNVERIFIED_RULE' as const, message: 'Shadbala not computed: the motion-state Ceṣṭā method is reserved', source: 'strength §B4, §B11' }
    expect(shadbalaNotComputedReason([refused])).toBe('Ṣaḍbala not computed: the motion-state Ceṣṭā method is reserved')
    expect(shadbalaNotComputedReason([{ ...refused, message: 'Ṣaḍbala not computed: the motion-state Ceṣṭā method is reserved' }])).toBe('Ṣaḍbala not computed: the motion-state Ceṣṭā method is reserved')
  })
})
