/**
 * The 1-D label packer (INSTRUMENTS-PORT §4.1, §4.11 "ring, lanes, pack1d"; prototypes 04 and 07): labels keep their
 * order, stand at least `gap` apart inside [lo, hi], each crowded run centred on its anchors; when they cannot all
 * fit, the highest rank goes first, then the last; a moved label's leader ends 2 px short of its box.
 */
import { describe, expect, it } from 'vitest'
import { leader1d, pack1d } from '../../../../src/renderer/src/instruments/kit/pack1d'
import { LEADER_CLEAR_PX } from '../../../../src/renderer/src/instruments/kit/ring'

describe('pack1d', () => {
  it('separate labels stay on their anchors', () => {
    const r = pack1d(
      [
        { item: 'a', anchor: 20, size: 10 },
        { item: 'b', anchor: 60, size: 10 },
      ],
      0,
      100,
      2,
    )
    expect(r.placed.map((p) => [p.item, p.at, p.moved])).toEqual([
      ['a', 20, false],
      ['b', 60, false],
    ])
    expect(r.dropped).toEqual([])
  })

  it('a crowded run keeps its order, stands ≥ gap apart, centred on the mean of its anchors and clamped inside', () => {
    const items = [50, 51, 52, 53, 54].map((anchor, i) => ({ item: i, anchor, size: 12 }))
    const r = pack1d(items, 0, 200, 3)
    expect(r.placed.map((p) => p.item)).toEqual([0, 1, 2, 3, 4])
    for (let i = 1; i < r.placed.length; i++) expect(r.placed[i]!.start - r.placed[i - 1]!.end).toBeGreaterThanOrEqual(3 - 1e-9)
    const mean = r.placed.reduce((s, p) => s + p.at, 0) / r.placed.length
    expect(mean).toBeCloseTo(52, 9)
    const edge = pack1d(items.map((it) => ({ ...it, anchor: it.anchor - 50 })), 0, 200, 3)
    expect(edge.placed[0]!.start).toBeGreaterThanOrEqual(0)
    for (let i = 1; i < edge.placed.length; i++) expect(edge.placed[i]!.start - edge.placed[i - 1]!.end).toBeGreaterThanOrEqual(3 - 1e-9)
  })

  it('runs that meet merge (a chain of crowding resolves as one run)', () => {
    const items = [10, 14, 30, 34, 50].map((anchor, i) => ({ item: i, anchor, size: 10 }))
    const r = pack1d(items, 0, 100, 2)
    for (let i = 1; i < r.placed.length; i++) expect(r.placed[i]!.start - r.placed[i - 1]!.end).toBeGreaterThanOrEqual(2 - 1e-9)
    expect(r.placed[r.placed.length - 1]!.end).toBeLessThanOrEqual(100)
  })

  it('too many for the axis: the highest rank goes first, then the last; the rest still pack', () => {
    const items = [
      { item: 'Lagna', anchor: 10, size: 30, rank: 0 },
      { item: 'note', anchor: 20, size: 30, rank: 2 },
      { item: 'Moon', anchor: 30, size: 30, rank: 1 },
      { item: 'Sun', anchor: 40, size: 30, rank: 1 },
    ]
    const r = pack1d(items, 0, 70, 4)
    expect(r.dropped).toEqual(['note', 'Sun'])
    expect(r.placed.map((p) => p.item)).toEqual(['Lagna', 'Moon'])
    expect(r.placed[1]!.start - r.placed[0]!.end).toBeGreaterThanOrEqual(4 - 1e-9)
  })

  it('a leader ends 2 px short of its box, above or below the axis', () => {
    const box = { x0: 40, y0: 10, x1: 60, y1: 22 }
    const down = leader1d(30, 50, box)
    expect(down[1]).toEqual([40, 22 + LEADER_CLEAR_PX])
    const up = leader1d(70, 0, { x0: 40, y0: 10, x1: 60, y1: 22 })
    expect(up[1]).toEqual([60, 10 - LEADER_CLEAR_PX])
    expect(leader1d(50, 50, box)[1]).toEqual([50, 24])
  })
})
