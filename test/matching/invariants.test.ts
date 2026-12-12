// Invariants of docs/spec/compatibility.md §9 (INV-040, INV-060 and the table, Kuja and warning checks), and the
// engine's tables against the spec text itself (so a transcription slip in either is caught).
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import type { CalcSettings, KujaResult, MatchResult, SevenPlanetId } from '@shared/types'
import { SEVEN_PLANET_IDS } from '@shared/types'
import {
  BHAKOOT_EXCEPTION_VALUES,
  GANA_EXCEPTION_VALUES,
  KUJA_CANCELLATION_VALUES,
  KUJA_REFERENCE_VALUES,
  NADI_EXCEPTION_VALUES,
} from '@shared/settings/matching'
import { signLord } from '@engine/dignity'
import { assessKuja, computeKuja, KUJA_CANCELLATION_RULES, KUJA_HOUSE_SETS, type KujaAssessment, type KujaDaySigns, type KujaInput } from '@engine/kuja'
import {
  BHAKOOT_EXCEPTIONS,
  GANA_EXCEPTIONS,
  GANA_OF_NAKSHATRA,
  GANA_TABLES,
  GANAS,
  grahaMaitriKoota,
  KOOTA_MAX,
  KOOTA_NAMES,
  kujaBasisPart,
  kujaDosha,
  MATCH_BOUNDARY_ORB_ARCMIN,
  matchOfPartners,
  MITRA_SHADASHTAKA_PAIRS,
  moonProfile,
  NADI_EXCEPTIONS,
  NADI_OF_NAKSHATRA,
  nearBoundaryWarning,
  nearestMatchBoundary,
  SHUBHA_DVIRDVADASHA_PAIRS,
  taraRemainders,
  timeUnknownWarning,
  VARNA_OF_SIGN,
  VASHYA_CLASSES,
  VASHYA_POINTS,
  vashyaClass,
  YONI_ENEMY_PAIRS,
  YONI_OF_NAKSHATRA,
  YONI_POINTS,
  YONIS,
  type MatchPartner,
} from '@engine/matching'
import { bruteKuja, kujaOf, padaCentre, partnerAt, settingsOf, signLon, SIGN_IDS, TEST_MOON_SPEED } from './helpers'

// ---------------------------------------------------------------------------------------------------
// The spec text
// ---------------------------------------------------------------------------------------------------

const SPEC = readFileSync(resolve('docs/spec/compatibility.md'), 'utf8').split('\n')

/** The markdown table rows (cells, trimmed) of the first table after the line matching `after`. */
function specTable(after: RegExp, skip = 0): string[][] {
  let i = SPEC.findIndex((l) => after.test(l))
  if (i < 0) throw new Error(`spec: no line ${String(after)}`)
  for (let n = 0; n <= skip; n++) {
    while (i < SPEC.length && !(SPEC[i] as string).startsWith('|')) i++
    if (n < skip) while (i < SPEC.length && (SPEC[i] as string).startsWith('|')) i++
  }
  const rows: string[][] = []
  for (; i < SPEC.length && (SPEC[i] as string).startsWith('|'); i++) rows.push((SPEC[i] as string).split('|').slice(1, -1).map((c) => c.trim()))
  // drop the header and the |---| line
  return rows.slice(2)
}
const num = (c: string): number => (c === '½' ? 0.5 : Number(c))

describe('engine tables equal the spec text', () => {
  it('§1.1 per sign: lord, varna, vashya class (with the Sagittarius and Capricorn halves)', () => {
    const rows = specTable(/^### 1\.1 Per sign/)
    expect(rows).toHaveLength(12)
    for (const [s, sign, lord, varna, cls] of rows as [string, string, string, string, string][]) {
      const i = Number(s)
      expect(SIGN_IDS[i]).toBe(sign)
      expect(signLord(i), sign).toBe(lord)
      expect(VARNA_OF_SIGN[i], sign).toBe(varna)
      const split = /`d < 15`: (\w+); `d ≥ 15`: (\w+)/.exec(cls)
      if (split === null) {
        expect(vashyaClass(i, 0), sign).toBe(cls)
        expect(vashyaClass(i, 29.999), sign).toBe(cls)
      } else {
        expect([vashyaClass(i, 0), vashyaClass(i, 14.999999999999998), vashyaClass(i, 15), vashyaClass(i, 29.999)], sign).toEqual([split[1], split[1], split[2], split[2]])
      }
    }
  })

  it('§1.2 per nakshatra: yoni, gana, nadi', () => {
    const rows = specTable(/^### 1\.2 Per nakṣatra/)
    expect(rows).toHaveLength(27)
    for (const [k, , yoni, gana, nadi] of rows as [string, string, string, string, string][]) {
      const i = Number(k)
      expect([YONI_OF_NAKSHATRA[i], GANA_OF_NAKSHATRA[i], NADI_OF_NAKSHATRA[i]], k).toEqual([yoni, gana, nadi])
    }
  })

  it('§2.2 vashya points, §2.4 yoni points, §2.6 the three gana tables', () => {
    const vashya = specTable(/^Points, rows = bride class/)
    expect(vashya.map((r) => r[0])).toEqual([...VASHYA_CLASSES])
    expect(vashya.map((r) => r.slice(1).map(num))).toEqual(VASHYA_POINTS.map((r) => [...r]))
    const yoni = specTable(/^### 2\.4 Yoni/)
    expect(yoni.map((r) => r[0])).toEqual([...YONIS])
    expect(yoni.map((r) => r.slice(1).map(num))).toEqual(YONI_POINTS.map((r) => [...r]))
    for (const [key, heading] of [
      ['pitambara', /^`pitambara` \(DEFAULT\)/],
      ['daivajnaManohara', /^`daivajnaManohara` — DM/],
      ['transposed', /^`transposed` — the `pitambara` table/],
    ] as const) {
      const t = specTable(heading)
      expect(t.map((r) => r[0]), key).toEqual([...GANAS])
      expect(t.map((r) => r.slice(1).map(num)), key).toEqual(GANA_TABLES[key].points.map((r) => [...r]))
    }
  })

  it('§2.5 graha maitri: the resulting 7×7 table (from the naisargika relations only)', () => {
    const rows = specTable(/^Resulting table \(symmetric/)
    expect(rows.map((r) => r[0])).toEqual([...SEVEN_PLANET_IDS])
    for (const r of rows) {
      const p = r[0] as SevenPlanetId
      const got = SEVEN_PLANET_IDS.map((q) => grahaMaitriKoota(lordProfile(p), lordProfile(q)).points)
      expect(got, p).toEqual(r.slice(1).map(num))
    }
  })

  it('§3, §4.4 rule catalogs are in the settings catalog order', () => {
    expect(KUJA_CANCELLATION_RULES.map((r) => r.value)).toEqual([...KUJA_CANCELLATION_VALUES])
    expect(NADI_EXCEPTIONS.map((r) => r.value)).toEqual([...NADI_EXCEPTION_VALUES])
    expect(BHAKOOT_EXCEPTIONS.map((r) => r.value)).toEqual([...BHAKOOT_EXCEPTION_VALUES])
    expect(GANA_EXCEPTIONS.map((r) => r.value)).toEqual([...GANA_EXCEPTION_VALUES])
  })

  it('§3.1–§3.3, §4.4 rule IDs and source strings equal the spec tables', () => {
    const fromSpec = (heading: RegExp, idCol: number, srcCol: number): [string, string][] =>
      specTable(heading).map((r) => [(r[idCol] as string).replace(/`/g, ''), (r[srcCol] as string).replace(/`/g, '')])
    expect(NADI_EXCEPTIONS.map((r) => [r.ruleId, r.source])).toEqual(fromSpec(/^### 3\.1 Nāḍī doṣa/, 1, 3))
    expect(BHAKOOT_EXCEPTIONS.map((r) => [r.ruleId, r.source])).toEqual(fromSpec(/^### 3\.2 Bhakūṭa doṣa/, 1, 3))
    expect(GANA_EXCEPTIONS.map((r) => [r.ruleId, r.source])).toEqual(fromSpec(/^### 3\.3 Gaṇa doṣa/, 1, 3))
    expect(KUJA_CANCELLATION_RULES.map((r) => [r.ruleId, r.source])).toEqual(fromSpec(/^### 4\.4 Cancellation catalog/, 1, 4))
    const defaults = specTable(/^### 4\.4 Cancellation catalog/).map((r) => r[2])
    const s = settingsOf()
    expect(KUJA_CANCELLATION_RULES.map((r) => (s.matching.kuja.cancellations.includes(r.value) ? 'on' : 'off'))).toEqual(defaults)
    const samya = specTable(/^### 3\.4 Kuja doṣa at the match level/)
    const m = matchOfPartners(partnerAt(10, s, kujaWith({ Ma: 0, As: 0 }, s)), partnerAt(100, s, kujaWith({ Ma: 0, As: 0 }, s)), s)
    expect(m.doshas[3]?.exceptions.map((e) => [e.ruleId, e.source])).toEqual(samya.map((r) => [(r[0] as string).replace(/`/g, ''), (r[2] as string).replace(/`/g, '')]))
  })
})

const LORD_SIGN: Record<SevenPlanetId, number> = { Su: 4, Mo: 3, Ma: 0, Me: 2, Ju: 8, Ve: 1, Sa: 9 }
const lordProfile = (p: SevenPlanetId) => moonProfile(signLon(LORD_SIGN[p]))

function kujaWith(signs: Partial<KujaInput['signs']>, s: CalcSettings): Pick<MatchPartner, 'kuja' | 'kujaStatus'> {
  const sg = { As: 6, Mo: 6, Ve: 6, Ma: 6, Ju: 6, Me: 6, ...signs }
  const bh = (x: number): number => ((x - sg.As + 12) % 12) + 1
  return kujaOf(assessKuja({ signs: sg, chalit: { Ma: bh(sg.Ma), Mo: bh(sg.Mo), Ve: bh(sg.Ve) }, timeKnown: true, daySigns: null }, s))
}

// ---------------------------------------------------------------------------------------------------
// INV-040 over every pair of 216 Moons (two per pada), under the default and variant settings
// ---------------------------------------------------------------------------------------------------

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

/** 216 Moons: ¼ and ¾ through every pada (both vaśya halves of Sg and Cp occur). */
const LONS: number[] = Array.from({ length: 216 }, (_, i) => ((Math.floor(i / 2) + (i % 2 === 0 ? 0.25 : 0.75)) * 10) / 3)

/** One synthetic partner per Moon, with a varied (deterministic) natal Kuja and navāṃśa-lord strength. */
function partners(s: CalcSettings): MatchPartner[] {
  const r = rng(40)
  return LONS.map((lon) => {
    const pick = (): number => Math.floor(r() * 12)
    const kuja = kujaWith({ As: pick(), Mo: moonProfile(lon).sign, Ve: pick(), Ma: pick(), Ju: pick(), Me: pick() }, s)
    return partnerAt(lon, s, { ...kuja, navamsaLordStrong: r() < 0.5 })
  })
}

const VARIANTS: Record<string, Record<string, unknown>> = {
  default: {},
  'half / brideToGroom / DM': { 'matching.ashtakoota.varnaSame': 'half', 'matching.ashtakoota.taraDirection': 'brideToGroom', 'matching.ashtakoota.ganaTable': 'daivajnaManohara' },
  'transposed, no exceptions': {
    'matching.ashtakoota.ganaTable': 'transposed',
    'matching.doshas.nadiExceptions': [],
    'matching.doshas.bhakootExceptions': [],
    'matching.doshas.ganaExceptions': [],
  },
  'exception subsets, shuffled': {
    'matching.doshas.nadiExceptions': ['padaBheda', 'rashiAikya'],
    'matching.doshas.bhakootExceptions': ['shubhaDvirdvadasha', 'taraShuddhi', 'ekadhipatya'],
    'matching.doshas.ganaExceptions': ['rashiAikya', 'lordsMaitri'],
  },
}

const SYMMETRIC_KOOTAS = ['tara', 'yoni', 'grahaMaitri', 'bhakoot', 'nadi'] as const
const swapHalves = (basis: string): string => basis.split('/').reverse().join('/')

describe('INV-040 (compatibility §9)', () => {
  for (const [name, patch] of Object.entries(VARIANTS)) {
    it(`every pair of 216 Moons, both role orders: ${name}`, () => {
      const s = settingsOf(patch)
      const ps = partners(s)
      const both = s.matching.ashtakoota.taraDirection === 'both'
      const taraValues = new Set<number>()
      let n = 0
      const enabledIds = (catalog: readonly { value: string; ruleId: string }[], enabled: readonly string[]): string[] =>
        catalog.filter((r) => enabled.includes(r.value)).map((r) => r.ruleId)
      const expectedIds = [
        enabledIds(NADI_EXCEPTIONS, s.matching.doshas.nadiExceptions),
        enabledIds(BHAKOOT_EXCEPTIONS, s.matching.doshas.bhakootExceptions),
        enabledIds(GANA_EXCEPTIONS, s.matching.doshas.ganaExceptions),
        ['KUJA-X-SAMYA', 'KUJA-X-NATAL-CANCELLED'],
      ]
      for (let i = 0; i < ps.length; i++) {
        for (let j = i; j < ps.length; j++) {
          const m = matchOfPartners(ps[i] as MatchPartner, ps[j] as MatchPartner, s)
          const w = matchOfPartners(ps[j] as MatchPartner, ps[i] as MatchPartner, s)
          for (const r of [m, w]) checkOne(r, expectedIds)
          for (const k of SYMMETRIC_KOOTAS) {
            if (k === 'tara' && !both) continue
            if (m.kootas[k].points !== w.kootas[k].points) expect(`${k} ${i}/${j}: ${m.kootas[k].points} vs ${w.kootas[k].points}`).toBe('symmetric')
          }
          for (const k of KOOTA_NAMES) {
            if (k === 'varna' || k === 'vashya' || k === 'gana') continue
            if (k === 'yoni' || k === 'grahaMaitri') continue // the basis names the two partners' values, swapped below
            if (swapHalves(m.kootas[k].basis) !== w.kootas[k].basis) expect(`${k} basis ${m.kootas[k].basis} vs ${w.kootas[k].basis}`).toBe('swapped')
          }
          expect.soft(swapHalves(m.kootas.yoni.basis)).toBe(w.kootas.yoni.basis)
          for (const [d, dw] of m.doshas.map((x, q) => [x, w.doshas[q]] as const)) {
            if (dw === undefined || d.present !== dw.present || swapHalves(d.basis) !== dw.basis || JSON.stringify(d.exceptions) !== JSON.stringify(dw.exceptions)) {
              expect({ pair: [i, j], d, dw }).toBe('doṣa unchanged under the swap')
            }
          }
          taraValues.add(m.kootas.tara.points)
          n++
        }
      }
      expect(n).toBe((216 * 217) / 2)
      expect([...taraValues].sort()).toEqual(both ? [1.5, 3] : [0, 3])
    })
  }

  function checkOne(r: MatchResult, expectedIds: string[][]): void {
    let sum = 0
    let maxSum = 0
    const keys = Object.keys(r.kootas)
    if (keys.join() !== KOOTA_NAMES.join()) expect(keys).toEqual(KOOTA_NAMES)
    for (const k of KOOTA_NAMES) {
      const c = r.kootas[k]
      if (c.max !== KOOTA_MAX[k] || !(c.points >= 0 && c.points <= c.max) || !Number.isInteger(c.points * 2)) expect({ k, c }).toBe('in [0, max], a multiple of 0.5')
      sum += c.points
      maxSum += c.max
    }
    if (maxSum !== 36 || r.max !== 36 || r.total !== sum || r.threshold.value !== 18 || r.threshold.meets !== r.total >= 18 || r.partial !== true) {
      expect({ total: r.total, sum, threshold: r.threshold, partial: r.partial }).toBe('consistent')
    }
    const ids = r.doshas.map((d) => d.ruleId)
    if (ids.join() !== 'DOSHA-NADI,DOSHA-BHAKOOT,DOSHA-GANA,DOSHA-KUJA') expect(ids).toEqual(['DOSHA-NADI', 'DOSHA-BHAKOOT', 'DOSHA-GANA', 'DOSHA-KUJA'])
    for (const [q, d] of r.doshas.entries()) {
      const want = d.present !== false ? (expectedIds[q] as string[]) : []
      if (d.exceptions.map((e) => e.ruleId).join() !== want.join()) expect(d.exceptions.map((e) => e.ruleId)).toEqual(want)
    }
    // present ⇔ the kūṭa condition (§3.1–§3.3)
    const [nadi, bhak, gana] = r.doshas
    const b = r.profiles.bride
    const g = r.profiles.groom
    if (nadi?.present !== (r.kootas.nadi.points === 0) || bhak?.present !== (r.kootas.bhakoot.points === 0) || gana?.present !== ((b.gana === 'Rakshasa') !== (g.gana === 'Rakshasa'))) {
      expect(r.doshas).toBe('present as §3 defines')
    }
  }

  it('a doṣa never changes the total or the threshold (the exceptions only list)', () => {
    const on = settingsOf()
    const off = settingsOf(VARIANTS['transposed, no exceptions'])
    const offNoGana = settingsOf({ ...VARIANTS['transposed, no exceptions'], 'matching.ashtakoota.ganaTable': 'pitambara' })
    const pOn = partners(on)
    const pOff = partners(offNoGana)
    for (let i = 0; i < 216; i += 7) {
      for (let j = 0; j < 216; j += 5) {
        const a = matchOfPartners(pOn[i] as MatchPartner, pOn[j] as MatchPartner, on)
        const z = matchOfPartners(pOff[i] as MatchPartner, pOff[j] as MatchPartner, offNoGana)
        expect([a.total, a.threshold, a.kootas]).toEqual([z.total, z.threshold, z.kootas])
      }
    }
    expect(off.matching.doshas.nadiExceptions).toEqual([])
  })

  it('the gaṇa doṣa does not depend on the gaṇa table (§3.3)', () => {
    for (const table of ['pitambara', 'daivajnaManohara', 'transposed'] as const) {
      const s = settingsOf({ 'matching.ashtakoota.ganaTable': table })
      for (let i = 0; i < 27; i++) {
        for (let j = 0; j < 27; j++) {
          const m = matchOfPartners(partnerAt(padaCentre(i * 4), s), partnerAt(padaCentre(j * 4), s), s)
          const want = (GANA_OF_NAKSHATRA[i] === 'Rakshasa') !== (GANA_OF_NAKSHATRA[j] === 'Rakshasa')
          expect(m.doshas[2]?.present, `${table} ${i}/${j}`).toBe(want)
        }
      }
    }
  })
})

// ---------------------------------------------------------------------------------------------------
// INV-060 and the §2.3 Tara proof
// ---------------------------------------------------------------------------------------------------

describe('INV-060 (Graha Maitri reads only the naisargika table)', () => {
  it('(A, B) and (B, A) give the same score; Su–Mo = 5; the score depends only on the two sign lords', () => {
    for (const p of SEVEN_PLANET_IDS) {
      for (const q of SEVEN_PLANET_IDS) {
        const pq = grahaMaitriKoota(lordProfile(p), lordProfile(q))
        const qp = grahaMaitriKoota(lordProfile(q), lordProfile(p))
        expect(pq.points, `${p}/${q}`).toBe(qp.points)
        // every Moon whose sign lords are (p, q) scores the same
        for (let a = 0; a < 108; a += 1) {
          const bp = moonProfile(padaCentre(a))
          if (bp.signLord !== p) continue
          for (let c = 0; c < 108; c += 3) {
            const gp = moonProfile(padaCentre(c))
            if (gp.signLord === q) expect(grahaMaitriKoota(bp, gp).points).toBe(pq.points)
          }
        }
      }
    }
    expect(grahaMaitriKoota(lordProfile('Su'), lordProfile('Mo')).points).toBe(5)
    expect(grahaMaitriKoota(lordProfile('Mo'), lordProfile('Su')).points).toBe(5)
  })
})

describe('§2.3 Tara: r_gb ≡ 2 − r_bg (mod 9), so 0 is unreachable under "both"', () => {
  it('the spec table holds for all 27 × 27 nakshatra pairs', () => {
    const rows = specTable(/^\| r_bg \| 1 \| 2 \|/, 0)
    // specTable drops two rows (header, rule): here the header is the r_bg row and the rule line follows it.
    const all = [SPEC.find((l) => l.startsWith('| r_bg |')) as string, ...rows.map((r) => `| ${r.join(' | ')} |`)]
    const cells = all.map((l) => l.split('|').slice(2, -1).map((c) => c.trim()))
    const rBg = (cells[0] as string[]).map(Number)
    const rGb = (cells[1] as string[]).map(Number)
    const pts = (cells[2] as string[]).map(Number)
    const mapGb = new Map(rBg.map((r, i) => [r, rGb[i]]))
    const mapPts = new Map(rBg.map((r, i) => [r, pts[i]]))
    const s = settingsOf()
    for (let i = 0; i < 27; i++) {
      for (let j = 0; j < 27; j++) {
        const b = moonProfile(padaCentre(i * 4))
        const g = moonProfile(padaCentre(j * 4))
        const t = taraRemainders(b, g)
        expect(t.rGb, `${i}/${j}`).toBe(mapGb.get(t.rBg))
        expect(matchOfPartners(partnerAt(padaCentre(i * 4), s), partnerAt(padaCentre(j * 4), s), s).kootas.tara.points).toBe(mapPts.get(t.rBg))
      }
    }
  })
})

// ---------------------------------------------------------------------------------------------------
// Table properties (§9)
// ---------------------------------------------------------------------------------------------------

describe('table properties (compatibility §9)', () => {
  it('Yoni: symmetric, diagonal 4, zero exactly on the seven MC 6.26 pairs', () => {
    const enemy = new Set(YONI_ENEMY_PAIRS.flatMap(([a, b]) => [`${a}/${b}`, `${b}/${a}`]))
    expect(enemy.size).toBe(14)
    for (const [i, a] of YONIS.entries()) {
      for (const [j, b] of YONIS.entries()) {
        const v = YONI_POINTS[i]?.[j]
        expect(v, `${a}/${b}`).toBe(YONI_POINTS[j]?.[i])
        if (i === j) expect(v, a).toBe(4)
        expect(v === 0, `${a}/${b}`).toBe(enemy.has(`${a}/${b}`))
      }
    }
  })

  it('Vashya halves: 14.999… Manava, 15 Chatushpada in Sagittarius; 15 Jalachara in Capricorn', () => {
    expect(vashyaClass(8, 14.999999999999998)).toBe('Manava')
    expect(vashyaClass(8, 15)).toBe('Chatushpada')
    expect(vashyaClass(9, 14.999999999999998)).toBe('Chatushpada')
    expect(vashyaClass(9, 15)).toBe('Jalachara')
    expect(moonProfile(255).vashya).toBe('Chatushpada')
    expect(moonProfile(285).vashya).toBe('Jalachara')
    expect(moonProfile(254.99999999999997).vashya).toBe('Manava')
  })

  it('Vashya is symmetric except the Manava–Keeta pair (directional, INV-040)', () => {
    const asym: string[] = []
    for (const [i, a] of VASHYA_CLASSES.entries()) for (const [j, b] of VASHYA_CLASSES.entries()) if (VASHYA_POINTS[i]?.[j] !== VASHYA_POINTS[j]?.[i]) asym.push(`${a}/${b}`)
    expect(asym).toEqual(['Manava/Keeta', 'Keeta/Manava'])
  })

  it('§3.2 pair lists: the parity characterisations', () => {
    const even = (s: number): boolean => (s + 1) % 2 === 0 // an even sign number
    for (let a = 0; a < 12; a++) {
      for (let b = 0; b < 12; b++) {
        const inList = (l: readonly (readonly [number, number])[]): boolean => l.some(([x, y]) => (x === a && y === b) || (x === b && y === a))
        const c = ((b - a + 12) % 12) + 1 // count from a to b
        // 6/8: the sign from which the other is the 6th; 2/12: the sign from which the other is the 2nd.
        const sixthFrom = c === 6 ? a : c === 8 ? b : null
        const secondFrom = c === 2 ? a : c === 12 ? b : null
        expect(inList(MITRA_SHADASHTAKA_PAIRS), `${SIGN_IDS[a]}–${SIGN_IDS[b]}`).toBe(sixthFrom !== null && even(sixthFrom))
        expect(inList(SHUBHA_DVIRDVADASHA_PAIRS), `${SIGN_IDS[a]}–${SIGN_IDS[b]}`).toBe(secondFrom !== null && even(secondFrom))
      }
    }
  })

  it('maxima are 1..8 and sum to 36', () => {
    expect(KOOTA_NAMES.map((k) => KOOTA_MAX[k])).toEqual([1, 2, 3, 4, 5, 6, 7, 8])
  })
})

// ---------------------------------------------------------------------------------------------------
// Kuja (§4, §9)
// ---------------------------------------------------------------------------------------------------

describe('natal Kuja invariants (compatibility §4, §9)', () => {
  const variants: Record<string, Record<string, unknown>> = {
    default: {},
    'dhaneVyaye chalit Mo,Ve all rules': {
      'matching.kuja.houseSet': 'dhaneVyaye',
      'matching.kuja.houseBasis': 'chalit',
      'matching.kuja.references': ['Ve', 'Mo'],
      'matching.kuja.cancellations': [...KUJA_CANCELLATION_VALUES].reverse(),
    },
    'union As none': { 'matching.kuja.houseSet': 'union', 'matching.kuja.references': ['As'], 'matching.kuja.cancellations': [] },
  }
  /** 1 or 2 consecutive signs from `s` (a planet that may cross one sign boundary during the day), sometimes 3 for the Moon. */
  const daySignsFrom = (r: () => number, s: number, max: number): number[] => {
    const n = 1 + Math.floor(r() * max)
    const start = s - Math.floor(r() * n)
    return [...new Set(Array.from({ length: n }, (_, i) => (((start + i) % 12) + 12) % 12))].sort((a, b) => a - b)
  }
  for (const [name, patch] of Object.entries(variants)) {
    it(`5000 random charts, known and unknown time (with and without day signs): ${name}`, () => {
      const s = settingsOf(patch)
      const r = rng(11)
      const pick = (): number => Math.floor(r() * 12)
      const houses = KUJA_HOUSE_SETS[s.matching.kuja.houseSet]
      const enabledRules = KUJA_CANCELLATION_RULES.filter((x) => s.matching.kuja.cancellations.includes(x.value)).map((x) => x.ruleId)
      const configured = KUJA_REFERENCE_VALUES.filter((x) => s.matching.kuja.references.includes(x))
      const all12 = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]
      let brute = 0
      for (let n = 0; n < 5000; n++) {
        const timeKnown = n % 5 !== 0
        const signs = { As: pick(), Mo: pick(), Ve: pick(), Ma: pick(), Ju: pick(), Me: pick() }
        const noDay = !timeKnown && n % 25 === 0
        const daySigns = timeKnown || noDay
          ? null
          : { Mo: daySignsFrom(r, signs.Mo, 3), Ma: daySignsFrom(r, signs.Ma, 2), Ve: daySignsFrom(r, signs.Ve, 2), Ju: daySignsFrom(r, signs.Ju, 2), Me: daySignsFrom(r, signs.Me, 2) }
        const input: KujaInput = { signs, chalit: { Ma: pick() + 1, Mo: pick() + 1, Ve: pick() + 1 }, timeKnown, daySigns }
        const a = assessKuja(input, s)
        const k = a.result
        expect(computeKuja(input, s)).toEqual(k)
        expect(k.houses).toEqual([...houses])
        expect(k.references).toEqual(configured)
        const unavailable = configured.filter((x) => !timeKnown && (noDay || s.matching.kuja.houseBasis === 'chalit' || x === 'As'))
        expect(k.unavailable).toEqual(unavailable)
        expect(Object.keys(k.byReference)).toEqual(configured) // every configured reference (§4.5)
        for (const ref of configured) {
          const e = k.byReference[ref]
          if (e === undefined) throw new Error('missing reference')
          expect(e.houses.length > 0 && e.houses.every((h, i) => Number.isInteger(h) && h >= 1 && h <= 12 && (i === 0 || h > (e.houses[i - 1] as number)))).toBe(true)
          if (unavailable.includes(ref)) expect(e.houses).toEqual(all12)
          const inCount = e.houses.filter((h) => houses.includes(h)).length
          expect(e.inSet).toBe(inCount === e.houses.length ? true : inCount === 0 ? false : null)
          if (e.inSet === false) {
            expect(e.cancelledBy).toEqual([])
            expect(e.cancelled).toBe(false)
          }
          if (e.cancelledBy.length > 0) expect(e.cancelled).toBe(true)
          expect(e.cancelledBy).toEqual(enabledRules.filter((id) => e.cancelledBy.includes(id))) // catalog order, enabled only
          if (timeKnown) {
            expect(e.houses).toHaveLength(1)
            expect(e.cancelled).toBe(e.cancelledBy.length > 0)
          }
        }
        expect(k.cancellations.map((c) => c.ruleId)).toEqual(enabledRules)
        for (const c of k.cancellations) {
          expect(c.applies).toBe(c.references.length > 0)
          expect(c.references).toEqual(configured.filter((ref) => k.byReference[ref]?.cancelledBy.includes(c.ruleId)))
        }
        // has(P): true whenever a reference is certainly in the set; false exactly when every one is certainly out (§3.4).
        const ins = configured.map((ref) => k.byReference[ref]?.inSet)
        if (ins.includes(true)) expect(a.has).toBe(true)
        expect(a.has === false).toBe(ins.every((x) => x === false))
        if (timeKnown) expect([typeof a.has, typeof a.cancelled]).toEqual(['boolean', 'boolean'])
        // The literal §4.3/§4.5 enumeration (test helper) agrees with the engine's §4.6 computation.
        if (!noDay && n % 7 === 0) {
          brute++
          const b = bruteKuja(input, s)
          expect(k, `case ${n}`).toEqual(b.result)
          expect([a.has, a.cancelled], `case ${n}`).toEqual([b.has, b.cancelled])
        }
      }
      expect(brute).toBeGreaterThan(600)
    })
  }

  it('whole sign from the Lagna equals the chart house of Mars; chalit counts from bhāva 1 for the Lagna', () => {
    const s = settingsOf({ 'matching.kuja.houseSet': 'union' })
    for (let as = 0; as < 12; as++) {
      for (let ma = 0; ma < 12; ma++) {
        const k = computeKuja({ signs: { As: as, Mo: 0, Ve: 0, Ma: ma, Ju: 0, Me: 0 }, chalit: { Ma: 5, Mo: 9, Ve: 12 }, timeKnown: true, daySigns: null }, s)
        expect(k.byReference.As?.houses).toEqual([((ma - as + 12) % 12) + 1])
      }
    }
    const c = computeKuja({ signs: { As: 3, Mo: 0, Ve: 0, Ma: 7, Ju: 0, Me: 0 }, chalit: { Ma: 5, Mo: 9, Ve: 12 }, timeKnown: true, daySigns: null }, settingsOf({ 'matching.kuja.houseBasis': 'chalit' }))
    expect([c.byReference.As?.houses, c.byReference.Mo?.houses, c.byReference.Ve?.houses]).toEqual([[5], [9], [6]])
  })
})

// ---------------------------------------------------------------------------------------------------
// Warnings (§5)
// ---------------------------------------------------------------------------------------------------

describe('MATCH_NEAR_BOUNDARY (compatibility §5.1)', () => {
  const B: { lon: number; kind: string }[] = [
    ...Array.from({ length: 27 }, (_, k) => ({ lon: (40 * k) / 3, kind: k % 9 === 0 ? 'sign+nakshatra' : 'nakshatra' })),
    ...[1, 2, 3, 5, 6, 7, 9, 10, 11].map((k) => ({ lon: 30 * k, kind: 'sign' })),
    { lon: 255, kind: 'vashyaHalf' },
    { lon: 285, kind: 'vashyaHalf' },
  ]
  /** b + d degrees, wrapped only when it leaves [0, 360) (so a point near 0° keeps its full precision). */
  const at = (b: number, dDeg: number): number => {
    const v = b + dDeg
    return v < 0 ? v + 360 : v >= 360 ? v - 360 : v
  }
  const V = TEST_MOON_SPEED // 12 °/day: the §5.1 time over an arc of a′ is exactly 2a minutes

  it('fires at 9.99′ and not at 10.01′, on both sides of every boundary of every kind', () => {
    for (const b of B) {
      for (const side of [-1, 1]) {
        const near = nearBoundaryWarning('groom', at(b.lon, (side * 9.99) / 60), V)
        expect(near?.data, `${b.lon} ${side}`).toMatchObject({ partner: 'groom', boundaryLon: b.lon, kind: b.kind })
        expect(Math.abs((near?.data?.['arcmin'] as number) - 9.99)).toBeLessThan(1e-9)
        expect(nearBoundaryWarning('groom', at(b.lon, (side * 10.01) / 60), V), `${b.lon} ${side}`).toBeNull()
      }
    }
  })

  it('strict at the orb: the first double whose computed arc is ≥ 10′ does not fire, the double before it does', () => {
    for (const b of B) {
      for (const side of [-1, 1]) {
        const away = (v: number): number => (side > 0 ? nextUp(v) : nextDown(v))
        const toward = (v: number): number => (side > 0 ? nextDown(v) : nextUp(v))
        // Start at the double nearest b ± 10′, then move by single ulps to the first double whose arc is ≥ 10′.
        let x = at(b.lon, (side * 10) / 60)
        let guard = 0
        while (nearestMatchBoundary(x).arcmin < MATCH_BOUNDARY_ORB_ARCMIN && guard++ < 64) x = away(x)
        while (nearestMatchBoundary(toward(x)).arcmin >= MATCH_BOUNDARY_ORB_ARCMIN && guard++ < 128) x = toward(x)
        expect(guard, `${b.lon} ${side}`).toBeLessThan(128)
        const inside = toward(x)
        expect(nearestMatchBoundary(x).arcmin).toBeGreaterThanOrEqual(10)
        expect(nearestMatchBoundary(inside).arcmin).toBeLessThan(10)
        expect(nearBoundaryWarning('bride', x, V), `${b.lon} ${side}`).toBeNull()
        expect(nearBoundaryWarning('bride', inside, V), `${b.lon} ${side}`).not.toBeNull()
      }
    }
  })

  it('0° and 360° are one boundary; the data are as §5.1 lists them', () => {
    const w = nearBoundaryWarning('bride', 359.95, V)
    expect(w).toMatchObject({ code: 'MATCH_NEAR_BOUNDARY', severity: 'warning', source: 'compatibility §5.1' })
    expect(Object.keys(w?.data ?? {})).toEqual(['partner', 'moonLon', 'boundaryLon', 'kind', 'arcmin'])
    expect(w?.data).toMatchObject({ partner: 'bride', moonLon: 359.95, boundaryLon: 0, kind: 'sign+nakshatra' })
    // pada boundaries are not boundaries here
    expect(nearBoundaryWarning('groom', 10 / 3 + 0.01, V)).toBeNull()
  })

  it('the message, every part of the §5.1 template (hand arithmetic at 12 °/day: t = 2·arcmin minutes)', () => {
    const msg = (lon: number, speed = V): string | undefined => nearBoundaryWarning('groom', lon, speed)?.message
    // 3′ before 0° (t = 6): "before", "later", the sign-and-nakṣatra phrase, the boundary as Ar 00°00′.
    expect(nearBoundaryWarning('bride', 359.95, V)?.message).toBe(
      "The bride's Moon is 3.0′ before the sign and nakṣatra boundary at Ar 00°00′; a birth time about 6 minutes later would put it on the other side, which could change the kūṭa scores.",
    )
    // TIWARI case 23's groom Moon (1.875′ before Viśākhā): at 12 °/day t = 3.75, about 4 minutes.
    expect(msg(199.968744)).toBe(
      "The groom's Moon is 1.8′ before the nakṣatra boundary at Li 20°00′; a birth time about 4 minutes later would put it on the other side, which could change the kūṭa scores.",
    )
    // 3′ past Sg 15° (t = 6): "past", "earlier", and only the vaśya score changes at a vaśya half point.
    expect(msg(255.05)).toBe(
      "The groom's Moon is 3.0′ past the vaśya half-sign boundary at Sg 15°00′; a birth time about 6 minutes earlier would put it on the other side, which could change the vaśya score.",
    )
    expect(msg(284.95)).toContain('3.0′ before the vaśya half-sign boundary at Cp 15°00′; a birth time about 6 minutes later')
    expect(msg(60.1)).toContain('6.0′ past the sign boundary at Ge 00°00′; a birth time about 12 minutes earlier')
    expect(msg(13.401)).toContain('4.0′ past the nakṣatra boundary at Ar 13°20′; a birth time about 8 minutes earlier') // 4.06′, t = 8.12
    // At 9.99′ the time is about 20 minutes (t = 19.98); at a fast Moon (15 °/day) about 16 (t = 15.984).
    expect(msg(at(200, -9.99 / 60))).toContain('9.9′ before the nakṣatra boundary at Li 20°00′; a birth time about 20 minutes later')
    expect(msg(at(200, -9.99 / 60), 15)).toContain('a birth time about 16 minutes later')
    // < 0.1′: "less than 0.1′" (never "0.0′"); the time then is less than a minute (t < 1).
    expect(msg(120.0001)).toBe(
      "The groom's Moon is less than 0.1′ past the sign and nakṣatra boundary at Le 00°00′; a birth time less than a minute earlier would put it on the other side, which could change the kūṭa scores.",
    )
    expect(msg(285)).toContain('less than 0.1′ past the vaśya half-sign boundary at Cp 15°00′; a birth time less than a minute earlier') // on b*: past
    expect(msg(at(285, -0.05 / 60))).toContain('less than 0.1′ before the vaśya half-sign boundary at Cp 15°00′; a birth time less than a minute later')
    expect(msg(at(285, -0.15 / 60))).toContain('0.1′ before the vaśya half-sign boundary') // 0.15′ truncates to 0.1′
    expect(msg(at(285, -0.15 / 60))).not.toContain('less than 0.1′')
    // The minute count: t < 1 → less than a minute; [1, 1.5) → about 1 minute (singular); 1.5 → about 2 (floor(t + ½)).
    expect(msg(at(200, -0.4 / 60))).toContain('a birth time less than a minute later') // t = 0.8
    expect(msg(at(200, -0.6 / 60))).toContain('a birth time about 1 minute later') // t = 1.2
    expect(msg(at(200, -0.8 / 60))).toContain('a birth time about 2 minutes later') // t = 1.6
    expect(() => nearBoundaryWarning('groom', 100, 0)).not.toThrow() // no warning: the speed is not read
    expect(() => nearBoundaryWarning('groom', 199.99, 0)).toThrow(RangeError)
  })
})

describe('MATCH_TIME_UNKNOWN and the warning order (compatibility §5.2)', () => {
  /**
   * The natal Kuja assessment of an unknown-time partner under `patch`, over the day signs `day` (default: one sign
   * each, Mars in Ge 3rd from the Moon and Venus in Ar, so no reference is in the set; Jupiter and Mercury in Vi).
   * The working-moment signs are the first day sign of each planet; the Lagna is Ar.
   */
  const unknownAssess = (patch: Record<string, unknown> = {}, day: Partial<KujaDaySigns> = {}): KujaAssessment => {
    const d: KujaDaySigns = { Mo: [0], Ma: [2], Ve: [0], Ju: [5], Me: [5], ...day }
    const first = (xs: readonly number[]): number => xs[0] as number
    const signs = { As: 0, Mo: first(d.Mo), Ve: first(d.Ve), Ma: first(d.Ma), Ju: first(d.Ju), Me: first(d.Me) }
    return assessKuja({ signs, chalit: { Ma: 3, Mo: 1, Ve: 1 }, timeKnown: false, daySigns: d }, settingsOf(patch))
  }
  const unknownKuja = (patch: Record<string, unknown> = {}, day: Partial<KujaDaySigns> = {}): KujaResult => unknownAssess(patch, day).result
  /** An unknown-time partner without an unknownTime record (§4.3: every configured reference unavailable). */
  const noDayKuja = (patch: Record<string, unknown> = {}): KujaResult =>
    computeKuja({ signs: { As: 0, Mo: 0, Ve: 0, Ma: 2, Ju: 5, Me: 5 }, chalit: { Ma: 3, Mo: 1, Ve: 1 }, timeKnown: false, daySigns: null }, settingsOf(patch))
  const tw = (lon: number, counts: MatchPartner['unknownTimeCounts'], kuja: KujaResult = unknownKuja()): string | undefined =>
    timeUnknownWarning('groom', { profile: moonProfile(lon), kuja, timeKnown: false, unknownTimeCounts: counts })?.message
  // Day signs that make one reference's Kuja change during the day (hand-evaluated in the tests below):
  // the Moon in Pi or Ar with Mars in Ge (4th, in the set / 3rd, out); Mars in Ge or Cn (3rd / 4th from the Moon and
  // Venus in Ar); Venus in Pi or Ar with Mars in Ge.
  const MO_CHANGES: Partial<KujaDaySigns> = { Mo: [11, 0] }
  const MA_CHANGES: Partial<KujaDaySigns> = { Ma: [2, 3] }
  const VE_CHANGES: Partial<KujaDaySigns> = { Ve: [11, 0] }
  // The Moon in Aq all day and Mars in Le or Vi (7th / 8th: in the set either way), Jupiter and Mercury in Ar: in Le the
  // doṣa is cancelled (KUJA-X-LEO-AQ, and Jupiter's 5th-sign aspect), in Vi by no rule, so `cancelled` is undetermined.
  const MO_CANCEL_CHANGES: Partial<KujaDaySigns> = { Mo: [10], Ma: [4, 5], Ju: [0], Me: [0] }

  it('the bride’s warning, then the groom’s; an unknown birth time gives MATCH_TIME_UNKNOWN and never MATCH_NEAR_BOUNDARY (§5.1, §5.2)', () => {
    const s = settingsOf()
    // Both Moons are within 10′ of a boundary (199.99: 0.6′ before Viśākhā at 200°; 30.05: 3′ past Ta 0°), so a
    // partner with a known birth time gets MATCH_NEAR_BOUNDARY and one with an unknown birth time does not (§5.1).
    const kb = partnerAt(199.99, s)
    const kg = partnerAt(30.05, s)
    const b = partnerAt(199.99, s, { ...kujaOf(unknownAssess()), timeKnown: false, unknownTimeCounts: { moonSigns: 1, moonNakshatras: 2 } })
    const noDay = assessKuja({ signs: { As: 0, Mo: 0, Ve: 0, Ma: 2, Ju: 5, Me: 5 }, chalit: { Ma: 3, Mo: 1, Ve: 1 }, timeKnown: false, daySigns: null }, s)
    const g = partnerAt(30.05, s, { ...kujaOf(noDay), timeKnown: false, unknownTimeCounts: null })
    const codes = (bride: MatchPartner, groom: MatchPartner): [string, unknown][] =>
      matchOfPartners(bride, groom, s).warnings.map((w) => [w.code, w.data?.['partner']])
    expect(codes(kb, kg)).toEqual([
      ['MATCH_NEAR_BOUNDARY', 'bride'],
      ['MATCH_NEAR_BOUNDARY', 'groom'],
    ])
    expect(codes(b, kg)).toEqual([
      ['MATCH_TIME_UNKNOWN', 'bride'],
      ['MATCH_NEAR_BOUNDARY', 'groom'],
    ])
    expect(codes(kb, g)).toEqual([
      ['MATCH_NEAR_BOUNDARY', 'bride'],
      ['MATCH_TIME_UNKNOWN', 'groom'],
    ])
    expect(codes(b, g)).toEqual([
      ['MATCH_TIME_UNKNOWN', 'bride'],
      ['MATCH_TIME_UNKNOWN', 'groom'],
    ])
    // The same Moon fires on its own (nearBoundaryWarning reads no birth-time flag): the gate is the partner's timeKnown.
    expect(nearBoundaryWarning('bride', 199.99, TEST_MOON_SPEED)).not.toBeNull()
    const m = matchOfPartners(b, g, s)
    expect(m.warnings[0]).toEqual({
      code: 'MATCH_TIME_UNKNOWN',
      severity: 'warning',
      message:
        "The bride's birth time is unknown; the Moon passes through 2 nakṣatras during that day, so the kūṭa scores may differ. Kuja doṣa from the Lagna is not assessed.",
      source: 'compatibility §5.2',
      data: { partner: 'bride', moonSigns: 1, moonNakshatras: 2 },
    })
    expect(m.warnings[1]?.data).toEqual({ partner: 'groom', moonSigns: null, moonNakshatras: null })
    expect(m.warnings[1]?.message).toBe(
      "The groom's birth time is unknown; the kūṭas use the Moon at the time taken as a working assumption for that day, so the kūṭa scores may differ. Kuja doṣa is not assessed: the planets' signs during that day are not known.",
    )
    const known = matchOfPartners(partnerAt(101, s), partnerAt(151, s), s)
    expect(known.warnings).toEqual([])
    // One sign and one nakṣatra all day: the vaśya half can change only in the two nakṣatras that contain a half
    // point (§1.1: Sg 15° = 255° in Pūrvāṣāḍhā 253°20′–266°40′, Cp 15° = 285° in Śravaṇa 280°–293°20′).
    const one = { moonSigns: 1, moonNakshatras: 1 }
    const head = "The groom's birth time is unknown; the Moon stays in one sign and one nakṣatra during that day, but moves through its pādas"
    const halves = `${head} and almost certainly across its vaśya half point, so the vaśya score and the doṣa exceptions may differ. Kuja doṣa from the Lagna is not assessed.`
    const pada = `${head}, so the doṣa exceptions may differ. Kuja doṣa from the Lagna is not assessed.`
    expect(tw(256, one)).toBe(halves) // Sg, Pūrvāṣāḍhā
    expect(tw(290, one)).toBe(halves) // Cp, Śravaṇa
    expect(tw(245, one)).toBe(pada) // Sg, Mūla (wholly before Sg 15°)
    expect(tw(275, one)).toBe(pada) // Cp, Uttarāṣāḍhā (wholly before Cp 15°)
    expect(tw(298, one)).toBe(pada) // Cp, Dhaniṣṭhā (wholly after Cp 15°)
    expect(tw(100, one)).toBe(pada) // Cn
  })

  it('the hand-evaluated day signs of these tests give the per-reference facts the sentences read (§4.5)', () => {
    const facts = (k: KujaResult): [string, boolean | null | undefined, boolean | null | undefined][] =>
      (['As', 'Mo', 'Ve'] as const).filter((r) => k.byReference[r] !== undefined).map((r) => [r, k.byReference[r]?.inSet, k.byReference[r]?.cancelled])
    // Nothing changes: Mars 3rd from the Moon and Venus (out of the set). The Lagna takes any house (inSet undetermined);
    // Mars in Ge is cancelled by no rule in any in-set house (Jupiter and Mercury in Vi aspect Cp, Pi, Ta / Pi only;
    // Ge is a KUJA-X-HOUSE-SIGN exemption only in the 2nd, not in lagneVyaye), so the Lagna's cancelled is false.
    expect(facts(unknownKuja())).toEqual([['As', null, false], ['Mo', false, false], ['Ve', false, false]])
    // The Moon in Pi or Ar: Mars 4th or 3rd from it; uncancelled wherever it is in the set.
    expect(facts(unknownKuja({}, MO_CHANGES))).toEqual([['As', null, false], ['Mo', null, false], ['Ve', false, false]])
    // Mars in Ge or Cn: 3rd or 4th from the Moon and Venus in Ar; Cn in the 4th is not a KUJA-X-HOUSE-SIGN exemption,
    // Cn in the 7th is (so the Lagna's cancelled is undetermined).
    expect(facts(unknownKuja({}, MA_CHANGES))).toEqual([['As', null, null], ['Mo', null, false], ['Ve', null, false]])
    expect(facts(unknownKuja({}, VE_CHANGES))).toEqual([['As', null, false], ['Mo', false, false], ['Ve', null, false]])
    // Mars in Le (7th from Aq; cancelled) or Vi (8th; not cancelled) from the Moon; 5th or 6th from Venus in Ar; from
    // the Lagna, Le is cancelled in any house and Vi in none of the set.
    expect(facts(unknownKuja({}, MO_CANCEL_CHANGES))).toEqual([['As', null, null], ['Mo', true, null], ['Ve', false, false]])
    expect(unknownKuja({}, MO_CANCEL_CHANGES).byReference.Mo?.houses).toEqual([7, 8])
  })

  it('the Kuja sentence follows the natal Kuja over the day: Lagna, chalit, no day signs, changing references (§5.2 second table)', () => {
    const lagna = 'Kuja doṣa from the Lagna is not assessed.'
    const lagnaMoon = 'Kuja doṣa from the Lagna is not assessed, and from the Moon it may change during that day.'
    const lagnaBoth = 'Kuja doṣa from the Lagna is not assessed, and from the Moon and Venus it may change during that day.'
    const moon = 'Kuja doṣa from the Moon may change during that day.'
    const venus = 'Kuja doṣa from Venus may change during that day.'
    const both = 'Kuja doṣa from the Moon and Venus may change during that day.'
    const chalit = 'Kuja doṣa is not assessed: the bhāva calita needs the birth time.'
    const noDay = "Kuja doṣa is not assessed: the planets' signs during that day are not known."
    const end = (m: string | undefined): string => (m ?? '').slice((m ?? '').indexOf(' may differ.') + ' may differ.'.length).trim()
    const two = { moonSigns: 2, moonNakshatras: 2 }
    const one = { moonSigns: 1, moonNakshatras: 2 }
    // Default (whole sign, As/Mo/Ve): the Lagna is not assessed; the Moon and Venus are named when their Kuja changes.
    expect(unknownKuja().unavailable).toEqual(['As'])
    expect(end(tw(100, one))).toBe(lagna)
    expect(end(tw(100, two, unknownKuja({}, MO_CHANGES)))).toBe(lagnaMoon)
    expect(end(tw(100, one, unknownKuja({}, MA_CHANGES)))).toBe(lagnaBoth) // Mars, not the Moon, changes sign
    expect(end(tw(100, one, unknownKuja({}, VE_CHANGES)))).toBe('Kuja doṣa from the Lagna is not assessed, and from Venus it may change during that day.')
    expect(end(tw(100, one, unknownKuja({}, MO_CANCEL_CHANGES)))).toBe(lagnaMoon) // in the set all day, cancelled only in Le
    // The Moon changing sign does not by itself name it: Mars 3rd and 2nd from Ar and Ta are both out of the set.
    const moStaysOut = unknownKuja({}, { Mo: [0, 1] })
    expect(moStaysOut.byReference.Mo?.inSet).toBe(false)
    expect(end(tw(100, two, moStaysOut))).toBe(lagna)
    // No unknownTime record (counts null): every configured reference is unavailable (closed form).
    expect(noDayKuja().unavailable).toEqual(['As', 'Mo', 'Ve'])
    expect(end(tw(100, null, noDayKuja()))).toBe(noDay)
    expect(end(tw(100, null, noDayKuja({ 'matching.kuja.references': ['Ve'] })))).toBe(noDay)
    // Chalit: every reference unavailable, whatever the counts and day signs (the row precedes the counts row).
    const ch = unknownKuja({ 'matching.kuja.houseBasis': 'chalit' }, MO_CHANGES)
    expect(ch.unavailable).toEqual(['As', 'Mo', 'Ve'])
    for (const c of [two, one, null]) expect(end(tw(100, c, ch))).toBe(chalit)
    expect(end(tw(100, null, noDayKuja({ 'matching.kuja.houseBasis': 'chalit' })))).toBe(chalit)
    // References without the Lagna: only the changing references, and no sentence when none changes.
    const moVe = { 'matching.kuja.references': ['Mo', 'Ve'] }
    expect(unknownKuja(moVe).unavailable).toEqual([])
    expect(end(tw(100, two, unknownKuja(moVe, MO_CHANGES)))).toBe(moon)
    expect(end(tw(100, one, unknownKuja(moVe, VE_CHANGES)))).toBe(venus)
    expect(end(tw(100, one, unknownKuja(moVe, MA_CHANGES)))).toBe(both)
    expect(tw(100, one, unknownKuja(moVe))).toBe("The groom's birth time is unknown; the Moon passes through 2 nakṣatras during that day, so the kūṭa scores may differ.")
    // A reference that is not configured is never named.
    expect(tw(100, two, unknownKuja({ 'matching.kuja.references': ['Ve'] }, MO_CHANGES))).toBe(
      "The groom's birth time is unknown; the Moon passes through 2 nakṣatras and 2 signs during that day, so the kūṭa scores may differ.",
    )
    // The Lagna only: not assessed; no other reference to change.
    const as = unknownKuja({ 'matching.kuja.references': ['As'] }, MA_CHANGES)
    expect(as.unavailable).toEqual(['As'])
    expect(end(tw(100, two, as))).toBe(lagna)
  })

  it('every §5.2 message row, read from the spec tables', () => {
    const rows = specTable(/^### 5\.2 `MATCH_TIME_UNKNOWN`/)
    expect(rows).toHaveLength(4)
    const ticked = (cell: string | undefined): string => {
      const t = /`([^`]*)`/.exec(cell ?? '')
      if (t === null) throw new Error(`spec §5.2: no detail in ${String(cell)}`)
      return t[1] as string
    }
    const detail = rows.map((r) => ticked(r[1]))
    const kujaRows = specTable(/^`kuja` \(the Kuja sentence\)/)
    expect(kujaRows).toHaveLength(6)
    const kuja = kujaRows.slice(0, 5).map((r) => ticked(r[1]))
    expect(kujaRows[5]?.[0]).toBe('otherwise')
    const head = "The groom's birth time is unknown; "
    // Rows by kuja: references ['Ve'] with nothing changing gives no Kuja sentence.
    const none = unknownKuja({ 'matching.kuja.references': ['Ve'] })
    expect(tw(100, null, none)).toBe(`${head}${detail[0] as string} ${kuja[1] as string}`) // no day signs: row 2
    const parts: [number, number, string][] = [
      [1, 2, '2 nakṣatras'],
      [2, 2, '2 nakṣatras and 2 signs'],
      [2, 1, '2 signs'], // a sign boundary crossed inside one nakṣatra (e.g. Kṛttikā across Ar/Ta)
      [1, 3, '3 nakṣatras'],
    ]
    for (const [moonSigns, moonNakshatras, p] of parts) {
      expect(tw(100, { moonSigns, moonNakshatras }, none)).toBe(head + (detail[1] as string).replace('<parts>', p))
    }
    expect(tw(256, { moonSigns: 1, moonNakshatras: 1 }, none)).toBe(head + detail[2])
    expect(tw(245, { moonSigns: 1, moonNakshatras: 1 }, none)).toBe(head + detail[3])
    const one = { moonSigns: 1, moonNakshatras: 1 }
    const twoSigns = { moonSigns: 2, moonNakshatras: 2 }
    const d1 = `${head}${(detail[1] as string).replace('<parts>', '2 nakṣatras and 2 signs')}`
    expect(tw(245, one, unknownKuja({ 'matching.kuja.houseBasis': 'chalit' }))).toBe(`${head}${detail[3] as string} ${kuja[0] as string}`)
    expect(tw(245, null, noDayKuja())).toBe(`${head}${detail[0] as string} ${kuja[1] as string}`)
    expect(tw(245, twoSigns, unknownKuja({}, MO_CHANGES))).toBe(`${d1} ${(kuja[2] as string).replace('<names>', 'the Moon')}`)
    expect(tw(245, one, unknownKuja({}, MA_CHANGES))).toBe(`${head}${detail[3] as string} ${(kuja[2] as string).replace('<names>', 'the Moon and Venus')}`)
    expect(tw(245, one, unknownKuja())).toBe(`${head}${detail[3] as string} ${kuja[3] as string}`)
    expect(tw(245, twoSigns, unknownKuja({ 'matching.kuja.references': ['Mo'] }, MO_CHANGES))).toBe(`${d1} ${(kuja[4] as string).replace('<names>', 'the Moon')}`)
    expect(tw(245, one, unknownKuja({ 'matching.kuja.references': ['Ve', 'Mo'] }, VE_CHANGES))).toBe(`${head}${detail[3] as string} ${(kuja[4] as string).replace('<names>', 'Venus')}`)
  })
})

describe('Kuja doṣa at the match level, three-valued (compatibility §3.4)', () => {
  const s = settingsOf() // lagneVyaye {1,4,7,8,12}, whole sign, references As/Mo/Ve, the five default cancellations
  type Signs = KujaInput['signs']
  const known = (g: Signs): Pick<MatchPartner, 'kuja' | 'kujaStatus'> => kujaOf(assessKuja({ signs: g, chalit: { Ma: 1, Mo: 1, Ve: 1 }, timeKnown: true, daySigns: null }, s))
  /** Unknown time over day signs (the working-moment sign of each planet is its first day sign; the Lagna is Ar). */
  const day = (d: KujaDaySigns, settings: CalcSettings = s): Pick<MatchPartner, 'kuja' | 'kujaStatus'> => {
    const f = (xs: readonly number[]): number => xs[0] as number
    return kujaOf(assessKuja({ signs: { As: 0, Mo: f(d.Mo), Ve: f(d.Ve), Ma: f(d.Ma), Ju: f(d.Ju), Me: f(d.Me) }, chalit: { Ma: 1, Mo: 1, Ve: 1 }, timeKnown: false, daySigns: d }, settings))
  }
  const chalit = settingsOf({ 'matching.kuja.houseBasis': 'chalit' })
  const noDay = (g: Signs): Pick<MatchPartner, 'kuja' | 'kujaStatus'> => kujaOf(assessKuja({ signs: g, chalit: { Ma: 1, Mo: 1, Ve: 1 }, timeKnown: false, daySigns: null }, s))
  const T = true
  const F = false
  const N = null
  // Sign indices: Ar 0, Ta 1, Ge 2, Cn 3, Le 4, Vi 5, Li 6, Sc 7, Sg 8, Cp 9, Aq 10, Pi 11.
  // has(P), cancelled(P) and the basis part of §3.4 for one partner, hand-evaluated from §4.1–§4.4: [name, partner, has, cancelled, part].
  // Jupiter and Mercury are placed so that they neither join nor aspect Mars unless the case says so.
  const P: [string, Pick<MatchPartner, 'kuja' | 'kujaStatus'>, boolean | null, boolean | null, string][] = [
    // Mars Ge: 3rd from As, Mo, Ve in Ar. No reference in the set: has false, cancelled vacuously true.
    ['absent', known({ As: 0, Mo: 0, Ve: 0, Ma: 2, Ju: 5, Me: 5 }), F, T, '-'],
    // Mars Cn 4th from As Ar (no rule: Cn is not a 4th-house exemption); 3rd from Mo, Ve in Ta; Ju, Me in Ta.
    ['As uncancelled', known({ As: 0, Mo: 1, Ve: 1, Ma: 3, Ju: 1, Me: 1 }), T, F, 'As'],
    // The same with Jupiter in Cn (KUJA-X-YUTI-JU-MO).
    ['As cancelled', known({ As: 0, Mo: 1, Ve: 1, Ma: 3, Ju: 3, Me: 1 }), T, T, 'As'],
    // Mars Le: 3rd from As Ge; 1st from Mo Le, 4th from Ve Ta; Le is KUJA-X-LEO-AQ.
    ['Mo, Ve cancelled', known({ As: 2, Mo: 4, Ve: 1, Ma: 4, Ju: 5, Me: 5 }), T, T, 'Mo,Ve'],
    // Mars Cn: 3rd from As Ta; 7th from Mo Cp (KUJA-X-HOUSE-SIGN: Cn in the 7th); 4th from Ve Ar (no rule); Ju, Me Ta.
    ['Mo cancelled, Ve not', known({ As: 1, Mo: 9, Ve: 0, Ma: 3, Ju: 1, Me: 1 }), T, F, 'Mo,Ve'],
    // Unknown time, one sign per planet all day; the Lagna in any house. Mars Ge 3rd from Mo, Ve Ar: the Lagna may
    // or may not have Mars in the set, and in Ge in the 1st no rule cancels it.
    ['As not assessed, none in set', day({ Mo: [0], Ma: [2], Ve: [0], Ju: [5], Me: [5] }), N, N, 'As?'],
    // Mars Le (KUJA-X-LEO-AQ, any house) 1st from Mo Le, 3rd from Ve Ge: cancelled whatever the Lagna's house.
    ['As not assessed, Mo cancelled by the sign', day({ Mo: [4], Ma: [4], Ve: [2], Ju: [5], Me: [5] }), T, T, 'As?,Mo'],
    // Mars Cn 7th from Mo Cp (cancelled by the house), 3rd from Ve Ta: the Lagna's 1st (no rule) is uncancelled.
    ['As not assessed, Mo cancelled by the house', day({ Mo: [9], Ma: [3], Ve: [1], Ju: [1], Me: [1] }), T, N, 'As?,Mo'],
    // Mars Cn 4th from Ve Ar, uncancelled; 3rd from Mo Ta.
    ['As not assessed, Ve uncancelled', day({ Mo: [1], Ma: [3], Ve: [0], Ju: [1], Me: [1] }), T, F, 'As?,Ve'],
    // The Moon in Pi or Ar: Mars Ge 4th (in, uncancelled) or 3rd (out); Venus Ar 3rd.
    ['As not assessed, Mo changes', day({ Mo: [11, 0], Ma: [2], Ve: [0], Ju: [5], Me: [5] }), N, N, 'As?,Mo?'],
    // Mars Ge or Cn: 1st or 2nd from Mo Ge, 3rd or 4th from Ve Ar. Neither reference is certainly in the set, yet one
    // of them always is (has true). Mars Ge joins the Moon (KUJA-X-YUTI-JU-MO); Cn in the 4th from Ve is uncancelled.
    ['correlated: Mo or Ve always in the set', day({ Mo: [2], Ma: [2, 3], Ve: [0], Ju: [5], Me: [5] }), T, N, 'As?,Mo?,Ve?'],
    // No unknownTime record: every reference unavailable and every sign possible (§4.6 closed form): undetermined,
    // whatever the working-moment signs (Mars in Le here).
    ['all not assessed', noDay({ As: 0, Mo: 0, Ve: 0, Ma: 2, Ju: 5, Me: 5 }), N, N, 'As?,Mo?,Ve?'],
    ['no day signs, Mars in Le at the working moment', noDay({ As: 0, Mo: 0, Ve: 0, Ma: 4, Ju: 5, Me: 5 }), N, N, 'As?,Mo?,Ve?'],
    // Chalit, unknown time: every reference unavailable (any house). Mars in Le all day (KUJA-X-LEO-AQ, a sign-only
    // rule): cancelled whatever the houses (review round 2, issue 1).
    ['chalit, Mars in Le all day', day({ Mo: [0], Ma: [4], Ve: [0], Ju: [5], Me: [5] }, chalit), N, T, 'As?,Mo?,Ve?'],
    // Mars in Cn all day: cancelled in the 7th only (KUJA-X-HOUSE-SIGN; KUJA-X-CN-LE is off): undetermined.
    ['chalit, Mars in Cn all day', day({ Mo: [0], Ma: [3], Ve: [0], Ju: [5], Me: [5] }, chalit), N, N, 'As?,Mo?,Ve?'],
  ]
  // Kleene, written out as tables (not with the engine's helpers)
  const or = (x: boolean | null, y: boolean | null): boolean | null => (x === T || y === T ? T : x === F && y === F ? F : N)
  const and = (x: boolean | null, y: boolean | null): boolean | null => (x === F || y === F ? F : x === T && y === T ? T : N)

  it('per-partner has(P), cancelled(P) and basis parts as §3.4 defines them, and the literal enumeration agrees', () => {
    for (const [name, k, has, cancelled, part] of P) {
      expect([k.kujaStatus.has, k.kujaStatus.cancelled], name).toEqual([has, cancelled])
      expect(kujaBasisPart(k.kuja), name).toBe(part)
    }
  })

  it('every pair of partners: present, basis and both rows, and the swap leaves the verdicts unchanged', () => {
    for (const [nb, kb, hb, cb, pb] of P) {
      for (const [ng, kg, hg, cg, pg] of P) {
        const d = kujaDosha(kb, kg)
        const present = or(hb, hg)
        expect(d.present, `${nb} / ${ng}`).toBe(present)
        expect(d.basis, `${nb} / ${ng}`).toBe(`${pb}/${pg}`)
        if (present === F) {
          expect(d.exceptions, `${nb} / ${ng}`).toEqual([])
          continue
        }
        expect(d.exceptions.map((e) => [e.ruleId, e.applies]), `${nb} / ${ng}`).toEqual([
          ['KUJA-X-SAMYA', and(hb, hg)],
          ['KUJA-X-NATAL-CANCELLED', and(cb, cg)],
        ])
        const w = kujaDosha(kg, kb)
        expect([w.present, w.basis, w.exceptions], `${ng} / ${nb}`).toEqual([d.present, `${pg}/${pb}`, d.exceptions])
      }
    }
  })

  it('the reviewer’s cases: a partner not assessed is never "absent", and sāmya is never asserted false for her', () => {
    const by = (name: string): Pick<MatchPartner, 'kuja' | 'kujaStatus'> => {
      const e = P.find((x) => x[0] === name)
      if (e === undefined) throw new Error(name)
      return e[1]
    }
    // The bride's Lagna not assessed and Mars in the set from none of her other references; the groom in the set from
    // Mo (cancelled) and Ve (not).
    const d1 = kujaDosha(by('As not assessed, none in set'), by('Mo cancelled, Ve not'))
    expect([d1.present, d1.basis, d1.exceptions.map((e) => e.applies)]).toEqual([true, 'As?/Mo,Ve', [null, false]])
    // Every reference unavailable for both partners: undetermined, not "-/-".
    const all = by('all not assessed')
    const d2 = kujaDosha(all, all)
    expect([d2.present, d2.basis, d2.exceptions.map((e) => e.applies)]).toEqual([null, 'As?,Mo?,Ve?/As?,Mo?,Ve?', [null, null]])
    // Round 2, issue 1: Mars in Le all day for both, every reference unavailable: natal cancellation decided (true).
    const le = by('chalit, Mars in Le all day')
    const d4 = kujaDosha(le, le)
    expect([d4.present, d4.basis, d4.exceptions.map((e) => e.applies)]).toEqual([null, 'As?,Mo?,Ve?/As?,Mo?,Ve?', [null, true]])
    // Round 2, issue 2: the bride's Moon changes sign during the day; the groom has Kuja: sāmya undetermined.
    const d5 = kujaDosha(by('As not assessed, Mo changes'), by('As uncancelled'))
    expect([d5.present, d5.basis, d5.exceptions.map((e) => e.applies)]).toEqual([true, 'As?,Mo?/As', [null, false]])
    // Known times, nothing null (the two-valued rule).
    const d3 = kujaDosha(by('As cancelled'), by('Mo, Ve cancelled'))
    expect([d3.present, d3.basis, d3.exceptions.map((e) => e.applies)]).toEqual([true, 'As/Mo,Ve', [true, true]])
    expect(kujaDosha(by('absent'), by('absent'))).toEqual({ ruleId: 'DOSHA-KUJA', present: false, basis: '-/-', exceptions: [] })
  })

  it('on computed Kuja: both times unknown under references [As] (every reference unavailable): undetermined, not "-/-"', () => {
    const sa = settingsOf({ 'matching.kuja.references': ['As'] })
    const at = (ma: number): KujaAssessment => assessKuja({ signs: { As: 0, Mo: 0, Ve: 0, Ma: ma, Ju: 5, Me: 5 }, chalit: { Ma: 1, Mo: 1, Ve: 1 }, timeKnown: false, daySigns: { Mo: [0], Ma: [ma], Ve: [0], Ju: [5], Me: [5] } }, sa)
    const dosha = (b: KujaAssessment, g: KujaAssessment): MatchResult['doshas'][number] | undefined =>
      matchOfPartners(partnerAt(10, sa, { ...kujaOf(b), timeKnown: false }), partnerAt(200, sa, { ...kujaOf(g), timeKnown: false }), sa).doshas[3]
    const rows = (samya: boolean | null, natal: boolean | null): MatchResult['doshas'][number]['exceptions'] => [
      { ruleId: 'KUJA-X-SAMYA', source: 'B. V. Raman, Muhurtha (1948) p. 99', applies: samya },
      { ruleId: 'KUJA-X-NATAL-CANCELLED', source: 'natal Kuja cancellations (compatibility §4.4)', applies: natal },
    ]
    // Mars Ge (no rule in any house, Jupiter and Mercury in Vi) for the groom; Mars Ar (own sign, KUJA-X-OWN-EXALT, and
    // joined with the Moon) for the bride: her Kuja is cancelled in any house, his is not decided.
    expect(dosha(at(0), at(2))).toEqual({ ruleId: 'DOSHA-KUJA', present: null, basis: 'As?/As?', exceptions: rows(null, null) })
    // Mars Le for both (KUJA-X-LEO-AQ): whether either has Kuja is unknown, but it is cancelled for both (issue 1).
    expect(dosha(at(4), at(4))).toEqual({ ruleId: 'DOSHA-KUJA', present: null, basis: 'As?/As?', exceptions: rows(null, true) })
  })
})

function nextUp(x: number): number {
  const buf = new Float64Array([x])
  const bits = new BigInt64Array(buf.buffer)
  if (x === 0) return Number.MIN_VALUE
  bits[0] = (bits[0] as bigint) + (x > 0 ? 1n : -1n)
  return buf[0] as number
}
function nextDown(x: number): number {
  return -nextUp(-x)
}
