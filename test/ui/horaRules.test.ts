/**
 * The horā tile's rules (model/horaRules; w2r #12, #25, #26): placed as chartScene places a chart's, on the device grid,
 * dotted ones whole dashes, and the ring 2.5 px round the token's whole ink. The vectors are worked by hand from the
 * chart's constants (layout LL_Y 2.5, LL_W 1.5, HANG_DESC 0.28, RULE_INK_CLEAR 1.25; chartScene VU_Y 1.5, MU_SUP_Y 2.5,
 * DOT_RULE 1 / 1.5, LL_DOTS 1.5 / 1.5) and a stand-in face (ink 0.5 px sidebearings, 0.74 em above, 0.01 em below or
 * 0.28 em for a hanging glyph; advance 0.6 em a letter).
 */
import { describe, expect, it } from 'vitest'
import { DOT_RULE, hangsBelow, LL_DOTS, type InkOf } from '../../src/renderer/src/model/chartScene'
import { horaRules, ringBox, ruleInFrame, type HoraRule, type HoraTokLayout } from '../../src/renderer/src/model/horaRules'
import type { TextWidth } from '../../src/renderer/src/model/layout'

const ink: InkOf = (text, size) => ({ lsb: 0.5, rsb: 0.5, top: 0.74 * size, foot: (hangsBelow(text) ? 0.28 : 0.01) * size })
const tw: TextWidth = (text, size, _w, ls = 0) => 0.6 * size * [...text].length + ls * [...text].length
const opts = (dpr: number, lagnaVaries = false, superscript = false) => ({ lagnaVaries, superscript, dpr, tw, ink, mkTw: tw, mkInk: ink })

function tok(p: Partial<HoraTokLayout> & Pick<HoraTokLayout, 'id'>): HoraTokLayout {
  return { x: 10.2, wa: 12.3, base: 100.3, abbr: 'Su', size: 10, weight: 600, hang: false, ll: false, varies: false, mk: null, arrow: null, ...p }
}

const near = (a: number, b: number): boolean => Math.abs(a - b) < 1e-9

describe('horā rules: placed as the charts place them', () => {
  it("the Lagna lord's rule: 1.5 px centred LL_Y under the snapped baseline, solid over the advance, on the device grid", () => {
    // DPR 2: baseline 100.3 → 100.5; centre 103.0 snapped for a 3-device-px stroke → 103.25, its foot 104.0 (base + 3.5)
    const g = horaRules([tok({ id: 'Su', ll: true })], opts(2)).get('Su')
    expect(g?.rules).toEqual([{ cls: 'll', x1: 10, x2: 22.5, y: 103.25, w: 1.5, dash: null } satisfies HoraRule])
    // the ink: the glyphs (10.7 … 22.0, 93.1 … 100.6) and the rule (10 … 22.5, to 104.0)
    expect(g?.ink.x0).toBeCloseTo(10, 9)
    expect(g?.ink.x1).toBeCloseTo(22.5, 9)
    expect(g?.ink.y0).toBeCloseTo(93.1, 9)
    expect(g?.ink.y1).toBeCloseTo(104, 9)
  })

  it("an open lagna dots its lord's rule: whole LL_DOTS dashes centred under the ink, started on the device grid", () => {
    // ink 10.7 … 22.0 (11.3 px): k = round((11.3 − 1.5) / 3) = 3, 10.5 px; centred start 11.1, on the grid 11.0
    const g = horaRules([tok({ id: 'Su', ll: true })], opts(2, true)).get('Su')
    expect(g?.rules).toEqual([{ cls: 'll vy', x1: 11, x2: 21.5, y: 103.25, w: 1.5, dash: LL_DOTS } satisfies HoraRule])
  })

  it('an open sign: the 1 px dotted underline inside the glyph foot (VU_Y), or in the row slot a hanging neighbour takes', () => {
    // DPR 1, alone: VU_Y 1.5 under the baseline 70 → 71.5 (an odd 1 px stroke centred on a half pixel)
    const alone = horaRules([tok({ id: 'Ma', abbr: 'Ma', base: 70, varies: true })], opts(1)).get('Ma')
    expect(alone?.rules.map((r) => [r.cls, r.y, r.w])).toEqual([['vu', 71.5, 1]])
    // beside गु (its u sign hangs): the row's slot 0.28·10 + 1.25 + 0.75 = 4.8 → 54.8 → 54.5 for both underlines
    const row = horaRules(
      [tok({ id: 'Ju', abbr: 'गु', base: 50, hang: true, varies: true }), tok({ id: 'Ma', abbr: 'Ma', x: 30, base: 50, varies: true })],
      opts(1),
    )
    expect(row.get('Ju')?.rules.map((r) => r.y)).toEqual([54.5])
    expect(row.get('Ma')?.rules.map((r) => r.y)).toEqual([54.5])
  })

  it("an open R on a fixed sign: whole dashes under the letter's ink, MU_SUP_Y under a superscript run's own baseline", () => {
    // run at 30 … 36.5 (6 px of letter, 0.5 tracking): letter ink 30.5 … 35.5, room 30 … 36; k = round(4 / 2.5) = 2, 6 px
    // from 30; its baseline 95.2 → 95.0, the rule 97.5 (an even 2-device-px stroke on a whole one)
    const mk = { x: 30, w: 6.5, base: 95.2, size: 10, ls: 0.5, text: 'R', parts: [{ text: 'R', vy: true }] }
    const g = horaRules([tok({ id: 'Sa', abbr: 'Sa', x: 18, wa: 12, mk })], opts(2, false, true)).get('Sa')
    expect(g?.rules).toEqual([{ cls: 'mu', x1: 30, x2: 36, y: 97.5, w: 1, dash: DOT_RULE } satisfies HoraRule])
    // a token whose sign is open draws no mark rule: its own underline says it
    const open = horaRules([tok({ id: 'Sa', abbr: 'Sa', x: 18, wa: 12, mk, varies: true })], opts(2, false, true)).get('Sa')
    expect(open?.rules.map((r) => r.cls)).toEqual(['vu'])
  })

  it('every dotted rule is whole dashes, its start on the device grid wherever the room allows', () => {
    let grid = 0
    for (const dpr of [1, 2]) {
      for (let i = 0; i < 200; i += 1) {
        const x = 5 + ((i * 7.31) % 40)
        const wa = 8 + ((i * 3.17) % 14)
        const g = horaRules([tok({ id: 'T', x, wa, base: 40 + (i % 9) * 0.37, ll: i % 3 === 0, varies: i % 2 === 0 })], opts(dpr, i % 5 === 0))
        for (const r of g.get('T')?.rules ?? []) {
          if (!r.dash) continue
          const p = r.dash.dash + r.dash.gap
          const k = (r.x2 - r.x1 - r.dash.dash) / p
          expect(k).toBeGreaterThanOrEqual(1 - 1e-9)
          expect(near(k, Math.round(k))).toBe(true)
          // on the grid where a start on the grid leaves the rule inside the advance (chartScene `wholeDashes`)
          const len = r.x2 - r.x1
          if (Math.ceil(x * dpr - 1e-9) / dpr <= Math.floor((x + wa - len) * dpr + 1e-9) / dpr + 1e-9) {
            grid += 1
            expect(near(r.x1 * dpr, Math.round(r.x1 * dpr))).toBe(true)
          }
          // under the token's advance, never under a neighbour
          expect(r.x1).toBeGreaterThanOrEqual(x - 1e-9)
          expect(r.x2).toBeLessThanOrEqual(x + wa + 1e-9)
        }
      }
    }
    expect(grid).toBeGreaterThan(150)
  })
})

/**
 * Wave 2A residue (QA): each token's rules were drawn in a 1 × 1 SVG at the token's own fractional origin; the browser
 * paints an SVG's content from its origin snapped to the device grid, so a rule placed on the grid in the page was drawn
 * half a device pixel off it (every dot blurred: a fringe row above and below, 3 × 3 device px dots at DPR 2). The rules
 * are placed in the figure's one SVG from its origin as painted: where the painted line lands in the page (that snapped
 * origin plus the line's place in the SVG) is the rule placed in the page, on the device grid, whatever the origin.
 */
describe('horā rules in the figure’s SVG: placed from its origin as painted', () => {
  it('a rule on the device grid in the page is drawn on it from an SVG laid out anywhere', () => {
    for (const dpr of [1, 2, 3]) {
      const snap = (v: number): number => Math.round(v * dpr) / dpr
      const page = horaRules([tok({ id: 'Su', x: 31.37, base: 212.61, ll: true, varies: true })], opts(dpr, true)).get('Su')?.rules ?? []
      expect(page.length).toBeGreaterThan(0)
      for (let i = 0; i < 64; i += 1) {
        // layout origins over a device pixel's every 1/64 (Chromium's layout unit), in x and y
        const origin = { x: 300 + i / 64 / dpr * 1.37, y: 80 + ((i * 29) % 64) / 64 / dpr }
        for (const r of page) {
          const f = ruleInFrame(r, origin, dpr)
          // painted: the SVG's origin snapped, plus the line's place in its frame
          expect(snap(origin.x) + f.x1).toBeCloseTo(r.x1, 9)
          expect(snap(origin.x) + f.x2).toBeCloseTo(r.x2, 9)
          expect(snap(origin.y) + f.y).toBeCloseTo(r.y, 9)
          // in the SVG's frame too, the line is on the grid (the stroke's edges whole device pixels)
          expect(near(f.x1 * dpr, Math.round(f.x1 * dpr))).toBe(true)
          expect(near((f.y - r.w / 2) * dpr, Math.round((f.y - r.w / 2) * dpr)) || r.w * dpr !== Math.round(r.w * dpr)).toBe(true)
        }
      }
    }
  })

  it('the old placement, from the layout origin, was off the grid by the origin’s fraction (the QA’s blur)', () => {
    const r = horaRules([tok({ id: 'Su', ll: true, varies: true })], opts(2, true)).get('Su')?.rules[0]
    expect(r).toBeDefined()
    const origin = { x: 40.25, y: 61.75 }
    // placed from the layout origin and painted from the snapped one: a quarter px (half a device px) off
    const painted = Math.round(origin.y * 2) / 2 + ((r?.y ?? 0) - origin.y)
    expect(Math.abs(painted - (r?.y ?? 0))).toBeCloseTo(0.25, 9)
    // placed from the painted origin: exact
    expect(Math.round(origin.y * 2) / 2 + ruleInFrame(r as HoraRule, origin, 2).y).toBeCloseTo(r?.y ?? NaN, 9)
  })
})

describe('horā ring: 1 px round the whole ink', () => {
  it('its outer edges 2.5 px past the ink, each on the device grid', () => {
    // the ink of the Lagna lord above: 10 … 22.5 × 93.1 … 104.0 → 7.5 … 25 × 90.5 … 106.5 at DPR 2
    expect(ringBox({ x0: 10, y0: 93.1, x1: 22.5, y1: 104 }, 2)).toEqual({ x0: 7.5, y0: 90.5, x1: 25, y1: 106.5 })
  })

  it("holds the arrow and the raised run, as the token's ink", () => {
    // arrow drawing at 24 … 30 (ARROW_W 6), foot on the baseline 100.5: centre 27, ink 27 ± 2.95 and 100.5 − 7.2 − 0.65
    const g = horaRules([tok({ id: 'Ju', abbr: 'Ju', arrow: { x: 24, foot: 100.5, ab: 10, lo: 22.5, hi: 30, varies: false } })], opts(2)).get('Ju')
    expect(g?.ink.x1).toBeCloseTo(29.95, 9)
    expect(g?.ink.y0).toBeCloseTo(Math.min(100.5 - 7.4, 100.5 - 7.2 - 0.65), 9)
  })
})
