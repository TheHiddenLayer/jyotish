/** display §9.5 nakṣatra wheel angle mapping vectors and ring label spreading. */
import { describe, expect, it } from 'vitest'
import { spreadRingLabels, wheelPoint } from '../../src/renderer/src/model/wheel'

describe('wheel points (display §9.5, r = 190)', () => {
  const cases: [string, 'aries-top' | 'lagna-left', 'anticlockwise' | 'clockwise', number, number, number, number][] = [
    ['aries-top acw 0', 'aries-top', 'anticlockwise', 0, 0, 200, 10],
    ['aries-top acw 90', 'aries-top', 'anticlockwise', 90, 0, 10, 200],
    ['aries-top acw 180', 'aries-top', 'anticlockwise', 180, 0, 200, 390],
    ['aries-top acw 270', 'aries-top', 'anticlockwise', 270, 0, 390, 200],
    ['aries-top acw 45', 'aries-top', 'anticlockwise', 45, 0, 65.65, 65.65],
    ['aries-top cw 90', 'aries-top', 'clockwise', 90, 0, 390, 200],
    ['lagna-left acw asc', 'lagna-left', 'anticlockwise', 76.338091, 76.338091, 10, 200],
    ['lagna-left acw asc+90', 'lagna-left', 'anticlockwise', 166.338091, 76.338091, 200, 390],
  ]
  it.each(cases)('%s', (_n, o, d, lon, asc, x, y) => {
    const [px, py] = wheelPoint(lon, 190, o, d, asc)
    expect(px).toBeCloseTo(x, 2)
    expect(py).toBeCloseTo(y, 2)
  })
})

describe('ring label spreading', () => {
  it('keeps labels ≥ 9° apart on a ring or steps them outward', () => {
    const out = spreadRingLabels([
      { item: 'a', lon: 10 },
      { item: 'b', lon: 12 },
      { item: 'c', lon: 14 },
      { item: 'd', lon: 40 },
    ])
    const byStep = new Map<number, number[]>()
    for (const l of out) byStep.set(l.step, [...(byStep.get(l.step) ?? []), l.shownLon])
    for (const list of byStep.values()) for (let i = 1; i < list.length; i++) expect((list[i] as number) - (list[i - 1] as number)).toBeGreaterThanOrEqual(9)
    expect(out.every((l) => l.step <= 2)).toBe(true)
    expect(out.find((l) => l.item === 'a')?.lon).toBe(10)
  })
})
