/**
 * The note of what a drawing left out for want of room (SCOPE C21, C64; docs/spec/redesign/IK.md §6): one lead, one
 * ladder whose last rung `+N` is never dropped, so the note is never invisible.
 */
import { describe, expect, it } from 'vitest'
import { toNumerals } from '../../../../src/shared/format'
import { LEFT_LEAD, leftOutAt, leftOutRungs, leftOutText } from '../../../../src/renderer/src/instruments/kit/leftOut'
import { testTextWidth } from '../../../../src/renderer/src/model/layout'

const LEFT = ['Saturn D7 Kanyā', 'Rāhu D9 Mīna', 'Ketu D9 Kanyā']
const latin = (s: string): string => s
const width = (t: string): number => testTextWidth(t, 11, 400)

describe('leftOut (SCOPE C21, C64)', () => {
  it('words the list after the one lead every instrument writes; nothing left out has no words', () => {
    expect(LEFT_LEAD).toBe('Not drawn for want of room')
    expect(leftOutText(LEFT)).toBe('Not drawn for want of room: Saturn D7 Kanyā; Rāhu D9 Mīna; Ketu D9 Kanyā')
    expect(leftOutText([])).toBeNull()
  })

  it('its rungs widest first: the words, the count with its reason, the count, and last the compact `+N`', () => {
    const rungs = leftOutRungs(LEFT, latin)
    expect(rungs).toEqual([leftOutText(LEFT), '3 not drawn for want of room', '3 not drawn', '+3'])
    for (let k = 1; k < rungs.length; k++) expect(width(rungs[k]!), rungs[k]).toBeLessThan(width(rungs[k - 1]!))
    expect(leftOutRungs([], latin)).toEqual([])
  })

  it('writes its figures in the display’s numerals', () => {
    const deva = (s: string): string => toNumerals(s, 'devanagari')
    expect(leftOutRungs([...LEFT, ...LEFT, ...LEFT, ...LEFT].slice(0, 12), deva).slice(1)).toEqual(['१२ not drawn for want of room', '१२ not drawn', '+१२'])
  })

  it('draws the first rung that fits; where none fits, still `+N`, never nothing (C64: the note is never invisible)', () => {
    const rungs = leftOutRungs(LEFT, latin)
    expect(leftOutAt(rungs, 1000, width)).toBe(0)
    expect(leftOutAt(rungs, width(rungs[1]!), width)).toBe(1)
    expect(leftOutAt(rungs, width(rungs[1]!) - 0.1, width)).toBe(2)
    expect(leftOutAt(rungs, width('+3'), width)).toBe(3)
    expect(leftOutAt(rungs, 0, width)).toBe(3)
    expect(leftOutAt([], 1000, width)).toBe(-1)
  })
})
