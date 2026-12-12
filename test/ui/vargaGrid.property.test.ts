/**
 * U8a, Wave 2A (HARD-PROBLEM protocol, U8.md §3 "One edge"): the Vargas grid's layout rule as a property over 240
 * seeded births (1900–2049, latitudes 50 S to 60 N, any longitude, default settings), in North, South and East, at
 * DPR 2 and 1, on the canvas widths of 1440 and 1280 with and without the inspector (and a classic scroll bar's 11 px
 * less) and on 40 seeded widths from 442 to 1800 px.
 *
 * The rule: every tile of the view is drawn at one edge E, the least edge from the tile floor (chartScene TILE_EDGE,
 * 202) at which every chart tile is whole (chartScene `drawsWhole`: every body at its class's own type, no chip), found
 * by the view's own search (model/vargaView `edgeSearchStart` … `edgeSearchStep`, `searchTileEdge`). The grid is then
 * a lattice: every frame stands on its column's two lines and its row's two lines, the first and last columns' outer
 * lines are the content edges, and the tiles read in BPHS order, row by row, with no cell left empty before the last.
 *
 * The rule failed on the double-tile layout this replaces (a tile not whole at 202 drawn on two tracks and two rows,
 * its chart the square of the span's shorter edge, the grid flowing dense): its frames were off their partners' lines
 * wherever the spread column gap was not the row gap plus the title row (26 px), and dense flow drew a later tile
 * before a double one that did not fit the end of its row (U8a Wave 2A f3 report, the property run before the fix).
 *
 * The scenes are chartScene's own (`buildScene`), built as ChartView builds a compact tile's judge (no focus, the
 * default display settings, Inter's measured advances from fixtures/interAdvances.ts, the table chartScene.test.ts
 * uses), so the property holds the search to the same judge the app uses; the e2e (test/e2e/steps/vargas.mjs
 * `checkEdge`) holds the live grid to it.
 */
import { resolve } from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import type { ChartInput, ChartResult, VargaKey } from '@shared/types'
import { EXTRA_VARGA_KEYS, SHODASHAVARGA_KEYS } from '@shared/types'
import { DEFAULT_DISPLAY_SETTINGS } from '@shared/constants'
import { computeChart, initEphemeris, mergeCalcSettings } from '@engine/index'
import { buildScene, drawsWhole, TILE_EDGE } from '../../src/renderer/src/model/chartScene'
import { chartKey, chartTokenSet, degreeText, focusFlags, VARGA_IAST } from '../../src/renderer/src/model/labels'
import type { TextWidth } from '../../src/renderer/src/model/layout'
import { signAbbr } from '../../src/renderer/src/model/names'
import { edgeJudges, edgeRestarts, edgeSearchStart, edgeSearchStep, horaHalves, searchTileEdge, TILE_EDGE_CAP } from '../../src/renderer/src/model/vargaView'
import { interAny } from './fixtures/interAdvances'

/** An advance from Inter's measured table (the one chartScene.test.ts uses), else its 10 px (or 11 px) advance scaled. */
const tw: TextWidth = interAny

const N = 240
const STYLES = ['north', 'south', 'east'] as const
const DPRS = [2, 1] as const
const D = DEFAULT_DISPLAY_SETTINGS
/** The grid's track: the tile's drawing, s + 2 (vargas.css `--vg-track`). */
const TRACK_PAD = 2
/** The title row over every tile's chart, the row gap, an extra's foot row (vargas.css). */
const TITLE = 20
const ROW_GAP = 6
const FOOT = 20

function lcg(seed: number): () => number {
  let x = seed
  return () => {
    x = (x * 1103515245 + 12345) % 2147483648
    return x / 2147483648
  }
}

function births(): ChartResult[] {
  const rnd = lcg(20261209)
  const out: ChartResult[] = []
  for (let i = 0; i < N; i += 1) {
    const input: ChartInput = {
      name: `p${i}`,
      dateTime: { year: 1900 + Math.floor(rnd() * 150), month: 1 + Math.floor(rnd() * 12), day: 1 + Math.floor(rnd() * 28), hour: Math.floor(rnd() * 24), minute: Math.floor(rnd() * 60), second: 0 },
      place: { name: 'x', lat: -50 + rnd() * 110, lon: -180 + rnd() * 360, elevation: 0, tz: 'UTC' },
      timeMode: 'zone',
    }
    out.push(computeChart(input, mergeCalcSettings({})))
  }
  return out
}

/** The chart tiles of the view in DOM order: the sixteen, the extras; the Parāśara D2 is its two horās, not a chart. */
function chartTiles(chart: ChartResult): { sixteen: VargaKey[]; extras: VargaKey[]; tiles: VargaKey[] } {
  const sixteen = SHODASHAVARGA_KEYS.filter((k) => chart.vargas.charts[k])
  const extras = EXTRA_VARGA_KEYS.filter((k) => chart.vargas.charts[k])
  const d2 = chart.vargas.charts.D2
  const hora = d2 ? horaHalves(chartTokenSet(chart, 'D2', 'lagna', D), d2.method, D.labels.order) !== null : false
  return { sixteen, extras, tiles: [...sixteen.filter((k) => !(k === 'D2' && hora)), ...extras] }
}

/** Whether a tile's chart is whole at an edge: the scene ChartView builds to judge a compact tile there. */
function judge(chart: ChartResult, style: (typeof STYLES)[number], dpr: number): (tile: string, e: number) => boolean {
  const memo = new Map<string, boolean>()
  return (tile, e) => {
    const key = `${tile}|${e}`
    const hit = memo.get(key)
    if (hit !== undefined) return hit
    const varga = tile as VargaKey
    const set = chartTokenSet(chart, varga, 'lagna', D)
    if (!set) throw new Error(`no token set for ${varga}`)
    const nm = VARGA_IAST[varga]
    const sc = buildScene({
      style,
      s: e,
      pad: 1,
      dpr,
      dark: true,
      set,
      focus: focusFlags(chart, set, null, { kind: D.aspects.kind, grades: D.aspects.grades, on: D.aspects.mode !== 'off' }),
      extraHatch: [],
      lit: [],
      hoverHatch: new Map(),
      kbdSign: null,
      southVariant: D.south.variant,
      southLagnaMarker: D.south.lagnaMarker,
      signLabels: D.fixedSign.showSignLabels,
      frame: style !== 'east' || D.east.frame,
      lagnaLordUnderline: D.chartAids.lagnaLordUnderline,
      moonRing: D.chartAids.moonRing,
      // the centre caption (South's 2 × 2 centre, East's middle square) is set where no house is, so its words do not
      // decide whether the houses' tokens are whole; its Lagna line is the table's word, not the degrees it shows
      centre: style === 'north' ? null : { key: chartKey(varga, 'lagna', D), iast: nm.iast, deva: nm.deva, lagna: 'Lagna' },
      detailCap: 'none',
      order: D.labels.order,
      markerLetters: { R: 'R', C: 'C' },
      degText: (deg, d) => degreeText(deg, d, D.format.numerals),
      signAbbr: (sign) => signAbbr(sign - 1, D.labels.script),
      numeral: (n) => String(n),
      numbers: null,
      bands: null,
      tw,
      floor: TILE_EDGE,
    })
    const w = drawsWhole(sc.audit)
    memo.set(key, w)
    return w
  }
}

/** The content widths the grid is laid out in (U8.md §3): 1440 and 1280, without and with the 320 px inspector, each
 * with and without a classic scroll bar's 11 px, and 40 seeded widths from 442 px (two tracks) to 1800 px. */
function widths(): { w: number; gap: number }[] {
  const rnd = lcg(441)
  const named = [1422, 1411, 1102, 1091].map((w) => ({ w, gap: 10 })).concat([1262, 1251, 942, 931].map((w) => ({ w, gap: 5 })))
  const seeded = Array.from({ length: 40 }, () => ({ w: Math.round((442 + rnd() * (1800 - 442)) * 4) / 4, gap: rnd() < 0.5 ? 5 : 10 }))
  return [...named, ...seeded]
}

interface Placed {
  key: string
  col: number
  row: number
  left: number
  right: number
  top: number
  bottom: number
}

/**
 * The grid's lattice as vargas.css lays it out: `repeat(auto-fill, E + 2)` tracks spread edge to edge (space-between,
 * the least column gap `gap`), rows of the title row and the drawing (and an extra's foot), flowing row by row. A
 * frame's centre lines are 1 px inside its track and 1 px under its title row, E apart.
 */
function columns(e: number, w: number, gap: number): number {
  return Math.max(1, Math.floor((w + gap) / (e + TRACK_PAD + gap)))
}

function lattice(keys: readonly string[], e: number, w: number, gap: number, foot: number): Placed[] {
  const track = e + TRACK_PAD
  const n = columns(e, w, gap)
  const g = n > 1 ? (w - n * track) / (n - 1) : 0
  const pitch = TITLE + track + foot + ROW_GAP
  return keys.map((key, i) => {
    const col = i % n
    const row = Math.floor(i / n)
    const left = col * (track + g) + 1
    const top = row * pitch + TITLE + 1
    return { key, col, row, left, right: left + e, top, bottom: top + e }
  })
}

/**
 * Every frame on its column's and its row's lines, the outer columns on the content edges (the last once a row is
 * full: auto-fill keeps its `n` tracks however few tiles there are), BPHS order row by row.
 */
function latticeFaults(cells: readonly Placed[], w: number, n: number): string[] {
  const out: string[] = []
  const cols = new Map<number, Placed[]>()
  const rows = new Map<number, Placed[]>()
  for (const c of cells) {
    cols.set(c.col, [...(cols.get(c.col) ?? []), c])
    rows.set(c.row, [...(rows.get(c.row) ?? []), c])
  }
  for (const [col, cs] of cols) for (const c of cs) if (Math.abs(c.left - cs[0]!.left) > 0.01 || Math.abs(c.right - cs[0]!.right) > 0.01) out.push(`${c.key} off column ${col}'s lines`)
  for (const [row, rs] of rows) for (const c of rs) if (Math.abs(c.top - rs[0]!.top) > 0.01 || Math.abs(c.bottom - rs[0]!.bottom) > 0.01) out.push(`${c.key} off row ${row}'s lines`)
  const first = cells[0]
  if (first && Math.abs(first.left - 1) > 0.01) out.push(`the first frame's line ${first.left} is not the content edge`)
  const full = cells.filter((c) => c.col === n - 1)
  if (cells.length >= n && n > 1 && full.some((c) => Math.abs(c.right + 1 - w) > 0.01)) out.push(`the last column's line is not the content edge ${w}`)
  cells.forEach((c, i) => {
    if (c.row !== Math.floor(i / n) || c.col !== i % n) out.push(`${c.key} drawn out of BPHS order at row ${c.row}, column ${c.col}`)
  })
  return out
}

describe('the Vargas grid: one tile edge, the least at which every tile is whole, on a lattice in BPHS order', () => {
  let charts: ChartResult[] = []
  // The hook computes the N births (computeChart each): measured 8.5–11.5 s on this 11-core machine at load average
  // 33–34 (Wave 2A close; three runs), past vitest's 10 s default hook timeout, which a gate run once hit. 60 s is
  // about five times the worst measured; the property and every check below are unchanged.
  beforeAll(() => {
    initEphemeris(resolve('resources/ephe'))
    charts = births()
  }, 60_000)

  it('the search steps edge by edge and settles on the least edge every judge holds (a table of judgements)', () => {
    // A: whole from 206; B: whole at 202 … 215, not at 216 … 220 (a class step), whole from 221; C: whole everywhere
    const table: Record<string, (e: number) => boolean> = { A: (e) => e >= 206, B: (e) => e <= 215 || e >= 221, C: () => true }
    const s = searchTileEdge(['A', 'B', 'C'], (t, e) => (table[t] as (e: number) => boolean)(e))
    expect(s.edge).toBe(206)
    expect(s.log.map((p) => [p.e, p.not.join(' ')])).toEqual([
      [202, 'A'],
      [203, 'A'],
      [204, 'A'],
      [205, 'A'],
      [206, ''],
    ])
    // the suspects alone judge 203 … 206; 206 is judged by every tile before it is taken
    let r = edgeSearchStart(300)
    expect([r.edge, r.probe, edgeJudges(r, ['A', 'B', 'C'])]).toEqual([300, 202, ['A', 'B', 'C']])
    r = edgeSearchStep(r, ['A'])
    expect([r.edge, r.probe, edgeJudges(r, ['A', 'B', 'C'])]).toEqual([300, 203, ['A']])
    for (const e of [203, 204, 205]) r = edgeSearchStep(r, e < 206 ? ['A'] : [])
    r = edgeSearchStep(r, [])
    expect([r.edge, r.probe, r.all, edgeJudges(r, ['A', 'B', 'C'])]).toEqual([300, 206, true, ['A', 'B', 'C']])
    r = edgeSearchStep(r, [])
    expect([r.edge, r.probe]).toEqual([206, null])
    // a tile whole at the floor but not at the suspects' edge joins them there and the search goes on
    const t2 = searchTileEdge(['A', 'B'], (t, e) => (t === 'A' ? e >= 218 : e <= 215 || e >= 221))
    expect([t2.edge, t2.log.find((p) => p.e === 218)?.not]).toEqual([221, ['B']])
    // every load packs at the cap, so a search never ends on a tile that is not whole
    expect(searchTileEdge(['A'], (_, e) => e >= TILE_EDGE_CAP).edge).toBe(TILE_EDGE_CAP)
    // a settled search starts again only on news: a tile its record has whole at the drawn edge answering not whole
    // there (its fonts arrived); never while it runs, on a whole answer or an answer at another edge, and never on an
    // answer the record already holds (a search ended at the cap on a tile not whole there would else run without end)
    expect([edgeRestarts(s, 'A', 206, false), edgeRestarts(s, 'C', 206, false)]).toEqual([true, true])
    expect([edgeRestarts(s, 'A', 206, true), edgeRestarts(s, 'A', 202, false), edgeRestarts(edgeSearchStart(206), 'A', 206, false)]).toEqual([false, false, false])
    const capped = searchTileEdge(['A', 'B'], (t, e) => t === 'A' || e > TILE_EDGE_CAP)
    expect([capped.edge, capped.probe, capped.log.at(-1)]).toEqual([TILE_EDGE_CAP, null, { e: TILE_EDGE_CAP, not: ['B'] }])
    expect([edgeRestarts(capped, 'B', TILE_EDGE_CAP, false), edgeRestarts(capped, 'A', TILE_EDGE_CAP, false)]).toEqual([false, true])
  })

  it(`over ${N} seeded births, every style, DPR 2 and 1: the edge is the least at which every chart tile is whole, and the grid is a lattice in BPHS order at every width`, () => {
    const stats = { grids: 0, raised: 0, maxEdge: TILE_EDGE, byStyle: { north: 0, south: 0, east: 0 } as Record<string, number> }
    const faults: string[] = []
    const ws = widths()
    for (const [i, chart] of charts.entries()) {
      const { sixteen, extras, tiles } = chartTiles(chart)
      for (const style of STYLES) {
        for (const dpr of DPRS) {
          const whole = judge(chart, style, dpr)
          const s = searchTileEdge(tiles, whole)
          const e = s.edge
          const at = `birth ${i} ${style} dpr ${dpr}`
          stats.grids += 1
          if (e > TILE_EDGE) {
            stats.raised += 1
            stats.byStyle[style] = (stats.byStyle[style] ?? 0) + 1
            stats.maxEdge = Math.max(stats.maxEdge, e)
          }
          // whole: every chart tile at the edge taken
          const notAtE = tiles.filter((t) => !whole(t, e))
          if (notAtE.length) faults.push(`${at}: not whole at the grid's edge ${e}: ${notAtE.join(' ')}`)
          // least: below it, some tile is not whole at every edge (judged by every tile, not only the search's suspects)
          for (let x = TILE_EDGE; x < e; x += 1) if (tiles.every((t) => whole(t, x))) faults.push(`${at}: every tile is whole at ${x}, under the grid's edge ${e}`)
          // the record a host shows (the e2e reads it off the grid): one probe per edge from the floor, the last taken
          const logged = s.log.map((p) => p.e)
          const want = Array.from({ length: e - TILE_EDGE + 1 }, (_, k) => TILE_EDGE + k)
          if (logged.join(' ') !== want.join(' ') || s.log.slice(0, -1).some((p) => p.not.length === 0) || (s.log.at(-1)?.not.length ?? 1) !== 0) faults.push(`${at}: the search's record ${JSON.stringify(s.log)}`)
          // the lattice, both grids (the sixteen and the two cards; the extras under their foot rows), every width
          for (const { w, gap } of ws) {
            const grid = lattice([...sixteen, 'Viṃśopaka', 'Same sign'], e, w, gap, 0)
            const other = lattice(extras, e, w, gap, FOOT)
            const n = columns(e, w, gap)
            for (const f of [...latticeFaults(grid, w, n), ...latticeFaults(other, w, n)]) faults.push(`${at} at ${w} px: ${f}`)
            // the two grids share their columns: one edge line down the view
            for (let c = 0; c < Math.min(n, other.length); c += 1) if (Math.abs((grid[c] as Placed).left - (other[c] as Placed).left) > 0.01) faults.push(`${at} at ${w} px: column ${c} of the extras off the sixteen's`)
          }
        }
      }
    }
    expect(faults.slice(0, 20), `${faults.length} faults`).toEqual([])
    // the generated births do reach the case: grids whose edge rises above the floor, in every style
    expect(stats.raised, JSON.stringify(stats)).toBeGreaterThan(20)
    expect(Object.values(stats.byStyle).every((n) => n > 0), JSON.stringify(stats)).toBe(true)
    expect(stats.grids).toBe(N * STYLES.length * DPRS.length)
  }, 600_000)
})
