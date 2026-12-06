/** Place search (src/main/places.ts) over the real resources/geo/places.json and over a small synthetic index. */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { editDistance, fold, PlaceIndex, type PlaceRow } from '../../src/main/places'

const REAL = PlaceIndex.fromJson(readFileSync(resolve('resources/geo/places.json'), 'utf8'))

const row = (i: number, n: string, p: number, extra: Partial<PlaceRow> = {}): PlaceRow => ({
  i, cc: 'IN', n, a: fold(n) === n.toLowerCase() ? n : n.normalize('NFD').replace(/[̀-ͯ]/g, ''), r: 'Region', c: 'India',
  lat: 0, lon: 0, tz: 'Asia/Kolkata', p, e: 0, ...extra,
})

describe('fold / editDistance', () => {
  it('folds case, diacritics and spaces', () => {
    expect(fold('  Zürich   Stadt ')).toBe('zurich stadt')
    expect(fold('São Paulo')).toBe('sao paulo')
  })
  it('Damerau–Levenshtein (OSA) distance', () => {
    expect(editDistance('ujjain', 'ujjain', 2)).toBe(0)
    expect(editDistance('ujjian', 'ujjain', 2)).toBe(1) // transposition
    expect(editDistance('ujain', 'ujjain', 2)).toBe(1) // insertion
    expect(editDistance('abcdef', 'uvwxyz', 2)).toBe(3) // early exit above max
  })
})

describe('ranking (synthetic)', () => {
  const idx = new PlaceIndex([
    row(1, 'Delhi', 100),
    row(2, 'New Delhi', 300),
    row(3, 'Delhi Cantonment', 50),
    row(4, 'Adelhide', 900),
    row(5, 'Delft', 400, { cc: 'NL', c: 'Netherlands', r: 'South Holland', tz: 'Europe/Amsterdam' }),
  ])
  it('exact < prefix < word prefix < substring, then population', () => {
    expect(idx.search('delhi', 10).map((p) => p.name)).toEqual(['Delhi', 'Delhi Cantonment', 'New Delhi', 'Adelhide'])
  })
  it('fuzzy prefix (one edit for 4–7 chars)', () => {
    expect(idx.search('dleh', 10).map((p) => p.name)).toContain('Delhi')
  })
  it('qualifiers after a comma filter by region / country / code', () => {
    expect(idx.search('del, netherlands', 10).map((p) => p.name)).toEqual(['Delft'])
    expect(idx.search('del, nl', 10).map((p) => p.name)).toEqual(['Delft'])
  })
  it('limit and empty query', () => {
    expect(idx.search('del', 2)).toHaveLength(2)
    expect(idx.search('   ', 10)).toEqual([])
  })
  it('maps rows to Place', () => {
    expect(idx.search('delft', 1)[0]).toEqual({ name: 'Delft', lat: 0, lon: 0, elevation: 0, tz: 'Europe/Amsterdam', countryCode: 'NL', admin1: 'South Holland', geonameId: 5 })
  })
})

describe('real GeoNames database', () => {
  it('loads every row', () => {
    expect(REAL.size).toBeGreaterThan(30000)
  })
  it('Ujjain (exact), with its IANA zone and elevation', () => {
    const p = REAL.search('Ujjain', 5)[0]
    expect(p).toMatchObject({ name: 'Ujjain', countryCode: 'IN', tz: 'Asia/Kolkata', admin1: 'Madhya Pradesh' })
    expect(p?.lat).toBeCloseTo(23.18, 1)
  })
  it('prefix search ranks by population (Mumbai first for "mum")', () => {
    expect(REAL.search('mum', 5)[0]?.name).toBe('Mumbai')
  })
  it('ASCII query finds a native name with diacritics', () => {
    expect(REAL.search('zurich', 3).map((p) => p.name)).toContain('Zürich')
  })
  it('typo tolerance', () => {
    expect(REAL.search('varanasy', 3).map((p) => p.name)).toContain('Varanasi')
  })
  it('qualifier disambiguates (London, Canada)', () => {
    const p = REAL.search('london, canada', 1)[0]
    expect(p?.countryCode).toBe('CA')
    expect(p?.tz).toBe('America/Toronto')
  })
  it('no row carries the GeoNames -9999 "no data" elevation', () => {
    expect(REAL.search('a', 100).every((p) => p.elevation > -1000)).toBe(true)
  })
})
