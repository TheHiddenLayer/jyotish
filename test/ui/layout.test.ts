/**
 * The deterministic token packer (model/layout.ts, DESIGN.md §4.3–§4.5): token widths, the extra pitch for the lagna-lord
 * rule (lower under a hanging glyph) and a superscript, a layout the selection never changes, band intervals against the cell and its furniture, the balanced / greedy distribution, the
 * ladder order (numeral gap outermost, then token gap, then detail), the protected last-resort chip, and the transit
 * stack (display §9.4). Metrics are the injected 0.6·f·codepoints rule, so every number here is exact.
 */
import { describe, expect, it } from 'vitest'
import type { Poly } from '../../src/renderer/src/model/geometry'
import {
  ARROW_W,
  BASE_K,
  bandInterval,
  DENSE_GAP,
  distribute,
  gapAfter,
  HANG_DESC,
  inkFoot,
  inkTop,
  inkTopPx,
  LINE_CLEAR,
  LL_W,
  LL_Y,
  llExtra,
  markerAdvance,
  MK_LEAD_BASE,
  MK_LEAD_SUP,
  MK_GAP,
  MK_LS,
  pack,
  packStack,
  rowExtra,
  RULE_INK_CLEAR,
  ruleOffset,
  ruleY,
  SEP_CLEAR,
  SEP_RULE_CLEAR,
  SEP_W,
  SUP_CAP,
  SUP_RISE,
  supExtra,
  supInkTop,
  testTextWidth,
  tokenWidth,
  type Detail,
  type PackClass,
  type PackLogEntry,
  type PackRegion,
  type PackToken,
} from '../../src/renderer/src/model/layout'

/** Size class M at DPR 2 (DESIGN §4.1, D26 floors already applied): a superscript marker 1 px after the abbreviation. */
const M: PackClass = { ab: 12, dg: 10, mk: 9, mkLs: MK_LS, mkLead: MK_LEAD_SUP, sec: 10.2, chip: 11, row: 15, gap: 6, minGap: 4, details: ['deg', 'none'], snapPad: 0.25 }
/** Size class XS at DPR 2: markers on the baseline with no lead, tracked like the superscript, MK_GAP after the run. */
const XS: PackClass = { ab: 10, dg: 0, mk: 9, mkLs: MK_LS, mkLead: MK_LEAD_BASE, mkGap: MK_GAP, sec: 9, chip: 9, row: 12, gap: 4, minGap: 3, details: ['none'], snapPad: 0.25 }
const S: PackClass = { ...XS, ab: 11, row: 13, gap: 5, minGap: 3 }

function tok(id: string, o: Partial<PackToken> & { deg?: number } = {}): PackToken {
  const deg = o.deg ?? 12
  return {
    id,
    abbr: id,
    mk: '',
    arrow: null,
    degText: (d: Detail) => (d === 'deg' ? `${deg}°` : d === 'dm' ? `${deg}°00′` : ''),
    kind: 'natal',
    as: id === 'As',
    ll: false,
    sel: false,
    ...o,
  }
}

/** A w × h rectangle at (x, y) as a region with its anchor at the centre. */
function rect(x: number, y: number, w: number, h: number, more: Partial<PackRegion> = {}): PackRegion {
  const poly: Poly = [
    [x, y],
    [x + w, y],
    [x + w, y + h],
    [x, y + h],
  ]
  return { poly, anchor: [x + w / 2, y + h / 2], inset: 0, ymin: y, ymax: y + h, avoid: [], agaps: [2], ...more }
}

describe('token width w(t) (DESIGN §4.3)', () => {
  it('abbreviation, marker with its tracking, arrow, degree; the focus adds nothing (the pill is an overlay)', () => {
    const tw = testTextWidth
    expect(tokenWidth(tok('Su'), M, 'none', tw)).toBeCloseTo(0.6 * 12 * 2, 10)
    expect(tokenWidth(tok('Su', { sel: true }), M, 'none', tw)).toBeCloseTo(14.4, 10)
    expect(tokenWidth(tok('Su', { sel: true }), XS, 'none', tw)).toBe(tokenWidth(tok('Su'), XS, 'none', tw))
    // the marker: its lead, then its glyphs with the tracking between them; the run's trailing MK_LS is not ink and is
    // not counted (it is what let CHART1 D1 North house 2 at s = 324 back into the reference's two rows)
    expect(tokenWidth(tok('Ju', { mk: 'R' }), M, 'none', tw)).toBeCloseTo(14.4 + 1 + 0.6 * 9, 10)
    expect(tokenWidth(tok('Ve', { mk: 'RC' }), M, 'none', tw)).toBeCloseTo(14.4 + 1 + 0.6 * 9 * 2 + MK_LS, 10)
    // XS / S: the baseline run is the token's suffix, no lead (issue U2-qa1-5)
    expect(tokenWidth(tok('Ju', { mk: 'R' }), XS, 'none', tw)).toBeCloseTo(12 + 0.6 * 9, 10)
    expect(markerAdvance('C', XS, tw)).toBeCloseTo(MK_LEAD_BASE + 0.6 * 9, 10)
    expect([MK_LEAD_SUP, MK_LEAD_BASE, MK_LS, MK_GAP]).toEqual([1, 0, 0.6, 4])
    expect(tokenWidth(tok('Sa', { arrow: 'down' }), M, 'none', tw)).toBeCloseTo(14.4 + 1.5 + ARROW_W, 10)
    expect(tokenWidth(tok('Mo', { deg: 7 }), M, 'deg', tw)).toBeCloseTo(14.4 + 2.5 + 0.6 * 10 * 2, 10)
    // XS draws no degrees (dg 0) whatever the ladder asks for
    expect(tokenWidth(tok('Mo'), XS, 'deg', tw)).toBeCloseTo(12, 10)
    // transit 500 ab, secondary 500 sec, chip "+n" at the chip size + 8
    expect(tokenWidth(tok('tSu', { kind: 'transit' }), M, 'none', tw)).toBeCloseTo(0.6 * 12 * 3, 10)
    // a secondary point carries no degree (chartScene gives it an empty degText)
    expect(tokenWidth(tok('AL', { kind: 'secondary', degText: () => '' }), M, 'deg', tw)).toBeCloseTo(0.6 * 10.2 * 2, 10)
    expect(tokenWidth(tok('+3', { kind: 'more' }), M, 'none', tw)).toBeCloseTo(0.6 * 11 * 2 + 8, 10)
  })
})

describe('extra pitch and ink (DESIGN §4.4, §4.5)', () => {
  it('the selection reserves nothing: a focused token packs exactly as it does unfocused (issue U2-qa1-12)', () => {
    const plain = [tok('As'), tok('Su'), tok('Mo'), tok('Ma', { mk: 'R' }), tok('Ve', { ll: true })]
    const sel = plain.map((t) => (t.id === 'Mo' ? { ...t, sel: true } : t))
    for (const z of [XS, S, M]) {
      expect(rowExtra(sel, z)).toBe(rowExtra(plain, z))
      // every geometry that draws all five; where a cell must fold, the focus only keeps its graha out of the chip.
      // Updated (issue U2-f2-2: a row's ink now stays inside the region's level lines, as verify() holds every box): at
      // 80 × 30 and 60 × 30, M's two 15 px rows filled the rect and Ve's rule hung 1.4 px under it, so those cells are
      // 32 px high, where M's rows and their ink fit
      for (const [w, h] of [[90, 40], [80, 32], [60, 32], [52, 45]] as const) {
        const geo = (L: ReturnType<typeof pack>): string => L.rows.map((r) => `${r.y0}:${r.items.map((i) => `${i.t.id}@${i.w}+${i.g}`).join(' ')}`).join(' | ')
        const a = pack(rect(0, 0, w, h), plain, z, testTextWidth)
        expect(a.more, `${w}×${h} ab ${z.ab}`).toBe(0)
        expect(geo(pack(rect(0, 0, w, h), sel, z, testTextWidth)), `${w}×${h} ab ${z.ab}`).toBe(geo(a))
      }
    }
  })

  it('a baseline marker run (XS, S) is followed by MK_GAP at least, three times its own lead (issue U2-qa1-5)', () => {
    expect(gapAfter(tok('Ju', { mk: 'R' }), XS, 3)).toBe(MK_GAP)
    expect(gapAfter(tok('Ju', { mk: 'R' }), XS, 5)).toBe(5)
    expect(gapAfter(tok('Ju'), XS, 3)).toBe(3)
    // M and up set the run as a superscript: no MK_GAP
    expect(gapAfter(tok('Ju', { mk: 'R' }), M, 4)).toBe(4)
    // squeezed to minGap, the packer still keeps MK_GAP after the run
    const L = pack(rect(0, 0, 49, 14), [tok('Ju', { mk: 'R' }), tok('Sa'), tok('Me')], XS, testTextWidth)
    expect(L.more).toBe(0)
    const items = L.rows.flatMap((r) => r.items)
    expect(items.map((i) => i.g)).toEqual([MK_GAP, 3, 3])
  })

  it('llExtra: the rule (base + 2.5, 1.5 px, snapped) clears the next row by 1.5 px', () => {
    expect(llExtra([tok('Ve')], XS)).toBe(0)
    // XS: 2.5 + 0.75 + 0.25 + 1.5 + 0.78·10 − 12 = 0.8 → 1 (the D7 vector's pitch 13)
    expect(llExtra([tok('Ve', { ll: true })], XS)).toBe(1)
    // M: 2.5 + 0.75 + 0.25 + 1.5 + 0.78·12 − 15 = −0.64 → 0
    expect(llExtra([tok('Ve', { ll: true })], M)).toBe(0)
    // the focused graha below changes nothing (its pill is an overlay)
    expect(llExtra([tok('Ve', { ll: true }), tok('Mo', { sel: true })], M)).toBe(0)
    // under a hanging abbreviation (Ju, गु) the rule sits past its ink: XS 0.28·10 + 1.25 + 0.75 = 4.8 under the base;
    // 4.8 + 0.75 + 0.25 + 1.5 + 7.8 − 12 = 3.1 → 4
    expect(ruleY(tok('Ju', { hang: true }), XS)).toBeCloseTo(HANG_DESC * 10 + RULE_INK_CLEAR + LL_W / 2, 10)
    expect(llExtra([tok('Ju', { ll: true, hang: true })], XS)).toBe(4)
    // a last-resort chip's box starts 0.82 ab up: it needs the rule's clearance too
    expect(llExtra([tok('Ve', { ll: true }), tok('+2', { kind: 'more' })], XS)).toBe(2)
    // a pitch off the device grid (South's row of ab + 2.5): each baseline snaps on its own, so two rows `p` apart may be
    // drawn `p` rounded down to the grid apart. L at DPR 1 (snapPad ½, row 15.5): 2.5 + 0.75 + 0.5 + 1.5 + 0.78·13 =
    // 15.39 between baselines; 15.5 rounds down to 15, so the pitch is 16 (+0.5). At DPR 2 15.5 is on the grid: none
    // (issue U2-q1: South D2 double tiles at s ≥ 444 drew "the rule under Mo crowds Su" at DPR 1)
    const L1: PackClass = { ...M, ab: 13, row: 15.5, snapPad: 0.5 }
    expect(llExtra([tok('Mo', { ll: true })], L1)).toBe(0.5)
    expect(llExtra([tok('Mo', { ll: true })], { ...L1, snapPad: 0.25 })).toBe(0)
    // on a whole-pixel row nothing changes: XS at DPR 1 (2.5 + 0.75 + 0.5 + 1.5 + 7.8 = 13.05 over 12) is the whole px 2
    expect(llExtra([tok('Ve', { ll: true })], { ...XS, snapPad: 0.5 })).toBe(2)
  })

  it('supExtra: a superscript run (M up) keeps 0.5 px under a pill, a chip or a glyph above it, and the rule’s 1.5 px under a rule', () => {
    // M at DPR 2: the 9 px marker's ink top is 0.38556·12 + 0.74·9 + 0.25 = 11.537 px over its baseline (0.96 ab)
    const Ms: PackClass = { ...M, supTop: supInkTop(12, 9, 0.25) }
    expect(Ms.supTop).toBeCloseTo(SUP_RISE * 12 + SUP_CAP * 9 + 0.25, 10)
    expect(Ms.supTop).toBeCloseTo(11.537, 3)
    expect(inkTopPx([tok('Ju', { mk: 'R' })], Ms)).toBeCloseTo(11.537, 3)
    expect(inkTopPx([tok('Ju')], Ms)).toBeCloseTo(0.78 * 12, 10)
    // a glyph above, focused or not: 0.24·12 + 0.5 + 11.537 − 15 < 0 (the pill is an overlay, never reserved)
    expect(supExtra([tok('Ve', { sel: true }), tok('Ma', { mk: 'C' })], Ms)).toBe(0)
    // a rule above: max(2.88, 2.5 + 0.75 + 0.25) + 1.5 + 11.537 − 15 = 1.54 → 2
    expect(supExtra([tok('Ve', { ll: true }), tok('Ju', { mk: 'R' })], Ms)).toBe(2)
    // a hanging lagna lord above: its rule at 0.28·12 + 1.25 + 0.75 = 5.36, foot 6.11 + 0.25 + 1.5 + 11.537 − 15 = 4.4 → 5
    expect(supExtra([tok('Ju', { ll: true, hang: true }), tok('Ma', { mk: 'C' })], Ms)).toBe(5)
    // a plain glyph above: 2.88 + 0.5 + 11.537 − 15 < 0
    expect(supExtra([tok('Su'), tok('Ju', { mk: 'R' })], Ms)).toBe(0)
    // the marker run first: no row can lie above it
    expect(supExtra([tok('Ma', { mk: 'C' }), tok('Ve', { sel: true }), tok('Su', { ll: true })], Ms)).toBe(0)
    // baseline markers (XS, S: no supTop) need nothing
    expect(supExtra([tok('Ve', { sel: true }), tok('Ma', { mk: 'C' })], XS)).toBe(0)
    expect(rowExtra([tok('Ve', { ll: true }), tok('Ju', { mk: 'R' })], Ms)).toBe(2)
  })

  it('the dotted "varies" underline is reserved like the lagna lord’s rule', () => {
    expect(llExtra([tok('Ve', { vu: true })], XS)).toBe(llExtra([tok('Ve', { ll: true })], XS))
    expect(llExtra([tok('Ve', { vu: true })], XS)).toBe(1)
  })

  it('inkTop / inkFoot: glyph 0.78 / 0.24, chip 0.82 / 0.28, a hanging glyph’s foot HANG_DESC (in ab); the focus adds none', () => {
    expect([inkTop([tok('Su')]), inkFoot([tok('Su')])]).toEqual([0.78, 0.24])
    expect([inkTop([tok('+1', { kind: 'more' })]), inkFoot([tok('+1', { kind: 'more' })])]).toEqual([0.82, 0.28])
    expect(inkFoot([tok('Ju', { hang: true })])).toBe(HANG_DESC)
    expect([inkTop([tok('Su', { sel: true }), tok('+1', { kind: 'more' })]), inkFoot([tok('Su', { sel: true })])]).toEqual([0.82, 0.24])
  })

  it('ruleOffset: LL_Y under a glyph on the line, past the ink of one that hangs (issue U2-qa1-1)', () => {
    expect(ruleOffset(false, 11)).toBe(LL_Y)
    expect(ruleOffset(true, 11)).toBeCloseTo(0.28 * 11 + 1.25 + 0.75, 10)
    // the rule's top clears a hanging glyph's foot by RULE_INK_CLEAR
    expect(ruleOffset(true, 11) - LL_W / 2 - HANG_DESC * 11).toBeCloseTo(RULE_INK_CLEAR, 10)
  })
})

describe('bandInterval (DESIGN §4.4)', () => {
  const tri: PackRegion = {
    poly: [
      [0, 0],
      [100, 0],
      [0, 100],
    ],
    anchor: [30, 30],
    inset: 3,
    ymin: 3,
    ymax: 97,
    avoid: [],
    agaps: [2],
  }

  it('the minimum chord over the band, inset', () => {
    // chords at y 10 and 22: [0, 90] and [0, 78] → [3, 75]
    expect(bandInterval(tri, 10, 22, 2)).toEqual([3, 75])
    expect(bandInterval(tri, 0, 12, 2)).toBeNull() // above ymin
    expect(bandInterval(tri, 90, 102, 2)).toBeNull() // below ymax
    // R − L ≤ 6 is no room at all
    expect(bandInterval(tri, 85, 91, 2)).toBeNull()
  })

  it('furniture is cut on the side away from the anchor at the numeral gap, tested against the row INK', () => {
    const r: PackRegion = { ...tri, avoid: [{ x0: 50, y0: 20, x1: 60, y1: 30 }] }
    expect(bandInterval(r, 22, 34, 3)).toEqual([3, 47])
    // the band ends at 18, but ink reaching 2.5 px lower touches the box
    expect(bandInterval(r, 6, 18, 3)).toEqual([3, 79])
    expect(bandInterval(r, 6, 18, 3, 0, 2.5)).toEqual([3, 47])
    // anchor right of the box: cut on the left (chords at 10 and 22: [0, 90], [0, 78])
    expect(bandInterval({ ...tri, anchor: [50, 15], avoid: [{ x0: 20, y0: 10, x1: 30, y1: 20 }] }, 10, 22, 3)).toEqual([33, 75])
  })

  it('full-band furniture (East triangle corners) leaves no room in its rows', () => {
    const r: PackRegion = { ...tri, avoid: [{ x0: 5, y0: 4, x1: 20, y1: 12, full: true }] }
    expect(bandInterval(r, 6, 18, 2)).toBeNull()
    expect(bandInterval(r, 14, 26, 2)).not.toBeNull()
  })
})

describe('distribute (DESIGN §4.4): balanced first, then greedy, reading order kept', () => {
  it('balanced: ceil(n / r) per row', () => {
    expect(distribute([10, 10, 10, 10, 10], [[0, 40], [0, 40], [0, 40]], 3)).toEqual([[0, 1], [2, 3], [4]])
  })

  it('greedy when the balanced split does not fit; null when not every row gets a token or one is left over', () => {
    // balanced [0,1][2,3] fails row 2 (width 15); greedy fills row 1 with three
    expect(distribute([10, 10, 10, 10], [[0, 40], [0, 15]], 3)).toEqual([[0, 1, 2], [3]])
    expect(distribute([10, 10, 10, 10], [[0, 12], [0, 12]], 3)).toBeNull()
    expect(distribute([30], [[0, 20]], 3)).toBeNull()
  })
})

describe('pack (DESIGN §4.4)', () => {
  it('fewest rows first, centred on the anchor; detail drops before the gap tightens; the log records the rung', () => {
    const log: PackLogEntry[] = []
    const toks = ['As', 'Su', 'Mo'].map((id) => tok(id))
    // one row at "deg" needs 3·(14.4 + 2.5 + 18) + 2·6 = 116.7
    const wide = pack(rect(0, 0, 120, 40), toks, M, testTextWidth, log)
    expect(wide.rows).toHaveLength(1)
    expect([wide.detail, wide.gap, wide.more]).toEqual(['deg', 6, 0])
    expect(wide.rows[0]!.y0).toBe(20 - 7.5)
    // 115 px: deg cannot fit one row at gap 6; two rows at deg come before the gap is tightened
    const two = pack(rect(0, 0, 115, 40), toks, M, testTextWidth, log)
    expect(two.rows.map((r) => r.items.map((i) => i.t.id).join(' '))).toEqual(['As Su', 'Mo'])
    expect([two.detail, two.gap]).toEqual(['deg', 6])
    expect(log.map((e) => `${e.rows.length}${e.detail}${e.gap}`)).toEqual(['1deg6', '2deg6'])
  })

  it('the numeral gap is the OUTERMOST rung: tried at ngap with every gap and detail before nminGap', () => {
    const log: PackLogEntry[] = []
    const region = rect(0, 0, 60, 15, { avoid: [{ x0: 40, y0: 0, x1: 60, y1: 15 }], agaps: [5, 2] })
    // two XS tokens: 12 + 3 + 12 = 27 (minGap). Room left of the box: 40 − 5 = 35 at ngap; ok at gap 4 (28)
    const L = pack(region, [tok('Su'), tok('Mo')], XS, testTextWidth, log)
    expect([L.agap, L.gap, L.more]).toEqual([5, 4, 0])
    // 38 px region − box at 25: 25 − 5 = 20 < 27; 25 − 2 = 23 < 27: neither fits one row, nor two (15 px tall)
    const none = pack(rect(0, 0, 38, 15, { avoid: [{ x0: 25, y0: 0, x1: 38, y1: 15 }], agaps: [5, 2] }), [tok('Su'), tok('Mo')], XS, testTextWidth)
    expect(none.more).toBeGreaterThan(0)
  })

  it('last resort: a "+n" chip folds the unprotected tokens; As, the focused graha and the lagna lord stay', () => {
    const toks = [tok('As'), tok('Su'), tok('Mo', { sel: true }), tok('Ma'), tok('Ve', { ll: true })]
    // one 12 px row of 70 px: all five need 72 at minGap; As Mo Ve and a "+2" (18.8) need 63.8
    const L = pack(rect(0, 0, 70, 14), toks, XS, testTextWidth)
    expect(L.more).toBe(2)
    const drawn = L.rows.flatMap((r) => r.items.map((i) => i.t))
    const chip = drawn.find((t) => t.kind === 'more')!
    expect(chip.abbr).toBe(`+${L.more}`)
    for (const id of ['As', 'Mo', 'Ve']) expect(drawn.some((t) => t.id === id), id).toBe(true)
    expect([...(chip.hidden ?? [])].sort()).toEqual(toks.filter((t) => !drawn.includes(t)).map((t) => t.id).sort())
    expect(L.unfit).toBeUndefined()
  })

  it('a protected token is never folded: where even As, the focused graha and the lagna lord cannot pack, they are drawn and reported (unfit)', () => {
    // a 40 × 14 row: As Mo Ve alone need 12 + 12 + 12 + 2·3 = 42 at minGap; the rest folds into the chip
    const toks = [tok('As'), tok('Su'), tok('Mo', { sel: true }), tok('Ma'), tok('Ve', { ll: true })]
    const L = pack(rect(0, 0, 40, 14), toks, XS, testTextWidth)
    const drawn = L.rows.flatMap((r) => r.items.map((i) => i.t))
    for (const id of ['As', 'Mo', 'Ve']) expect(drawn.some((t) => t.id === id), id).toBe(true)
    expect(L.unfit).toEqual(['As', 'Mo', 'Ve'])
    expect(L.more).toBe(2)
    expect(drawn.find((t) => t.kind === 'more')?.hidden).toEqual(['Su', 'Ma'])
  })

  it('before forcing them, the protected tokens and the chip may run to LINE_CLEAR of the cell’s lines (no numeral gap)', () => {
    // 38 px wide, inset 3: As and a "+2" (12 + 3 + 18.8 = 33.8) miss the 32 px inset row but fit the cell 2 px in from
    // its lines (34 px). Issue U2-cq2: not to the lines themselves (inset 0), where the hover's 2 px line would run
    // through them; the 36 px cell of the old case now forces them, and verify() names it
    const L = pack(rect(0, 0, 38, 16, { inset: 3 }), [tok('As'), tok('Su'), tok('Mo')], XS, testTextWidth)
    expect([L.more, L.agap, L.unfit]).toEqual([2, 0, undefined])
    expect(L.rows.flatMap((r) => r.items.map((i) => i.t.id))).toEqual(['As', 'more:Su Mo'])
    const x0 = L.rows[0]!.iv[0]
    expect(x0).toBeGreaterThanOrEqual(LINE_CLEAR - 1e-9)
    expect(pack(rect(0, 0, 36, 16, { inset: 3 }), [tok('As'), tok('Su'), tok('Mo')], XS, testTextWidth).unfit).toEqual(['As'])
  })

  it('a row’s box keeps LINE_CLEAR inside the level top and foot lines, wherever its band sits (issue U2-f2-2)', () => {
    // the band keeps the inset (ymin / ymax), but a superscript, a rule and the snap reach past it; verify() measures the
    // box. Before: a band at ymax let Ve's rule (base + 2.5, 1.5 px, snapped) hang to 1.6 px of the foot line
    const box = (items: readonly PackToken[], z: PackClass, y0: number): [number, number] => {
      const base = y0 + z.row / 2 + BASE_K * z.ab
      const rf = Math.max(0, ...items.filter((t) => t.ll).map((t) => ruleY(t, z) + LL_W / 2))
      return [base - inkTopPx(items, z) - z.snapPad, base + Math.max(inkFoot(items) * z.ab, rf ? rf + z.snapPad : 0) + z.snapPad]
    }
    const lists = [
      [tok('As'), tok('Su'), tok('Mo'), tok('Ma', { mk: 'R' }), tok('Ve', { ll: true })],
      [tok('Ju', { ll: true, mk: 'R' }), tok('Sa', { mk: 'R' })],
    ]
    let whole = 0
    const bad: string[] = []
    for (const z of [XS, S, M]) {
      for (const list of lists) {
        for (let h = 16; h <= 44; h += 0.5) {
          const L = pack(rect(0, 0, 80, h, { inset: 3, ymin: 3, ymax: h - 3 }), list, z, testTextWidth)
          if (L.unfit) continue
          if (L.more === 0) whole++
          for (const r of L.rows) {
            const [t, b] = box(r.items.map((i) => i.t), z, r.y0)
            if (t < LINE_CLEAR - 1e-9 || b > h - LINE_CLEAR + 1e-9) bad.push(`ab ${z.ab} h ${h} ${r.items.map((i) => i.t.id).join(' ')}: ${t.toFixed(2)} … ${b.toFixed(2)}`)
          }
        }
      }
    }
    expect(bad).toEqual([])
    expect(whole).toBeGreaterThan(100)
    // one case that broke it: an XS row in 80 × 18, its band at the inset (3 … 15), drew Ve's rule to 16.39, 1.61 px from
    // the foot line; the packer now keeps that row's box 2 px in
    const L = pack(rect(0, 0, 80, 18, { inset: 3, ymin: 3, ymax: 15 }), lists[0]!, XS, testTextWidth)
    for (const r of L.rows) expect(box(r.items.map((i) => i.t), XS, r.y0)[1]).toBeLessThanOrEqual(18 - LINE_CLEAR + 1e-9)
  })

  it('the chip counts in the chart’s numerals (chipLabel) and its id names what it folds', () => {
    const DEVA = '०१२३४५६७८९'
    const z: PackClass = { ...XS, chipLabel: (n) => String(n).replace(/\d/g, (d) => DEVA[Number(d)] as string) }
    const L = pack(rect(0, 0, 70, 14), [tok('As'), tok('Su'), tok('Mo', { sel: true }), tok('Ma'), tok('Ve', { ll: true })], z, testTextWidth)
    const chip = L.rows.flatMap((r) => r.items.map((i) => i.t)).find((t) => t.kind === 'more')!
    expect(chip.abbr).toBe('+२')
    expect(chip.id).toBe('more:Su Ma')
  })
})

describe('packStack: natal rows, a separator, transit rows (display §9.4, D26)', () => {
  const natal = [tok('Su'), tok('Ma')]
  const transit = [tok('tJu', { kind: 'transit' }), tok('tSa', { kind: 'transit' })]

  it('one stack centred on the anchor; the separator clears both groups’ ink by SEP_CLEAR', () => {
    const L = packStack(rect(0, 0, 100, 80), natal, transit, M, testTextWidth)!
    expect(L.more).toBe(0)
    expect(L.split).toBe(1)
    expect(L.rows.map((r) => r.items.map((i) => i.t.id).join(' '))).toEqual(['Su Ma', 'tJu tSa'])
    const [a, b] = L.rows as [(typeof L.rows)[0], (typeof L.rows)[0]]
    const baseA = a.y0 + 15 / 2 + 0.364 * 12
    const baseB = b.y0 + 15 / 2 + 0.364 * 12
    expect(L.sep.y - 0.5 - (baseA + 0.24 * 12)).toBeGreaterThanOrEqual(SEP_CLEAR)
    expect(baseB - 0.78 * 12 - (L.sep.y + 0.5)).toBeGreaterThanOrEqual(SEP_CLEAR)
    expect([L.sep.x1, L.sep.x2]).toEqual([0, 100])
    // centred: the stack's middle is the anchor's y (± the 1 px rounding of the gap)
    expect(Math.abs((a.y0 + b.y0 + 15) / 2 - 40)).toBeLessThanOrEqual(1)
  })

  it('under a natal rule the separator keeps SEP_RULE_CLEAR from it: never a double rule (issue U2-qa1-13)', () => {
    for (const z of [XS, M]) {
      for (const lord of [tok('Ve', { ll: true }), tok('Ju', { ll: true, hang: true })]) {
        const L = packStack(rect(0, 0, 100, 80), [tok('Su'), lord], transit, z, testTextWidth)!
        const r0 = L.rows[0]!
        const base = r0.y0 + z.row / 2 + 0.364 * z.ab
        const ruleFoot = base + ruleY(lord, z) + LL_W / 2
        expect(L.sep.y - 0.5 - ruleFoot, `${lord.id} ab ${z.ab}`).toBeGreaterThanOrEqual(SEP_RULE_CLEAR)
      }
    }
  })

  it('a crowded cell folds the transit group first, then the natal group; nothing is dropped', () => {
    // 40 × 36: two rows and the separator gap; Su Ma Me (42) cannot share one row, so both groups fold
    const L = packStack(rect(0, 0, 40, 36), [tok('Su'), tok('Ma'), tok('Me')], transit, XS, testTextWidth)!
    const drawn = L.rows.flatMap((r) => r.items.map((i) => i.t))
    const chips = drawn.filter((t) => t.kind === 'more')
    expect(chips.length).toBeGreaterThan(0)
    const seen = new Set([...drawn.filter((t) => t.kind !== 'more').map((t) => t.id), ...chips.flatMap((c) => c.hidden ?? [])])
    expect([...seen].sort()).toEqual(['Ma', 'Me', 'Su', 'tJu', 'tSa'])
    expect(L.rows.map((r) => r.items.map((i) => (i.t.kind === 'more' ? `[${(i.t.hidden ?? []).join(' ')}]` : i.t.id)).join(' '))).toEqual(['Su [Ma Me]', '[tJu tSa]'])
    // natal tokens are never folded while a transit one is still drawn
    if (chips.some((c) => (c.hidden ?? []).some((id) => !id.startsWith('t')))) expect(drawn.some((t) => t.kind === 'transit')).toBe(false)
  })
})

describe('the crowded rung (issue U2-cf1-0): the same type at the box’s pitch before any chip', () => {
  // the size class's rungs (chartScene sizeClass): its own type at the box's pitch, then the D26 floor (9 px at DPR 2);
  // DENSE_GAP between tokens and after a marker run, every line LINE_CLEAR away
  const DXS: PackClass = {
    ...XS,
    dense: [
      { row: 11, gap: DENSE_GAP, mkGap: DENSE_GAP, inset: LINE_CLEAR, agap: 2 },
      { ab: 9, row: 10, gap: DENSE_GAP, mkGap: DENSE_GAP, inset: LINE_CLEAR, agap: 2 },
    ],
  }
  // six 12 px tokens (testTextWidth: 0.6 em × 2 at 10 px; 10.8 at 9 px)
  const six = ['Ra', 'Ke', 'Ma', 'Mo', 'Ju', 'Me']

  it('packs every token where the ladder would chip, at the class type, rows ab + 1 apart and DENSE_GAP (3 px) between them', () => {
    // 31 × 34: inset 2 a side, two 12 px tokens and 3 px (27) a row, three rows of the rung (11 px)
    const log: PackLogEntry[] = []
    const L = pack(rect(0, 0, 31, 34), six.map((id) => tok(id)), DXS, testTextWidth, log)
    expect(L.more).toBe(0)
    expect(L.dense).toBe(true)
    expect(L.ab).toBeUndefined()
    expect(log.at(-1)!.dense).toBe(true)
    expect({ gap: L.gap, agap: L.agap, rows: L.rows.map((r) => r.items.map((i) => i.t.id).join(' ')) }).toEqual({ gap: DENSE_GAP, agap: 2, rows: ['Ra Ke', 'Ma Mo', 'Ju Me'] })
    for (let i = 1; i < L.rows.length; i++) expect(L.rows[i]!.y0 - L.rows[i - 1]!.y0).toBeGreaterThanOrEqual(11)
    // and the class without the rung chips the same cell
    expect(pack(rect(0, 0, 31, 34), six.map((id) => tok(id)), XS, testTextWidth).more).toBeGreaterThan(0)
  })

  it('a cell of both groups takes the rung as a stack before any transit folds (issue U2-q2-7)', () => {
    // 43 × 40, lines 3 px in: at the class's 3 px inset `tJu tSa` (39) does not fit 37, so the class's stack needs three
    // rows (42 px of 34) and folds; the rung (lines LINE_CLEAR in, rows 11 apart) holds [Su Ma] — [tJu tSa] at the class's type
    const natal = [tok('Su'), tok('Ma')]
    const transit = [tok('tJu', { kind: 'transit' }), tok('tSa', { kind: 'transit' })]
    const region = rect(0, 0, 43, 40, { inset: 3, ymin: 3, ymax: 37 })
    expect(packStack(region, natal, transit, XS, testTextWidth)!.more).toBeGreaterThan(0)
    const L = packStack(region, natal, transit, DXS, testTextWidth)!
    expect({ more: L.more, dense: L.dense, ab: L.ab, split: L.split, gap: L.gap }).toEqual({ more: 0, dense: true, ab: undefined, split: 1, gap: DENSE_GAP })
    expect(L.rows.map((r) => r.items.map((i) => i.t.id).join(' '))).toEqual(['Su Ma', 'tJu tSa'])
    // the separator clears the natal ink above it and the transit ink below it by SEP_CLEAR, snap included
    const [a, b] = L.rows as [(typeof L.rows)[0], (typeof L.rows)[0]]
    const base = (y0: number): number => y0 + 11 / 2 + 0.364 * 10
    expect(L.sep.y - SEP_W / 2 - 0.25 - (base(a.y0) + 0.24 * 10 + 0.25)).toBeGreaterThanOrEqual(SEP_CLEAR - 1e-9)
    expect(base(b.y0) - 0.25 - 0.78 * 10 - (L.sep.y + SEP_W / 2 + 0.25)).toBeGreaterThanOrEqual(SEP_CLEAR - 1e-9)
    // inside the cell's lines by LINE_CLEAR
    expect(L.sep.x1).toBeGreaterThanOrEqual(LINE_CLEAR - 1e-9)
    expect(L.sep.x2).toBeLessThanOrEqual(43 - LINE_CLEAR + 1e-9)
  })

  it('then at the floor type with the same 3 px, never a tighter gap: where neither fits, the chip verify() reports (issue U2-cq2)', () => {
    // 29 wide: 27 + 4 of inset does not fit at 10 px; at 9 px two 10.8 px tokens and 3 px (24.6) do
    const log: PackLogEntry[] = []
    const L = pack(rect(0, 0, 29, 34), six.map((id) => tok(id)), DXS, testTextWidth, log)
    expect({ more: L.more, dense: L.dense, gap: L.gap, ab: L.ab, rows: L.rows.length }).toEqual({ more: 0, dense: true, gap: DENSE_GAP, ab: 9, rows: 3 })
    expect(log.at(-1)!.ab).toBe(9)
    // the rows at the type's own box pitch (9 + 1)
    for (let i = 1; i < L.rows.length; i++) expect(L.rows[i]!.y0 - L.rows[i - 1]!.y0).toBeGreaterThanOrEqual(10)
    // the old 1.5 px rung would have set two of these in 26 px; there is none, Latin or Devanagari (whose headlines
    // read as one word at 2 px): the cell folds a graha into the chip instead, and verify() names it
    const deva = ['रा', 'के', 'मं', 'चं', 'गु', 'बु']
    for (const list of [six.map((id) => tok(id)), deva.map((a, i) => tok(six[i]!, { abbr: a }))]) {
      const N = pack(rect(0, 0, 26, 34), list, DXS, testTextWidth)
      expect(N.more).toBeGreaterThan(0)
      for (const r of N.rows) for (let k = 0; k < r.items.length - 1; k++) expect(r.items[k]!.g).toBeGreaterThanOrEqual(DENSE_GAP)
    }
  })
})
