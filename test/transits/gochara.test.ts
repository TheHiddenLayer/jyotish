/**
 * Gocara from the natal Moon (docs/spec/transits.md §5): the §5.4 evaluation restated here from the spec text (tables
 * typed from §5.2–§5.3 as written there, pair strings "11→5"), compared with the engine for random configurations
 * under all four node settings; the node variants and the input errors. The PD 26 vectors themselves (PD26-*) are in
 * external.test.ts.
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import type { GocharaRow, PlanetId, SevenPlanetId, TransitSettings } from '@shared/types'
import { gochara, GOCHARA_FAVOURABLE, GOCHARA_VEDHA, TransitError } from '@engine/transits'
import { gochara as sharedGochara, GOCHARA_FAVOURABLE as SHARED_FAVOURABLE, GOCHARA_VEDHA as SHARED_VEDHA } from '@shared/astro/gochara'
import { ITEMS as TRANSITS_META } from '../../src/renderer/src/model/settingsMeta/transits'
import { ALL } from './helpers'

/** §5.2, as printed. */
const FAV_TEXT: Record<SevenPlanetId, string> = {
  Su: '3, 6, 10, 11',
  Mo: '1, 3, 6, 7, 10, 11',
  Ma: '3, 6, 11',
  Me: '2, 4, 6, 8, 10, 11',
  Ju: '2, 5, 7, 9, 11',
  Ve: '1, 2, 3, 4, 5, 8, 9, 11, 12',
  Sa: '3, 6, 11',
}

/** §5.3 "Pairs" column, as printed. */
const PAIRS_TEXT: Record<SevenPlanetId, string> = {
  Su: '11→5, 3→9, 10→4, 6→12',
  Mo: '7→2, 1→5, 6→12, 11→8, 10→4, 3→9',
  Ma: '3→12, 11→5, 6→9',
  Sa: '3→12, 11→5, 6→9',
  Me: '2→5, 4→3, 6→9, 8→1, 10→8, 11→12',
  Ju: '2→12, 11→8, 9→10, 5→4, 7→3',
  Ve: '1→8, 2→7, 3→1, 4→10, 5→9, 8→5, 9→11, 12→6, 11→3',
}

const SEVEN: SevenPlanetId[] = ['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa']
const fav = (T: SevenPlanetId): number[] => FAV_TEXT[T].split(', ').map(Number)
const pairs = (T: SevenPlanetId): Map<number, number> =>
  new Map(PAIRS_TEXT[T].split(', ').map((p) => p.split('→').map(Number) as [number, number]))

type Variant = { gochara: TransitSettings['gochara']['nodes']; vedha: TransitSettings['vedha']['nodes'] }
const VARIANTS: Variant[] = [
  { gochara: 'asSun', vedha: 'excluded' },
  { gochara: 'asSaturn', vedha: 'excluded' },
  { gochara: 'asSun', vedha: 'included' },
  { gochara: 'asSaturn', vedha: 'included' },
]
const settingsOf = (v: Variant): { transits: TransitSettings } => ({
  transits: { sadeSati: { basis: 'sign' }, kantaka: { reference: 'moon' }, gochara: { nodes: v.gochara }, vedha: { nodes: v.vedha } },
})

const isNode = (p: PlanetId): boolean => p === 'Ra' || p === 'Ke'
const h = (from: number, to: number): number => ((((to - from) % 12) + 12) % 12) + 1

/** §5.4, restated line by line. */
function expected(moonSign: number, lagnaSign: number, signs: Record<PlanetId, number>, v: Variant): GocharaRow[] {
  const T = (p: PlanetId): SevenPlanetId => (isNode(p) ? (v.gochara === 'asSun' ? 'Su' : 'Sa') : (p as SevenPlanetId))
  const nodesIn = v.vedha === 'included'
  const subject = (p: PlanetId): boolean => !isNode(p) || nodesIn
  const obstructor = subject
  const exempt = (x: SevenPlanetId, y: SevenPlanetId): boolean => {
    const k = [x, y].sort().join('')
    return k === 'SaSu' || k === 'MeMo'
  }
  return ALL.map((p) => {
    const hm = h(moonSign, signs[p])
    const favourable = fav(T(p)).includes(hm)
    const vedhaHouse = favourable && subject(p) ? (pairs(T(p)).get(hm) ?? Number.NaN) : null
    const vedhaBy =
      vedhaHouse === null
        ? []
        : ALL.filter((q) => q !== p && obstructor(q) && !(isNode(p) && isNode(q)) && h(moonSign, signs[q]) === vedhaHouse && !exempt(T(p), T(q)))
    return { body: p, sign: signs[p], houseFromMoon: hm, houseFromLagna: h(lagnaSign, signs[p]), favourable, vedhaHouse, vedhaBy, obstructed: vedhaBy.length > 0 }
  })
}

function rng(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Ketu 6 signs from Rāhu, as in every real chart; the others anywhere. */
function signsFrom(next: () => number, rahu?: number): Record<PlanetId, number> {
  const s = {} as Record<PlanetId, number>
  for (const p of SEVEN) s[p] = Math.floor(next() * 12)
  s.Ra = rahu ?? Math.floor(next() * 12)
  s.Ke = (s.Ra + 6) % 12
  return s
}

describe('gochara (transits §5)', () => {
  it('INV-T8: the engine tables are §5.2–§5.3; every favourable house has exactly one vedha house', () => {
    for (const T of SEVEN) {
      expect([...GOCHARA_FAVOURABLE[T]], T).toEqual(fav(T))
      expect(new Map(Object.entries(GOCHARA_VEDHA[T]).map(([k, x]) => [Number(k), x])), T).toEqual(pairs(T))
      expect([...pairs(T).keys()].sort((a, b) => a - b), `${T} pairs cover the favourable houses`).toEqual([...fav(T)].sort((a, b) => a - b))
      expect(fav(T).includes(11), `${T}: every graha is good in the 11th (upānta)`).toBe(true)
    }
  })

  it.each(VARIANTS)('the §5.4 evaluation for 20 000 random configurations: nodes $gochara, vedha $vedha', (v) => {
    const next = rng(v.gochara.length * 31 + v.vedha.length)
    for (let i = 0; i < 20_000; i += 1) {
      const moon = Math.floor(next() * 12)
      const lagna = Math.floor(next() * 12)
      const signs = signsFrom(next)
      expect(gochara({ moonSign: moon, lagnaSign: lagna }, signs, settingsOf(v)), `moon ${moon} ${JSON.stringify(signs)}`).toEqual(
        expected(moon, lagna, signs, v),
      )
    }
  })

  it('nodes as the Sun (DEFAULT) are favourable in 3, 6, 10, 11; as Saturn in 3, 6, 11', () => {
    for (const [nodes, want] of [
      ['asSun', [3, 6, 10, 11]],
      ['asSaturn', [3, 6, 11]],
    ] as const) {
      const got: number[] = []
      for (let r = 0; r < 12; r += 1) {
        const signs = { Su: 0, Mo: 0, Ma: 0, Me: 0, Ju: 0, Ve: 0, Sa: 0, Ra: r, Ke: (r + 6) % 12 }
        const row = gochara({ moonSign: 0, lagnaSign: 0 }, signs, settingsOf({ gochara: nodes, vedha: 'excluded' }))[7] as GocharaRow
        expect(row.body).toBe('Ra')
        if (row.favourable) got.push(row.houseFromMoon)
      }
      expect(got, nodes).toEqual(want)
    }
  })

  it('vedha excluded (DEFAULT): the nodes neither receive nor cause vedha', () => {
    // Sun in the 3rd, its vedha house 9 holds Rāhu (Ketu then in the 3rd): no obstruction; Rāhu in the 3rd has none either
    const signs = { Su: 2, Mo: 4, Ma: 4, Me: 4, Ju: 4, Ve: 4, Sa: 4, Ra: 8, Ke: 2 }
    const rows = gochara({ moonSign: 0, lagnaSign: 0 }, signs, settingsOf({ gochara: 'asSun', vedha: 'excluded' }))
    const by = (b: PlanetId): GocharaRow => rows.find((r) => r.body === b) as GocharaRow
    expect(by('Su')).toMatchObject({ houseFromMoon: 3, favourable: true, vedhaHouse: 9, vedhaBy: [], obstructed: false })
    expect(by('Ke')).toMatchObject({ houseFromMoon: 3, favourable: true, vedhaHouse: null, vedhaBy: [], obstructed: false })
    expect(by('Ra')).toMatchObject({ houseFromMoon: 9, favourable: false, vedhaHouse: null })
  })

  it('vedha included: a node obstructs and is obstructed as T(node), keeps its exemptions, and never obstructs the other node', () => {
    const inc = (g: Variant['gochara']): { transits: TransitSettings } => settingsOf({ gochara: g, vedha: 'included' })
    // Sun in the 3rd (vedha house 9); Rāhu in the 9th obstructs it
    let rows = gochara({ moonSign: 0, lagnaSign: 0 }, { Su: 2, Mo: 4, Ma: 4, Me: 4, Ju: 4, Ve: 4, Sa: 4, Ra: 8, Ke: 2 }, inc('asSun'))
    expect(rows[0]).toMatchObject({ body: 'Su', vedhaHouse: 9, vedhaBy: ['Ra'], obstructed: true })
    // …and Ketu, in the 3rd as the Sun is, has vedha house 9 with Rāhu there: never each other
    expect(rows[8]).toMatchObject({ body: 'Ke', houseFromMoon: 3, favourable: true, vedhaHouse: 9, vedhaBy: [], obstructed: false })
    // Saturn in the 3rd (vedha house 12) with Rāhu as the Sun in the 12th: Su–Sa exempt both ways
    rows = gochara({ moonSign: 0, lagnaSign: 0 }, { Su: 4, Mo: 4, Ma: 4, Me: 4, Ju: 4, Ve: 4, Sa: 2, Ra: 11, Ke: 5 }, inc('asSun'))
    expect(rows[6]).toMatchObject({ body: 'Sa', vedhaHouse: 12, vedhaBy: [], obstructed: false })
    // the same with the nodes as Saturn: Rāhu now obstructs Saturn (no Sa–Sa exemption)
    rows = gochara({ moonSign: 0, lagnaSign: 0 }, { Su: 4, Mo: 4, Ma: 4, Me: 4, Ju: 4, Ve: 4, Sa: 2, Ra: 11, Ke: 5 }, inc('asSaturn'))
    expect(rows[6]).toMatchObject({ body: 'Sa', vedhaHouse: 12, vedhaBy: ['Ra'], obstructed: true })
    // Rāhu as the Sun in the 11th (vedha house 5): Saturn there does not obstruct it, Mars does
    rows = gochara({ moonSign: 0, lagnaSign: 0 }, { Su: 0, Mo: 0, Ma: 4, Me: 0, Ju: 0, Ve: 0, Sa: 4, Ra: 10, Ke: 4 }, inc('asSun'))
    expect(rows[7]).toMatchObject({ body: 'Ra', houseFromMoon: 11, vedhaHouse: 5, vedhaBy: ['Ma'], obstructed: true })
    // as Saturn, the Sun is exempt instead: Saturn in the 5th obstructs, the Sun does not; Ketu (7 signs on) never
    rows = gochara({ moonSign: 0, lagnaSign: 0 }, { Su: 4, Mo: 0, Ma: 0, Me: 0, Ju: 0, Ve: 0, Sa: 4, Ra: 10, Ke: 4 }, inc('asSaturn'))
    expect(rows[7]).toMatchObject({ body: 'Ra', houseFromMoon: 11, vedhaHouse: 5, vedhaBy: ['Sa'], obstructed: true })
  })

  it('nodes as Saturn with node vedha: Ketu takes Saturn’s row, so the Sun–Ketu pair is exempt both ways; Mars there is not (PD 26.3, 26.5)', () => {
    // Hand-derived from Phaladīpikā 26.3 (the Sun: 11→5, not obstructed by Saturn) and 26.5 (Mars and Saturn: 11→5;
    // Saturn not obstructed by the Sun; Mars has no exemption), with `asSaturn` = both nodes take Saturn's row (§5.2,
    // fix round 3). Natal Moon in Virgo (5): the 11th is Cancer (3), the 5th is Sagittarius (9), the 8th is Aries (0).
    const S = settingsOf({ gochara: 'asSaturn', vedha: 'included' })
    const natal = { moonSign: 5, lagnaSign: 5 }
    const base = { Mo: 0, Ma: 0, Me: 0, Ju: 0, Ve: 0, Sa: 0 }
    const row = (rows: GocharaRow[], b: PlanetId): GocharaRow => rows.find((r) => r.body === b) as GocharaRow
    // The Sun in the 11th, Ketu in its vedha house 5 (Rāhu then in the 11th with the Sun): Ketu, as Saturn, is exempt
    let rows = gochara(natal, { ...base, Su: 3, Ra: 3, Ke: 9 }, S)
    expect(row(rows, 'Su')).toMatchObject({ houseFromMoon: 11, favourable: true, vedhaHouse: 5, vedhaBy: [], obstructed: false })
    // control: Mars in the 5th as well obstructs the Sun (Ketu still does not)
    rows = gochara(natal, { ...base, Su: 3, Ma: 9, Ra: 3, Ke: 9 }, S)
    expect(row(rows, 'Su')).toMatchObject({ vedhaHouse: 5, vedhaBy: ['Ma'], obstructed: true })
    // Ketu in the 11th (Saturn's row: favourable, vedha house 5), the Sun in the 5th with Rāhu: Su exempt, Ra never
    rows = gochara(natal, { ...base, Su: 9, Ra: 9, Ke: 3 }, S)
    expect(row(rows, 'Ke')).toMatchObject({ houseFromMoon: 11, favourable: true, vedhaHouse: 5, vedhaBy: [], obstructed: false })
    rows = gochara(natal, { ...base, Su: 9, Ma: 9, Ra: 9, Ke: 3 }, S)
    expect(row(rows, 'Ke')).toMatchObject({ vedhaHouse: 5, vedhaBy: ['Ma'], obstructed: true })
  })

  it('the asSaturn option (the DISPUTED variant) is described as both nodes as Saturn, not as “Rāhu like Saturn, Ketu like Mars” (NS §2.9, a different rule)', () => {
    const meta = TRANSITS_META.find((m) => m.technical.key === 'transits.gochara.nodes')
    expect(meta).toBeDefined()
    const opt = meta?.options?.find((o) => o.value === 'asSaturn')
    const texts = [opt?.label ?? '', opt?.note ?? '', ...(meta?.disputed?.sources ?? [])]
    expect(opt?.note).toMatch(/both nodes take Saturn’s houses/)
    expect(meta?.disputed?.sources.some((x) => x.startsWith('As Saturn: both nodes take Saturn’s houses'))).toBe(true)
    for (const t of texts) expect(t, t).not.toMatch(/Mars/)
  })

  it('§5.5 node-vedha row: under node vedha each node takes the pairs of its gochara row, the Sun’s under the DEFAULT asSun and Saturn’s only under asSaturn', () => {
    // Typed from the translation, not from §5.3 or the engine. PD 26.3 (Sastri tr., Adh. XXVI śl. 3, printed p. 287):
    // the Sun in the 11th, 3rd, 10th and 6th has its vedha places in the 5th, 9th, 4th and 12th, in that order, and
    // only Saturn there does not obstruct it. PD 26.5 (śl. 5, printed pp. 287–288): Mars in the 3rd, 11th and 6th has
    // them in the 12th, 5th and 9th; Saturn likewise, and the Sun there does not obstruct Saturn. §5.4: a node under
    // `vedha.nodes = 'included'` is T(node) in both roles (a [CONVENTION]); T(node) is the Sun under the DEFAULT
    // (ruling 1), Saturn under asSaturn.
    const SUN_26_3 = new Map([[11, 5], [3, 9], [10, 4], [6, 12]])
    const SATURN_26_5 = new Map([[3, 12], [11, 5], [6, 9]])
    const natal = { moonSign: 0, lagnaSign: 0 }
    for (const [nodes, table] of [['asSun', SUN_26_3], ['asSaturn', SATURN_26_5]] as const) {
      const S = settingsOf({ gochara: nodes, vedha: 'included' })
      for (const node of ['Ra', 'Ke'] as const) {
        const got = new Map<number, number | null>()
        for (let s = 0; s < 12; s += 1) {
          const other = (s + 6) % 12 // the nodes are always 7 signs apart
          const signs = { Su: 0, Mo: 0, Ma: 0, Me: 0, Ju: 0, Ve: 0, Sa: 0, Ra: node === 'Ra' ? s : other, Ke: node === 'Ke' ? s : other }
          const r = gochara(natal, signs, S).find((x) => x.body === node) as GocharaRow
          if (r.favourable) got.set(r.houseFromMoon, r.vedhaHouse)
          else expect(r.vedhaHouse, `${nodes} ${node} in house ${r.houseFromMoon}`).toBeNull()
        }
        expect(got, `${nodes} ${node}`).toEqual(table)
      }
    }
    // DEFAULT node rule with node vedha: Rāhu (the Sun's row) in the 11th, vedha house 5. The Sun and Mars there both
    // obstruct it (26.3 exempts only Saturn); Saturn there does not; Ketu, always in the 5th from Rāhu's 11th, never does.
    const inc = settingsOf({ gochara: 'asSun', vedha: 'included' })
    const base = { Mo: 0, Me: 0, Ju: 0, Ve: 0, Ra: 10, Ke: 4 }
    let ra = gochara(natal, { ...base, Su: 4, Ma: 4, Sa: 0 }, inc)[7] as GocharaRow
    expect(ra).toMatchObject({ body: 'Ra', houseFromMoon: 11, favourable: true, vedhaHouse: 5, vedhaBy: ['Su', 'Ma'], obstructed: true })
    ra = gochara(natal, { ...base, Su: 0, Ma: 0, Sa: 4 }, inc)[7] as GocharaRow
    expect(ra).toMatchObject({ body: 'Ra', vedhaHouse: 5, vedhaBy: [], obstructed: false })
    // the same placements under the DISPUTED asSaturn: Rāhu takes Saturn's row, so the Sun is exempt and Saturn obstructs
    const incSa = settingsOf({ gochara: 'asSaturn', vedha: 'included' })
    ra = gochara(natal, { ...base, Su: 4, Ma: 4, Sa: 0 }, incSa)[7] as GocharaRow
    expect(ra).toMatchObject({ body: 'Ra', vedhaHouse: 5, vedhaBy: ['Ma'], obstructed: true })
    ra = gochara(natal, { ...base, Su: 0, Ma: 0, Sa: 4 }, incSa)[7] as GocharaRow
    expect(ra).toMatchObject({ body: 'Ra', vedhaHouse: 5, vedhaBy: ['Sa'], obstructed: true })
  })

  it('houseFromLagna is counted from the Lagna sign and is not classified', () => {
    const signs = { Su: 0, Mo: 1, Ma: 2, Me: 3, Ju: 4, Ve: 5, Sa: 6, Ra: 7, Ke: 1 }
    const a = gochara({ moonSign: 3, lagnaSign: 0 }, signs, settingsOf(VARIANTS[0] as Variant))
    const b = gochara({ moonSign: 3, lagnaSign: 9 }, signs, settingsOf(VARIANTS[0] as Variant))
    expect(a.map((r) => r.houseFromLagna)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 2])
    expect(b.map((r) => r.houseFromLagna)).toEqual([4, 5, 6, 7, 8, 9, 10, 11, 5])
    const strip = (rows: GocharaRow[]): unknown[] => rows.map(({ houseFromLagna: _ignored, ...rest }) => rest)
    expect(strip(a)).toEqual(strip(b))
  })

  it('a sign that is not an integer 0..11 is INVALID_INPUT', () => {
    const ok = { Su: 0, Mo: 1, Ma: 2, Me: 3, Ju: 4, Ve: 5, Sa: 6, Ra: 7, Ke: 1 }
    const s = settingsOf(VARIANTS[0] as Variant)
    const bad: unknown[] = [-1, 12, 1.5, Number.NaN, Number.POSITIVE_INFINITY, '3', null, undefined]
    for (const x of bad) {
      for (const f of [
        () => gochara({ moonSign: x as number, lagnaSign: 0 }, ok, s),
        () => gochara({ moonSign: 0, lagnaSign: x as number }, ok, s),
        () => gochara({ moonSign: 0, lagnaSign: 0 }, { ...ok, Ve: x as number }, s),
      ]) {
        let err: unknown = null
        try {
          f()
        } catch (e) {
          err = e
        }
        expect(err, String(x)).toBeInstanceOf(TransitError)
        expect((err as TransitError).code).toBe('INVALID_INPUT')
      }
    }
    const { Ke: _missing, ...noKetu } = ok
    expect(() => gochara({ moonSign: 0, lagnaSign: 0 }, noKetu as never, s)).toThrow(TransitError)
    // the shared module itself (the renderer's import) throws a plain RangeError, with the same message
    expect(() => sharedGochara({ moonSign: 12, lagnaSign: 0 }, ok, s)).toThrow(RangeError)
    expect(() => sharedGochara({ moonSign: 12, lagnaSign: 0 }, ok, s)).toThrow('natal.moonSign must be a sign index 0..11')
  })
})

describe('one implementation (D24): src/shared/astro/gochara.ts', () => {
  it('the engine re-exports the shared tables and returns the shared rows', () => {
    expect(GOCHARA_FAVOURABLE).toBe(SHARED_FAVOURABLE)
    expect(GOCHARA_VEDHA).toBe(SHARED_VEDHA)
    let seed = 7
    const rnd = (n: number): number => {
      seed = (seed * 1103515245 + 12345) % 2147483648
      return seed % n
    }
    for (let i = 0; i < 200; i += 1) {
      const signs = Object.fromEntries(ALL.map((p) => [p, rnd(12)])) as Record<PlanetId, number>
      const natal = { moonSign: rnd(12), lagnaSign: rnd(12) }
      for (const v of VARIANTS) expect(gochara(natal, signs, settingsOf(v))).toEqual(sharedGochara(natal, signs, settingsOf(v)))
    }
  })

  it('the shared module is DOM-safe: it imports only the shared types and the import-free houseFrom', () => {
    // the code without its comments: every import is from the shared types or from './houseFrom' (GO6, which imports
    // nothing: test/shared/houseFrom.test.ts), and nothing is loaded another way
    const src = readFileSync(resolve('src/shared/astro/gochara.ts'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '')
    const from = [...src.matchAll(/^import\s[^;]*?from\s+'([^']+)'/gms)].map((m) => m[1])
    expect(from.length).toBeGreaterThan(0)
    for (const f of from) expect(['../types', './houseFrom'], f).toContain(f)
    expect(src).not.toMatch(/require\(|import\(|sweph|node:|@engine/)
  })
})
