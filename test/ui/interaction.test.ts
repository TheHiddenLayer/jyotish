/**
 * display §9.2 aspect announcements, §9.3 synchronised selection, §9.7 keyboard navigation vectors.
 */
import { describe, expect, it } from 'vitest'
import { aspectAnnouncement, mappedSign, navigate, selectionVisibleIn, spatialSouth, stepToken, type NavContext } from '../../src/renderer/src/model/interaction'
import { houseOfSign } from '../../src/renderer/src/model/geometry'

describe('aspect announcement (display §9.2)', () => {
  it('lagna Leo, Saturn in Leo: houses 3, 7, 10', () => {
    // Full aspects 3rd/7th/10th from Leo (5): Li (7), Aq (11), Ta (2).
    expect(aspectAnnouncement('Sa', [7, 11, 2], 5)).toBe('Saturn aspects houses 3, 7, 10 (Libra, Aquarius, Taurus)')
  })
  it('lagna Gemini, Saturn in Aries: houses 1, 5, 8', () => {
    // 3rd/7th/10th from Aries: Ge (3), Li (7), Cp (10); input order shuffled.
    expect(aspectAnnouncement('Sa', [10, 3, 7], 3)).toBe('Saturn aspects houses 1, 5, 8 (Gemini, Libra, Capricorn)')
  })
})

describe('synchronised selection (display §9.3)', () => {
  const sel = { kind: 'house' as const, h: 10, chartId: 'D1', lagnaSign: 3 }
  it('own-lagna: D1 house 10 → D9 (lagna Aq) sign Sc (8)', () => {
    expect(mappedSign(sel, 11, 'own-lagna')).toBe(8)
  })
  it('same-sign: D1 house 10 (Pi) → D9 Pi, which is D9 house 2', () => {
    const s = mappedSign(sel, 11, 'same-sign')
    expect(s).toBe(12)
    expect(houseOfSign(12, 11)).toBe(2)
  })
  it('sign selection maps to the same sign', () => {
    expect(mappedSign({ kind: 'sign', s: 5 }, 11, 'own-lagna')).toBe(5)
  })
  it('visibility follows sync.selection', () => {
    expect(selectionVisibleIn({ kind: 'graha', code: 'Ju', chartId: 'D1' }, 'D9', true)).toBe(true)
    expect(selectionVisibleIn({ kind: 'graha', code: 'Ju', chartId: 'D1' }, 'D9', false)).toBe(false)
    expect(selectionVisibleIn({ kind: 'graha', code: 'Ju', chartId: 'D1' }, 'D1', false)).toBe(true)
    expect(selectionVisibleIn(null, 'D1', true)).toBe(false)
  })
})

describe('keyboard navigation (display §9.7)', () => {
  const ctx = (style: NavContext['style'], lagnaSign = 1, mode: NavContext['mode'] = 'sequential'): NavContext => ({ style, mode, southVariant: 'regular', lagnaSign })
  it('North: focus h=12, ArrowRight → h=1', () => {
    // Lagna Ge (3): h12 = Ta (2), h1 = Ge (3).
    const next = navigate(2, 'ArrowRight', ctx('north', 3))
    expect(next).toBe(3)
    expect(houseOfSign(next ?? 0, 3)).toBe(1)
  })
  it('South: focus Pi (12), ArrowRight → Ar (1)', () => {
    expect(navigate(12, 'ArrowRight', ctx('south'))).toBe(1)
  })
  it('East: focus Ar, ArrowLeft → Pi', () => {
    expect(navigate(1, 'ArrowLeft', ctx('east'))).toBe(12)
  })
  it('Home → lagna cell, End → 7th from lagna', () => {
    expect(navigate(6, 'Home', ctx('south', 3))).toBe(3)
    expect(navigate(6, 'End', ctx('south', 3))).toBe(9)
  })
  it('digit keys: houses in North, signs in South/East', () => {
    expect(navigate(1, '1', ctx('north', 3))).toBe(3)
    expect(navigate(1, '=', ctx('north', 3))).toBe(2)
    expect(navigate(1, '0', ctx('south', 3))).toBe(10)
    expect(navigate(1, '-', ctx('east', 3))).toBe(11)
  })
  it('non-navigation keys return null', () => {
    expect(navigate(1, 'a', ctx('south'))).toBeNull()
  })
  it.each([
    [1, 'ArrowDown', 8],
    [12, 'ArrowUp', 12],
    [4, 'ArrowLeft', 11],
    [3, 'ArrowRight', 3],
  ])('spatial South: %i %s → %i', (from, key, to) => {
    expect(spatialSouth(from, key, 'regular')).toBe(to)
    expect(navigate(from, key, ctx('south', 1, 'spatial'))).toBe(to)
  })
  it('spatial falls back to sequential for North and East', () => {
    expect(navigate(1, 'ArrowDown', ctx('east', 1, 'spatial'))).toBe(2)
    expect(navigate(1, 'ArrowDown', ctx('north', 1, 'spatial'))).toBe(2)
  })
})

describe('graha focus inside the keyboard house (plan-redesign §4 U2: ↑ / ↓ between grahas)', () => {
  it('↓ enters on the first token, ↑ on the last; past either end the house again; an empty house stays', () => {
    const ids = ['As', 'Mo', 'Ju']
    expect(stepToken(ids, null, 1)).toBe('As')
    expect(stepToken(ids, null, -1)).toBe('Ju')
    expect(stepToken(ids, 'As', 1)).toBe('Mo')
    expect(stepToken(ids, 'Mo', -1)).toBe('As')
    expect(stepToken(ids, 'Ju', 1)).toBeNull()
    expect(stepToken(ids, 'As', -1)).toBeNull()
    expect(stepToken(ids, 'gone', 1)).toBe('As')
    expect(stepToken([], null, 1)).toBeNull()
  })
})

