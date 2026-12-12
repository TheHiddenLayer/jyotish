/**
 * What the birth day changes (spec docs/spec/compatibility.md §5.2.1, ruling W8 of the Wave 2A close) and the Kuja
 * cancellations' `holds` (§4.5). Expected values are hand evaluations of the §2/§3 tables on chosen Moon arcs, and a
 * brute force that samples the Moon's arc densely (not the engine's cells) for exactness and soundness.
 */
import { describe, expect, it } from 'vitest'
import type { CalcSettings, KootaName, KootaScore, KujaCancellation, KujaDosha, KujaException, MatchResult, MoonDosha, MoonDoshaException, SevenPlanetId } from '@shared/types'
import { assessKuja, type KujaInput } from '@engine/kuja'
import { ashtakoota, bhakootDosha, ganaDosha, KOOTA_NAMES, matchOfPartners, moonCellsOfArc, MOON_CELL_EDGES, moonProfile, nadiDosha, type MatchDay } from '@engine/matching'
import { partnerAt, settingsOf } from './helpers'

const S = settingsOf()

/** Day signs in which no graha is in its own or exaltation sign except where a test says (Sc: weak for all but Ma). */
const WEAK_DAY: MatchDay['signs'] = { Su: [7], Ma: [8], Me: [7], Ju: [7], Ve: [7], Sa: [7] }
const dayOf = (lo: number, hi: number, signs: Partial<MatchDay['signs']> = {}): MatchDay => ({ moonArc: { lo, hi }, signs: { ...WEAK_DAY, ...signs } })

const variesOf = (m: MatchResult): Record<KootaName, boolean | undefined> =>
  Object.fromEntries(KOOTA_NAMES.map((k) => [k, m.kootas[k].varies])) as Record<KootaName, boolean | undefined>
const doshaOf = (m: MatchResult, id: string): MatchResult['doshas'][number] => {
  const d = m.doshas.find((x) => x.ruleId === id)
  if (d === undefined) throw new Error(`no ${id}`)
  return d
}
const exceptionVaries = (m: MatchResult, dosha: string): Record<string, boolean | undefined> =>
  Object.fromEntries(doshaOf(m, dosha).exceptions.map((x) => [x.ruleId, x.varies]))

/** Deterministic 32-bit PRNG (mulberry32). */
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

describe('Moon cells (§5.2.1)', () => {
  it('110 cells: the 108 pāda starts and the vaśya half points 255° and 285°, ascending, ending at 360', () => {
    expect(MOON_CELL_EDGES).toHaveLength(111)
    expect(MOON_CELL_EDGES[0]).toBe(0)
    expect(MOON_CELL_EDGES[110]).toBe(360)
    for (let i = 1; i < MOON_CELL_EDGES.length; i++) expect(MOON_CELL_EDGES[i] as number).toBeGreaterThan(MOON_CELL_EDGES[i - 1] as number)
    expect(MOON_CELL_EDGES).toContain(255)
    expect(MOON_CELL_EDGES).toContain(285)
    for (let k = 0; k < 108; k++) expect(MOON_CELL_EDGES).toContain((10 * k) / 3)
  })

  it('the cells an arc touches: half-open at hi, and across 0° (UT-7.1(b))', () => {
    // [281, 293): Śravaṇa pāda 1 (280–283⅓), pāda 2 split at 285, pādas 3 and 4 (to 293⅓): five cells.
    const c = moonCellsOfArc(281, 293)
    expect(c.map((i) => [MOON_CELL_EDGES[i], MOON_CELL_EDGES[i + 1]])).toEqual([
      [280, 850 / 3],
      [850 / 3, 285],
      [285, 860 / 3],
      [860 / 3, 290],
      [290, 880 / 3],
    ])
    // hi on an edge: the cell that starts there is not touched; lo on an edge: the cell that starts there is.
    expect(moonCellsOfArc(280, 290).map((i) => MOON_CELL_EDGES[i])).toEqual([280, 850 / 3, 285, 860 / 3])
    // Across 0°: the last two cells and the first.
    expect(moonCellsOfArc(355, 362)).toEqual([0, 108, 109])
    expect(() => moonCellsOfArc(10, 10)).toThrow(RangeError)
    expect(() => moonCellsOfArc(10, 370)).toThrow(RangeError)
  })
})

describe('what the birth day changes (§5.2.1)', () => {
  it('two known birth times: every varies false, no open, nothing on DOSHA-KUJA', () => {
    const m = matchOfPartners(partnerAt(287, S), partnerAt(75, S), S)
    expect(Object.values(variesOf(m))).toEqual(KOOTA_NAMES.map(() => false))
    expect([m.totalVaries, m.threshold.meetsVaries, m.profiles.bride.open, m.profiles.groom.open]).toEqual([false, false, undefined, undefined])
    for (const id of ['DOSHA-NADI', 'DOSHA-BHAKOOT', 'DOSHA-GANA']) {
      expect(doshaOf(m, id).varies, id).toBe(false)
      for (const x of doshaOf(m, id).exceptions) expect(x.varies, x.ruleId).toBe(false)
    }
    expect(doshaOf(m, 'DOSHA-KUJA').varies).toBeUndefined()
  })

  it('the contract (§7, Wave 2A close): every §5.2.1 field and `holds` is required, and a Kuja row cannot carry varies', () => {
    // Type level: an optional key admits the empty object, a required one does not; these constants compile only while
    // the fields are required (a producer that omits one is then a compile error, ruling W8).
    type IsRequired<T, K extends keyof T> = Record<never, never> extends Pick<T, K> ? false : true
    type IsUndefined<T> = [T] extends [undefined] ? true : false
    const required: [
      IsRequired<KootaScore, 'varies'>,
      IsRequired<MatchResult, 'totalVaries'>,
      IsRequired<MatchResult['threshold'], 'meetsVaries'>,
      IsRequired<MoonDosha, 'varies'>,
      IsRequired<MoonDoshaException, 'varies'>,
      IsRequired<KujaCancellation, 'holds'>,
    ] = [true, true, true, true, true, true]
    const kujaNever: [IsUndefined<KujaDosha['varies']>, IsUndefined<KujaException['varies']>] = [true, true]
    expect([...required, ...kujaNever].every((x) => x)).toBe(true)
    // Run time: an unknown and a known partner; every Moon-read row says varies, no Kuja row has the key.
    const m = matchOfPartners(partnerAt(287, S, { timeKnown: false, day: dayOf(280, 292) }), partnerAt(75, S), S)
    for (const k of KOOTA_NAMES) expect(typeof m.kootas[k].varies, k).toBe('boolean')
    expect([typeof m.totalVaries, typeof m.threshold.meetsVaries]).toEqual(['boolean', 'boolean'])
    for (const d of m.doshas) {
      const moon = d.ruleId !== 'DOSHA-KUJA'
      expect('varies' in d, d.ruleId).toBe(moon)
      for (const x of d.exceptions) expect('varies' in x, x.ruleId).toBe(moon)
    }
    for (const c of [...m.kuja.bride.cancellations, ...m.kuja.groom.cancellations]) expect(['always', 'sometimes', 'never'], c.ruleId).toContain(c.holds)
  })

  it('a Moon that passes Capricorn 15° inside Śravaṇa: vaśya varies, the other kūṭas do not (hand evaluation)', () => {
    // Bride day [281, 293): Capricorn, Śravaṇa (Vaiśya, Monkey, Deva, Antya); vaśya Chatuṣpada before 285°, Jalacara
    // from it. Groom 75° (Gemini, Ārdrā 3, navāṃśa Aquarius: Śūdra, Manava, Dog, Manuṣya, Ādi; lords Mercury, Saturn).
    // Vaśya Chatuṣpada/Manava 1, Jalacara/Manava 0.5 (§2.2); bhakūṭa 6/8 all day (0, the doṣa present).
    const day = dayOf(281, 293)
    const m = matchOfPartners(partnerAt(287, S, { timeKnown: false, day }), partnerAt(75, S), S)
    expect(variesOf(m)).toEqual({ varna: false, vashya: true, tara: false, yoni: false, grahaMaitri: false, gana: false, bhakoot: false, nadi: false })
    expect([m.totalVaries, m.threshold.meetsVaries]).toEqual([true, false])
    expect(m.profiles.bride.open).toEqual({
      sign: false,
      nakshatra: false,
      pada: true,
      navamsaSign: true,
      signLord: false,
      navamsaLord: true,
      varna: false,
      vashya: true,
      yoni: false,
      gana: false,
      nadi: false,
    })
    // Bhakūṭa doṣa present all day; with different nāḍīs its rows read the bride's navāṃśa lord (Ma, Ve, Me, Mo over
    // Śravaṇa's pādas): amśeśa-maitrī with Saturn holds for Venus only; mitra-ṣaḍaṣṭaka (Cp–Ge) always; rāśi-vaśya never.
    expect([doshaOf(m, 'DOSHA-BHAKOOT').present, doshaOf(m, 'DOSHA-BHAKOOT').varies]).toEqual([true, false])
    expect(exceptionVaries(m, 'DOSHA-BHAKOOT')).toEqual({
      'BHAKOOT-X-EKADHIPATYA': false,
      'BHAKOOT-X-RASHISHA-MAITRI': false,
      'BHAKOOT-X-AMSHESHA-MAITRI': true,
      'BHAKOOT-X-AMSHESHA-BALA-MAITRI': false,
      'BHAKOOT-X-TARA-SHUDDHI': false,
      'BHAKOOT-X-RASHI-VASHYA': false,
      'BHAKOOT-X-MITRA-SHADASHTAKA': false,
      'BHAKOOT-X-SHUBHA-DVIRDVADASHA': false,
    })
    expect([doshaOf(m, 'DOSHA-NADI').varies, doshaOf(m, 'DOSHA-GANA').varies]).toEqual([false, false])
  })

  it('strength alone: one Moon cell, the navāṃśa lord Venus entering its own sign during the day', () => {
    // [285.5, 286.5): one cell (Capricorn, Śravaṇa 2, navāṃśa Taurus, lord Venus). Groom 75° (navāṃśa lord Saturn,
    // strong): amśeśa-bala-maitrī needs Venus strong, so it varies exactly when Venus's day signs are Aries and Taurus.
    const g = partnerAt(75, S, { navamsaLordStrong: true })
    const both = matchOfPartners(partnerAt(286, S, { timeKnown: false, day: dayOf(285.5, 286.5, { Ve: [0, 1] }) }), g, S)
    const taurus = matchOfPartners(partnerAt(286, S, { timeKnown: false, navamsaLordStrong: true, day: dayOf(285.5, 286.5, { Ve: [1] }) }), g, S)
    for (const m of [both, taurus]) {
      expect(Object.values(variesOf(m))).toEqual(KOOTA_NAMES.map(() => false))
      expect(Object.values(m.profiles.bride.open ?? {})).toEqual(Array(11).fill(false))
    }
    expect(exceptionVaries(both, 'DOSHA-BHAKOOT')['BHAKOOT-X-AMSHESHA-BALA-MAITRI']).toBe(true)
    expect(exceptionVaries(taurus, 'DOSHA-BHAKOOT')['BHAKOOT-X-AMSHESHA-BALA-MAITRI']).toBe(false)
    expect(doshaOf(taurus, 'DOSHA-BHAKOOT').exceptions.find((x) => x.ruleId === 'BHAKOOT-X-AMSHESHA-BALA-MAITRI')?.applies).toBe(true)
  })

  it('the Moon as navāṃśa lord (Cancer navāṃśa) reads its strength from the cell’s sign, not from day signs', () => {
    // The day signs hold no entry for the Moon. Śravaṇa 4 [290, 293⅓) is in Capricorn: the Moon weak. Groom 55°
    // (Taurus, Mṛgaśirā 1, navāṃśa Leo, lord the Sun, strong; the Sun and the Moon are mutual friends): bhakūṭa 5/9.
    const cp = matchOfPartners(partnerAt(291, S, { timeKnown: false, day: dayOf(290.5, 293) }), partnerAt(55, S, { navamsaLordStrong: true }), S)
    // Rohiṇī 4 [50, 53⅓) is in Taurus: the Moon exalted. Groom 15° (Aries, Bharaṇī 1, navāṃśa Leo, strong): 12/2.
    const ta = matchOfPartners(partnerAt(51, S, { timeKnown: false, navamsaLordStrong: true, day: dayOf(50.5, 53) }), partnerAt(15, S, { navamsaLordStrong: true }), S)
    for (const [m, applies] of [
      [cp, false],
      [ta, true],
    ] as const) {
      expect(doshaOf(m, 'DOSHA-BHAKOOT').present).toBe(true)
      const row = doshaOf(m, 'DOSHA-BHAKOOT').exceptions.find((x) => x.ruleId === 'BHAKOOT-X-AMSHESHA-BALA-MAITRI')
      expect([row?.applies, row?.varies]).toEqual([applies, false])
    }
  })

  it('no unknownTime record: every cell and sign is possible, so every profile field is open', () => {
    const m = matchOfPartners(partnerAt(10, S, { timeKnown: false }), partnerAt(200, S), S)
    expect(Object.values(m.profiles.bride.open ?? {})).toEqual(Array(11).fill(true))
    expect(Object.values(variesOf(m))).toEqual(KOOTA_NAMES.map(() => true))
    expect([m.totalVaries, m.threshold.meetsVaries]).toEqual([true, true])
  })

  it('exact over sampled Moon arcs (random days, one or both partners unknown): varies iff a sampled Moon gives two values', () => {
    const STRONG: Readonly<Record<SevenPlanetId, readonly number[]>> = { Su: [4, 0], Mo: [3, 1], Ma: [0, 7, 9], Me: [2, 5], Ju: [8, 11, 3], Ve: [1, 6, 11], Sa: [9, 10, 6] }
    const r = rng(0x5e5)
    const pick = (): number[] => {
      const a = Math.floor(r() * 12)
      return r() < 0.5 ? [a] : [a, (a + 1) % 12]
    }
    /** Moon longitudes of [lo, hi) at a step of at most 0.11° (every interior cell is at least 1⅔° wide), and the last one just below hi. */
    const samples = (lo: number, hi: number, n: number): number[] => [...Array.from({ length: n }, (_, j) => lo + ((hi - lo) * j) / n), hi - 1e-9]
    type Poss = { lon: number; st: boolean[] }
    const possOf = (lo: number, hi: number, n: number, day: MatchDay): Poss[] =>
      samples(lo, hi, n).map((lon) => {
        const p = moonProfile(lon)
        const L = p.navamsaLord
        const signs = L === 'Mo' ? [p.sign] : day.signs[L]
        return { lon, st: [...new Set(signs.map((s) => STRONG[L].includes(s)))] }
      })
    const brute = (bs: Poss[], gs: Poss[], s: CalcSettings) => {
      const pts = new Map<string, Set<number>>()
      const add = <T>(m: Map<string, Set<T>>, k: string, v: T): void => {
        const x = m.get(k) ?? new Set<T>()
        x.add(v)
        m.set(k, x)
      }
      const flags = new Map<string, Set<boolean>>()
      for (const b of bs)
        for (const g of gs) {
          const pb = moonProfile(b.lon)
          const pg = moonProfile(g.lon)
          const k = ashtakoota(pb, pg, s)
          let t = 0
          for (const n of KOOTA_NAMES) {
            add(pts, n, k[n].points)
            t += k[n].points
          }
          add(pts, 'total', t)
          add(flags, 'meets', t >= 18)
          const ds = [nadiDosha(pb, pg, k, s), ganaDosha(pb, pg, k, s)]
          for (const x of b.st) for (const y of g.st) ds.push(bhakootDosha({ profile: pb, navamsaLordStrong: x }, { profile: pg, navamsaLordStrong: y }, k, s))
          for (const d of ds) {
            add(flags, d.ruleId, d.present === true)
            if (d.present === true) for (const x of d.exceptions) add(flags, x.ruleId, x.applies === true)
          }
        }
      return { pts, flags }
    }
    let unknownBoth = 0
    for (let n = 0; n < 40; n++) {
      const both = n % 8 === 0
      const span = (): number => 11.2 + r() * 4.5
      const bLo = r() * 360
      const bHi = bLo + span()
      const gLo = r() * 360
      const gHi = gLo + span()
      const bDay = dayOf(bLo, bHi, { Su: pick(), Ma: pick(), Me: pick(), Ju: pick(), Ve: pick(), Sa: pick() })
      const gDay = dayOf(gLo, gHi, { Su: pick(), Ma: pick(), Me: pick(), Ju: pick(), Ve: pick(), Sa: pick() })
      const gLon = gLo + 0.5 * (gHi - gLo)
      const gStrong = r() < 0.5
      const bride = partnerAt(bLo + r() * (bHi - bLo), S, { timeKnown: false, day: bDay })
      const groom = both ? partnerAt(gLon, S, { timeKnown: false, day: gDay }) : partnerAt(gLon, S, { navamsaLordStrong: gStrong })
      if (both) unknownBoth++
      const m = matchOfPartners(bride, groom, S)
      const steps = both ? 150 : 400
      const { pts, flags } = brute(possOf(bLo, bHi, steps, bDay), both ? possOf(gLo, gHi, steps, gDay) : [{ lon: gLon, st: [gStrong] }], S)
      const many = (x: Set<unknown> | undefined): boolean => (x?.size ?? 0) > 1
      for (const k of KOOTA_NAMES) expect(m.kootas[k].varies, `case ${n} ${k}`).toBe(many(pts.get(k)))
      expect(m.totalVaries, `case ${n} total`).toBe(many(pts.get('total')))
      expect(m.threshold.meetsVaries, `case ${n} meets`).toBe(many(flags.get('meets')))
      for (const d of m.doshas.slice(0, 3)) {
        expect(d.varies, `case ${n} ${d.ruleId}`).toBe(many(flags.get(d.ruleId)))
        for (const x of d.exceptions) expect(x.varies, `case ${n} ${x.ruleId}`).toBe(many(flags.get(x.ruleId)))
      }
      // open: the sampled Moons of the bride's own day.
      const profs = samples(bLo, bHi, 400).map(moonProfile)
      for (const [key, open] of Object.entries(m.profiles.bride.open ?? {})) {
        expect(open, `case ${n} open ${key}`).toBe(new Set(profs.map((p) => p[key as keyof typeof p])).size > 1)
      }
    }
    expect(unknownBoth).toBe(5)
  })
})

describe('KujaCancellation.holds (§4.5)', () => {
  it('a known birth time gives always (= applies) or never, over random charts and every rule enabled', () => {
    const r = rng(0x4a)
    const all = settingsOf({ 'matching.kuja.cancellations': ['houseSign', 'leoAquarius', 'ownExalt', 'yutiJupiterMoon', 'jupiterMercury', 'cancerLeo', 'parijata', 'pisAqMc'] })
    for (let n = 0; n < 2000; n++) {
      const z = (): number => Math.floor(r() * 12)
      const input: KujaInput = { signs: { As: z(), Mo: z(), Ve: z(), Ma: z(), Ju: z(), Me: z() }, chalit: { Ma: 1, Mo: 1, Ve: 1 }, timeKnown: true, daySigns: null }
      for (const c of assessKuja(input, all).result.cancellations) {
        expect(c.holds, `case ${n} ${c.ruleId}`).toBe(c.applies ? 'always' : 'never')
      }
    }
  })

  it('no unknownTime record: every rule sometimes (§4.6 closed form)', () => {
    const k = assessKuja({ signs: { As: 0, Mo: 0, Ve: 0, Ma: 2, Ju: 5, Me: 5 }, chalit: { Ma: 1, Mo: 1, Ve: 1 }, timeKnown: false, daySigns: null }, S)
    expect(k.result.cancellations.map((c) => c.holds)).toEqual(k.result.cancellations.map(() => 'sometimes'))
  })
})
