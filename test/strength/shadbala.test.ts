import { beforeAll, describe, expect, it } from 'vitest'
import type { CalcSettings, ChartWarning, DeepPartial, PlanetId, SevenPlanetId, ShadbalaPlanet, StrengthSettings } from '@shared/types'
import {
  aharganaLords,
  ayanaBala,
  baseDrishti,
  bhavaDayNight,
  bhavaDigClass,
  birthTimeClass,
  computeStrengthFromInput,
  declination24,
  digBala,
  drekkanaBala,
  drishtiValue,
  fold,
  horaLordAt,
  inMoolatrikona,
  isMoonWaxing,
  ishtaKashta,
  kendradiBala,
  khanda,
  localMeanHourAngle,
  NAISARGIKA,
  natonnataBala,
  norm180,
  ojayugmaBala,
  pakshaBala,
  planetNatures,
  requiredShadbala,
  saptavargaja,
  saptavargaSign,
  tribhagaBala,
  tribhagaPart,
  uchchaBala,
} from '@engine/shadbala'
import { initEphemeris, sweDeltaTSeconds } from '@engine/ephemeris'
import { DEFAULT_CALC_SETTINGS, mergeCalcSettings } from '@engine/settings'
import { gregorianToJd, partIndex, splitLongitude } from '@engine/math'
import { c, EPHE, lineIndex, num, rowOf, SEVEN, SPEC_LINES, tableAfter } from './md'
import { chartVector, COMPONENT_FIELDS, inputFromVector } from './vectors'

beforeAll(() => initEphemeris(EPHE))

const S = DEFAULT_CALC_SETTINGS
const withStrength = (p: DeepPartial<StrengthSettings>): CalcSettings => mergeCalcSettings({ strength: p })
const SB = S.strength

// ---------------------------------------------------------------------------------------------------
// §B12.1 unit vectors (formula only)
// ---------------------------------------------------------------------------------------------------

describe('strength §B0.4 drishti — DEFAULT bphsAdditive (B12.1 table)', () => {
  it('every row, every column (normal = Su/Mo/Me/Ve)', () => {
    const t = tableAfter('Drishti D(a, aspecting planet) (B0.4)')
    expect(t.rows.length).toBe(33)
    for (const r of t.rows) {
      const a = num(c(r, 0))
      for (const p of ['Su', 'Mo', 'Me', 'Ve'] as const) expect(drishtiValue(a, p, 'bphsAdditive')).toBeCloseTo(num(c(r, 1)), 4)
      expect(drishtiValue(a, 'Ma', 'bphsAdditive'), `Ma ${a}`).toBeCloseTo(num(c(r, 2)), 4)
      expect(drishtiValue(a, 'Ju', 'bphsAdditive'), `Ju ${a}`).toBeCloseTo(num(c(r, 3)), 4)
      expect(drishtiValue(a, 'Sa', 'bphsAdditive'), `Sa ${a}`).toBeCloseTo(num(c(r, 4)), 4)
      expect(baseDrishti(a)).toBeCloseTo(num(c(r, 1)), 4)
    }
  })
  it('0/360 wrap and band edges: a = 360 ≡ 0, a = −30 ≡ 330, exact edges belong to the upper band', () => {
    expect(drishtiValue(360, 'Sa', 'bphsAdditive')).toBe(0)
    expect(drishtiValue(-30, 'Ju', 'bphsAdditive')).toBe(0)
    expect(drishtiValue(-90, 'Sa', 'bphsAdditive')).toBe(60) // 270
    expect(drishtiValue(300 - 1e-9, 'Sa', 'bphsAdditive')).toBeCloseTo(45, 6)
    expect(drishtiValue(300, 'Sa', 'bphsAdditive')).toBe(0)
  })
})

describe('strength §B0.4 drishti — bphsVerse (B12.1b table)', () => {
  it('every row, every column', () => {
    const t = tableAfter('#### B12.1b')
    expect(t.rows.length).toBe(28)
    for (const r of t.rows) {
      const a = num(c(r, 0))
      for (const p of ['Su', 'Mo', 'Me', 'Ve'] as const) expect(drishtiValue(a, p, 'bphsVerse')).toBeCloseTo(num(c(r, 1)), 4)
      expect(drishtiValue(a, 'Ma', 'bphsVerse'), `Ma ${a}`).toBeCloseTo(num(c(r, 2)), 4)
      expect(drishtiValue(a, 'Ju', 'bphsVerse'), `Ju ${a}`).toBeCloseTo(num(c(r, 3)), 4)
      expect(drishtiValue(a, 'Sa', 'bphsVerse'), `Sa ${a}`).toBeCloseTo(num(c(r, 4)), 4)
    }
  })
  it('Jupiter jumps at 150 (30 → 0) and 270 (30 → 15); Saturn and Mars continuous', () => {
    expect(drishtiValue(150 - 1e-9, 'Ju', 'bphsVerse')).toBeCloseTo(30, 6)
    expect(drishtiValue(150, 'Ju', 'bphsVerse')).toBe(0)
    expect(drishtiValue(270 - 1e-9, 'Ju', 'bphsVerse')).toBeCloseTo(30, 6)
    expect(drishtiValue(270, 'Ju', 'bphsVerse')).toBe(15)
    for (const p of ['Sa', 'Ma'] as const) {
      for (let a = 0.5; a < 360; a += 0.5) {
        expect(Math.abs(drishtiValue(a, p, 'bphsVerse') - drishtiValue(a - 1e-7, p, 'bphsVerse')), `${p} ${a}`).toBeLessThan(1e-5)
      }
    }
  })
})

describe('strength §B0.4 drishti — pvrOverride (PYJ __drik_bala_calc_1_pvr; no spec vectors)', () => {
  it('hand-derived values from the PYJ piecewise code, capped to [0, 60]', () => {
    expect(drishtiValue(45, 'Sa', 'pvrOverride')).toBe(30)
    expect(drishtiValue(60, 'Sa', 'pvrOverride')).toBe(60)
    expect(drishtiValue(80, 'Sa', 'pvrOverride')).toBe(50)
    expect(drishtiValue(285, 'Sa', 'pvrOverride')).toBe(30)
    expect(drishtiValue(255, 'Sa', 'pvrOverride')).toBe(22.5) // Sa [240,270) omitted → base
    expect(drishtiValue(100, 'Ma', 'pvrOverride')).toBe(50)
    expect(drishtiValue(135, 'Ma', 'pvrOverride')).toBe(30)
    expect(drishtiValue(220, 'Ma', 'pvrOverride')).toBe(50)
    expect(drishtiValue(195, 'Ma', 'pvrOverride')).toBe(52.5) // Ma [180,210) omitted → base
    expect(drishtiValue(225, 'Ju', 'pvrOverride')).toBe(52.5)
    expect(drishtiValue(125, 'Ju', 'pvrOverride')).toBe(50)
    expect(drishtiValue(165, 'Ve', 'pvrOverride')).toBe(30)
  })
})

describe('strength §B3.5 Ayana bala (B12.1c table)', () => {
  it('every row: delta24, ramanTable24 (Su/Ma/Ju/Ve, Mo/Sa, Me) and bphsKhanda (Su, Mo, Me)', () => {
    const t = tableAfter('| trop lon | delta24 |')
    expect(t.rows.length).toBe(16)
    for (const r of t.rows) {
      const L = num(c(r, 0))
      expect(declination24(L), `delta ${L}`).toBeCloseTo(num(c(r, 1)), 4)
      for (const p of ['Su', 'Ma', 'Ju', 'Ve'] as const) expect(ayanaBala(p, L, 'ramanTable24')).toBeCloseTo(num(c(r, 2)), 4)
      for (const p of ['Mo', 'Sa'] as const) expect(ayanaBala(p, L, 'ramanTable24')).toBeCloseTo(num(c(r, 3)), 4)
      expect(ayanaBala('Me', L, 'ramanTable24')).toBeCloseTo(num(c(r, 4)), 4)
      expect(ayanaBala('Su', L, 'bphsKhanda'), `khanda Su ${L}`).toBeCloseTo(num(c(r, 5)), 4)
      expect(ayanaBala('Mo', L, 'bphsKhanda'), `khanda Mo ${L}`).toBeCloseTo(num(c(r, 6)), 4)
      expect(ayanaBala('Me', L, 'bphsKhanda'), `khanda Me ${L}`).toBeCloseTo(num(c(r, 7)), 4)
    }
  })
  it('Raman kranti table: 0, 362′, 703′, 1002′, 1238′, 1388′, 1440′ at bhuja 0..90 step 15 (≈1′; 30° is 704.04′)', () => {
    // The spec says "to 1′"; at bhuja 30° asin(sin 24° sin 30°) = 704.04′ vs the table's 703′ (1.04′) — reported.
    const arcmin = [0, 362, 703, 1002, 1238, 1388, 1440]
    arcmin.forEach((m, i) => expect(Math.abs(declination24(15 * i) * 60 - m)).toBeLessThanOrEqual(1.05))
  })
  it('khanda points (0,0), (30,45), (60,78), (90,90)', () => {
    expect([khanda(0), khanda(30), khanda(60), khanda(90)]).toEqual([0, 45, 78, 90])
  })
  it('trueDeclination: (ε ± δ)·60/(2ε) with δ from λ, β, ε; Moon may leave 0..60 (no clamping)', () => {
    expect(ayanaBala('Su', 90, 'trueDeclination', 0, 23.44)).toBeCloseTo(60, 9)
    expect(ayanaBala('Sa', 90, 'trueDeclination', 0, 23.44)).toBeCloseTo(0, 9)
    expect(ayanaBala('Me', 270, 'trueDeclination', 0, 23.44)).toBeCloseTo(60, 9)
    expect(ayanaBala('Mo', 90, 'trueDeclination', 5, 23.44)).toBeLessThan(0)
  })
})

describe('strength §B1.1 Uchcha bala (B12.1c table)', () => {
  it('every row', () => {
    const t = tableAfter('Uchcha bala (B1.1). Inputs are (planet, sidereal λ)')
    expect(t.rows.length).toBe(16)
    for (const r of t.rows) {
      const m = c(r, 0).match(/\((\w\w), ([\d.]+)\)/)
      if (m === null || m[1] === undefined || m[2] === undefined) throw new Error(c(r, 0))
      expect(uchchaBala(m[1] as SevenPlanetId, Number(m[2])), c(r, 0)).toBeCloseTo(num(c(r, 1).split(' ')[0] ?? ''), 5)
    }
  })
  it('fold: 0/360 wrap and 180', () => {
    expect(fold(360)).toBe(0)
    expect(fold(-1)).toBe(1)
    expect(fold(180)).toBe(180)
    expect(fold(181)).toBe(179)
    expect(norm180(180)).toBe(180)
    expect(norm180(-180)).toBe(180)
    expect(norm180(190)).toBe(-170)
  })
})

describe('strength §B3.4 abda / masa / weekday lords (B12.1c tables)', () => {
  it('elapsed count: every row (A, A mod 360, A mod 30, weekday, abda, masa)', () => {
    const t = tableAfter('| Date | JDN | A |')
    expect(t.rows.length).toBe(7)
    for (const r of t.rows) {
      const jdn = num(c(r, 1))
      const [y, mo, d] = c(r, 0).split('-').map(Number)
      expect(gregorianToJd(y ?? 0, mo ?? 0, d ?? 0, 12)).toBe(jdn)
      const L = aharganaLords(jdn, 0, 'elapsed')
      expect(L.ahargana).toBe(num(c(r, 2)))
      expect(L.ahargana % 360).toBe(num(c(r, 3)))
      expect(L.ahargana % 30).toBe(num(c(r, 4)))
      expect(['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa'][L.weekday]).toBe(c(r, 5))
      expect(L.abda, `abda ${c(r, 0)}`).toBe(c(r, 6).replace(/\*/g, ''))
      expect(L.masa, `masa ${c(r, 0)}`).toBe(c(r, 7).replace(/\*/g, ''))
      // weekday(A) = (jdn + 1) mod 7
      expect(L.weekday).toBe((jdn + 1) % 7)
    }
  })
  it('inclusive count (DISPUTED alternative): every row, both conventions', () => {
    const t = tableAfter('| Date | A (elapsed) | A mod 360 |')
    expect(t.rows.length).toBe(6)
    for (const r of t.rows) {
      const [y, mo, d] = c(r, 0).split('-').map(Number)
      const jd = gregorianToJd(y ?? 0, mo ?? 0, d ?? 0, 12)
      const e = aharganaLords(jd, 0, 'elapsed')
      const i = aharganaLords(jd, 0, 'inclusive')
      expect(e.ahargana).toBe(num(c(r, 1)))
      expect(e.ahargana % 360).toBe(num(c(r, 2)))
      expect(e.ahargana % 30).toBe(num(c(r, 3)))
      expect(`${e.abda} / ${e.masa}`).toBe(c(r, 4))
      expect(`${i.abda} / ${i.masa}`, c(r, 0)).toBe(c(r, 5).replace(/\*/g, ''))
    }
  })
  it('year boundaries after 2000-01-01: 2000-10-21 (Sa) and 2001-10-16 (Ma)', () => {
    const lordOn = (y: number, m: number, d: number): { mod: number; abda: string } => {
      const L = aharganaLords(gregorianToJd(y, m, d, 12), 0, 'elapsed')
      return { mod: L.ahargana % 360, abda: L.abda }
    }
    expect(lordOn(2000, 10, 21)).toEqual({ mod: 0, abda: 'Sa' })
    expect(lordOn(2001, 10, 16)).toEqual({ mod: 0, abda: 'Ma' })
  })
  it('civil date at the place uses local mean time (east longitude shifts the date)', () => {
    // 2000-01-01 20:00 UT at 75°E is already 2000-01-02 locally
    const jd = gregorianToJd(2000, 1, 1, 20)
    expect(aharganaLords(jd, 75, 'elapsed').ahargana).toBe(aharganaLords(jd, 0, 'elapsed').ahargana + 1)
  })
})

describe('strength §B5 Naisargika, §B7 required', () => {
  it('exact fractions 60k/7', () => {
    const t = tableAfter('60·k/7 with k = Sa 1')
    const row = t.rows[0] ?? []
    for (let i = 1; i < t.header.length; i++) expect(NAISARGIKA[c(t.header, i) as SevenPlanetId]).toBeCloseTo(num(c(row, i)), 6)
    expect(NAISARGIKA.Mo).toBe(360 / 7)
  })
  it('required: BPHS table and sun5', () => {
    const t = tableAfter('Required Shadbala pinda (BPHS 27 vv. 32–33)')
    const row = rowOf(t, 'BPHS (DEFAULT), virupas')
    for (let i = 1; i < t.header.length; i++) expect(requiredShadbala(c(t.header, i) as SevenPlanetId, 'bphs')).toBe(num(c(row, i)))
    expect(requiredShadbala('Su', 'sun5')).toBe(300)
    expect(requiredShadbala('Mo', 'sun5')).toBe(360)
  })
})

describe('strength §B1 Sthana pieces', () => {
  it('kendradi 60/30/15', () => {
    expect([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(kendradiBala)).toEqual([60, 30, 15, 60, 30, 15, 60, 30, 15, 60, 30, 15])
  })
  it('drekkana BPHS vs Raman orders, exact 10°/20° boundaries belong to the later decanate', () => {
    expect(drekkanaBala('Su', 9.999999, 'bphs')).toBe(15)
    expect(drekkanaBala('Su', 10, 'bphs')).toBe(0)
    expect(drekkanaBala('Mo', 10, 'bphs')).toBe(15)
    expect(drekkanaBala('Mo', 20, 'bphs')).toBe(0)
    expect(drekkanaBala('Mo', 20, 'raman')).toBe(15)
    expect(drekkanaBala('Me', 20, 'bphs')).toBe(15)
    expect(drekkanaBala('Sa', 15, 'raman')).toBe(15)
    expect(drekkanaBala('Ve', 359.9, 'raman')).toBe(15)
  })
  it('ojayugma: D1 + D9 parity (Mo/Ve even, others odd); exact navamsa boundary', () => {
    expect(ojayugmaBala('Su', 0)).toBe(30) // Ar, D9 Ar
    expect(ojayugmaBala('Mo', 0)).toBe(0)
    expect(ojayugmaBala('Su', 10 / 3)).toBe(15) // Ar, D9 Ta (boundary belongs to the later navamsa)
    expect(ojayugmaBala('Ve', 10 / 3)).toBe(15)
    expect(ojayugmaBala('Ve', 30)).toBe(30) // Ta, D9 Cp
  })
  it('moolatrikona degree spans [from, to)', () => {
    expect(inMoolatrikona('Su', 120)).toBe(true)
    expect(inMoolatrikona('Su', 140)).toBe(false)
    expect(inMoolatrikona('Mo', 33)).toBe(true)
    expect(inMoolatrikona('Mo', 32.9999)).toBe(false)
    expect(inMoolatrikona('Me', 165)).toBe(true)
  })
  it('saptavarga signs equal the §B1.2 closed forms over random longitudes (vargas.ts defaults)', () => {
    let seed = 7
    const rnd = (): number => {
      seed = (seed * 16807) % 2147483647
      return seed / 2147483647
    }
    const lons = [0, 15, 30, 10 / 3, 359.999999, 2.5, 5, 25, 12, 18, 20]
    for (let i = 0; i < 3000; i++) lons.push(rnd() * 360)
    for (const L of lons) {
      const { sign: s, deg: d } = splitLongitude(L)
      const odd = s % 2 === 0
      expect(saptavargaSign(L, 'D1')).toBe(s)
      expect(saptavargaSign(L, 'D2')).toBe(odd ? (d < 15 ? 4 : 3) : d < 15 ? 3 : 4)
      expect(saptavargaSign(L, 'D3')).toBe((s + 4 * Math.floor(d / 10)) % 12)
      const k = Math.min(6, Math.floor((7 * d) / 30))
      expect(saptavargaSign(L, 'D7')).toBe(odd ? (s + k) % 12 : (s + 6 + k) % 12)
      expect(saptavargaSign(L, 'D9')).toBe(Math.floor((3 * L) / 10) % 12)
      expect(saptavargaSign(L, 'D12')).toBe((s + Math.floor((2 * d) / 5)) % 12)
      const d30 = odd ? (d < 5 ? 0 : d < 10 ? 10 : d < 18 ? 8 : d < 25 ? 2 : 6) : d < 5 ? 1 : d < 12 ? 5 : d < 20 ? 11 : d < 25 ? 9 : 7
      expect(saptavargaSign(L, 'D30')).toBe(d30)
      expect(partIndex(d, 3)).toBe(Math.floor(d / 10))
    }
  })
  it('saptavargaja settings: points, moolatrikonaScope, temporalBasis', () => {
    // Sun in Leo 5° (MT), all others spread
    const lons: Record<SevenPlanetId, number> = { Su: 125, Mo: 33.5, Ma: 280, Me: 150, Ju: 95, Ve: 200, Sa: 312 }
    const base = SB.shadbala.saptavargaja
    const a = saptavargaja('Su', lons, base)
    expect(a.byVarga[0]).toBe(45)
    const lsun = { ...lons, Su: 145 } // Leo 25°: own sign, not MT under d1Degrees; MT under d1Sign
    expect(saptavargaja('Su', lsun, base).byVarga[0]).toBe(30)
    expect(saptavargaja('Su', lsun, { ...base, moolatrikonaScope: 'd1Sign' }).byVarga[0]).toBe(45)
    // allVargasSign: any varga sign = Leo counts 45 (D2 of the Sun in an odd sign's first half is Leo)
    const all = saptavargaja('Su', { ...lons, Su: 5 }, { ...base, moolatrikonaScope: 'allVargasSign' })
    expect(all.byVarga[1]).toBe(45)
    // Raman points scale the relationship scores only
    const r = saptavargaja('Mo', lons, { ...base, points: 'raman' })
    const b = saptavargaja('Mo', lons, base)
    const map: Record<number, number> = { 45: 45, 30: 30, 20: 22.5, 15: 15, 10: 7.5, 4: 3.75, 2: 1.875 }
    expect(r.byVarga).toEqual(b.byVarga.map((x) => map[x]))
    // eachVarga changes only the temporal part
    const ev = saptavargaja('Ma', lons, { ...base, temporalBasis: 'eachVarga' })
    expect(ev.byVarga.length).toBe(7)
  })
  it('dig bala zero points and equalHouse reference', () => {
    const asc = 10
    const mc = 290
    expect(digBala('Su', norm(mc + 180), asc, mc, 'cusps')).toBe(0)
    expect(digBala('Su', mc, asc, mc, 'cusps')).toBe(60)
    expect(digBala('Me', asc, asc, mc, 'cusps')).toBe(60)
    expect(digBala('Mo', mc, asc, mc, 'cusps')).toBe(0)
    expect(digBala('Sa', asc, asc, mc, 'cusps')).toBe(0)
    expect(digBala('Ve', asc - 90, asc, mc, 'equalHouse')).toBe(0)
    expect(digBala('Ma', asc + 90, asc, mc, 'equalHouse')).toBe(0)
  })
})

function norm(x: number): number {
  return ((x % 360) + 360) % 360
}

describe('strength §B0.3 natures and §B3.2 paksha', () => {
  const base: Record<PlanetId, number> = { Su: 100, Mo: 200, Ma: 300, Me: 10, Ju: 50, Ve: 70, Sa: 250, Ra: 160, Ke: 340 }
  it('Moon waxing iff 0 ≤ e < 180; exactly 180 is waning', () => {
    expect(isMoonWaxing(100, 100)).toBe(true)
    expect(isMoonWaxing(100, 279.9)).toBe(true)
    expect(isMoonWaxing(100, 280)).toBe(false)
    expect(isMoonWaxing(350, 10)).toBe(true)
  })
  it('Mercury: alone → benefic; majority; tie → nearest / benefic / malefic; anyMalefic; nodes', () => {
    const C = SB.common
    expect(planetNatures(base, C).Me).toBe(1)
    // Me with Su (malefic) and Ju (benefic) in Ar: tie; Su nearer → malefic
    const tie = { ...base, Me: 10, Su: 12, Ju: 20 }
    expect(planetNatures(tie, C).Me).toBe(-1)
    expect(planetNatures({ ...tie, Ju: 11 }, C).Me).toBe(1)
    expect(planetNatures(tie, { ...C, mercuryTieRule: 'benefic' }).Me).toBe(1)
    expect(planetNatures(tie, { ...C, mercuryTieRule: 'malefic' }).Me).toBe(-1)
    // Me with Ve and Ke (node malefic) → tie; without nodes → benefic
    const node = { ...base, Me: 340.5, Ve: 345, Ke: 341, Ra: 161 }
    expect(planetNatures(node, C).Me).toBe(-1)
    expect(planetNatures(node, { ...C, nodesCountForMercury: false }).Me).toBe(1)
    // majority: Ve + Ju vs Sa → benefic; anyMalefic → malefic
    const maj = { ...base, Me: 10, Ve: 5, Ju: 15, Sa: 20 }
    expect(planetNatures(maj, C).Me).toBe(1)
    expect(planetNatures(maj, { ...C, mercuryRule: 'anyMalefic' }).Me).toBe(-1)
    // waning Moon counts as malefic
    const wm = { ...base, Me: 10, Su: 40, Mo: 15 } // e = 335 → waning
    expect(planetNatures(wm, C).Mo).toBe(-1)
    expect(planetNatures(wm, C).Me).toBe(-1)
  })
  it('paksha: benefic x, malefic 60 − x; Moon byNature vs alwaysBenefic; New/Full Moon', () => {
    expect(pakshaBala('Ju', 0, 180, 1, 'byNature')).toBe(60)
    expect(pakshaBala('Sa', 0, 180, -1, 'byNature')).toBe(0)
    expect(pakshaBala('Mo', 0, 0, -1, 'byNature')).toBe(60) // New Moon (waning by convention at e = 0? no: e = 0 is waxing)
    expect(pakshaBala('Mo', 0, 180, -1, 'byNature')).toBe(0)
    expect(pakshaBala('Mo', 0, 336, -1, 'byNature')).toBe(52)
    expect(pakshaBala('Mo', 0, 336, -1, 'alwaysBenefic')).toBe(8)
  })
})

describe('strength §B3 Kala pieces', () => {
  it('natonnata groups; Mercury always 60', () => {
    expect(natonnataBala('Mo', 180)).toBe(60)
    expect(natonnataBala('Su', 180)).toBe(0)
    expect(natonnataBala('Ju', 0)).toBe(60)
    expect(natonnataBala('Me', 77)).toBe(60)
    expect(natonnataBala('Sa', -90)).toBe(30)
  })
  it('localMean hour angle: LMT noon → 0, LMT midnight → 180', () => {
    expect(localMeanHourAngle(2451545.0, 0)).toBeCloseTo(0, 9)
    expect(localMeanHourAngle(2451545.0 - 75 / 360, 75)).toBeCloseTo(0, 6)
    expect(Math.abs(localMeanHourAngle(2451545.5, 0))).toBeCloseTo(180, 6)
  })
  it('tribhaga: equal thirds; exactly at sunset → night part 0; Jupiter always 60', () => {
    const sr = 100
    const ss = 100.5
    const nsr = 101
    expect(tribhagaPart(100, sr, ss, nsr)).toEqual({ period: 'day', part: 0 })
    expect(tribhagaPart(100 + 0.5 / 3, sr, ss, nsr)).toEqual({ period: 'day', part: 1 })
    expect(tribhagaPart(100.5, sr, ss, nsr)).toEqual({ period: 'night', part: 0 })
    expect(tribhagaPart(100.99999, sr, ss, nsr)).toEqual({ period: 'night', part: 2 })
    expect(() => tribhagaPart(101, sr, ss, nsr)).toThrow(RangeError)
    expect(tribhagaBala('Su', { period: 'day', part: 1 })).toBe(60)
    expect(tribhagaBala('Ma', { period: 'night', part: 2 })).toBe(60)
    expect(tribhagaBala('Ju', { period: 'night', part: 2 })).toBe(60)
    expect(tribhagaBala('Me', { period: 'night', part: 2 })).toBe(0)
  })
  it('hora: equal from sunrise; unequal day/night horas; Chaldean order from the vara lord', () => {
    expect(horaLordAt(100.0, 100, 100.5, 101, 'Su', 'equal')).toEqual({ index: 0, lord: 'Su' })
    expect(horaLordAt(100 + 1 / 24, 100, 100.5, 101, 'Su', 'equal')).toEqual({ index: 1, lord: 'Ve' })
    expect(horaLordAt(100 + 7 / 24, 100, 100.5, 101, 'Su', 'equal')).toEqual({ index: 7, lord: 'Su' })
    // unequal: long day (0.6 d) → hora length 0.05 d
    expect(horaLordAt(100.55, 100, 100.6, 101, 'Mo', 'unequal')).toEqual({ index: 11, lord: 'Su' })
    expect(horaLordAt(100.6, 100, 100.6, 101, 'Mo', 'unequal').index).toBe(12)
  })
  it('birth-time class: twilight window strict, day/night otherwise', () => {
    const m = 1 / 1440
    expect(birthTimeClass(100 + 23.9 * m, 100, 100.5, 101, 24)).toBe('twilight')
    expect(birthTimeClass(100 + 24.001 * m, 100, 100.5, 101, 24)).toBe('day')
    expect(birthTimeClass(100.5 - 10 * m, 100, 100.5, 101, 24)).toBe('twilight')
    expect(birthTimeClass(100.7, 100, 100.5, 101, 24)).toBe('night')
    expect(birthTimeClass(101 - 5 * m, 100, 100.5, 101, 24)).toBe('twilight')
  })
})

describe('strength §B8 ishta/kashta formulas', () => {
  it('geometric and bphsRashmi', () => {
    expect(ishtaKashta(24, 48.49, 'geometric').ishta).toBeCloseTo(Math.sqrt(24 * 48.49), 12)
    expect(ishtaKashta(30, 40, 'bphsRashmi')).toEqual({ ishta: 35, kashta: 25 })
    let flagged = false
    const r = ishtaKashta(30, -2, 'geometric', () => (flagged = true))
    expect(r.ishta).toBe(0)
    expect(flagged).toBe(true)
  })
})

describe('strength §B9 bhava pieces', () => {
  it('dig classes incl. Sg/Cp half-signs', () => {
    expect(bhavaDigClass(240 + 14.99)).toBe('nara')
    expect(bhavaDigClass(255)).toBe('chatushpada')
    expect(bhavaDigClass(270 + 14.99)).toBe('chatushpada')
    expect(bhavaDigClass(285)).toBe('jalachara')
    expect(bhavaDigClass(95)).toBe('keeta')
    expect(bhavaDigClass(335)).toBe('jalachara')
    expect(bhavaDigClass(185)).toBe('nara')
  })
  it('day/night/twilight additions', () => {
    expect(bhavaDayNight(4, 'day', 'dual')).toBe(15)
    expect(bhavaDayNight(4, 'night', 'dual')).toBe(0)
    expect(bhavaDayNight(8, 'night', 'dual')).toBe(15)
    expect(bhavaDayNight(11, 'day', 'dual')).toBe(0)
    expect(bhavaDayNight(2, 'twilight', 'dual')).toBe(15)
    expect(bhavaDayNight(2, 'twilight', 'ubhayodaya')).toBe(0)
    expect(bhavaDayNight(11, 'twilight', 'ubhayodaya')).toBe(15)
  })
})

// ---------------------------------------------------------------------------------------------------
// §B12.2 full-chart vectors from the printed inputs (formula layer)
// ---------------------------------------------------------------------------------------------------

const TOL = 0.01 // strength §B12 full-chart tolerance per component (values printed to 2 decimals)

function runVector(id: 'V1' | 'V2' | 'V3' | 'V4' | 'V5', settings: CalcSettings = S): {
  v: ReturnType<typeof chartVector>
  res: ReturnType<typeof computeStrengthFromInput>
  warnings: ChartWarning[]
} {
  const v = chartVector(id)
  const jdTt = v.jdUt + sweDeltaTSeconds(v.jdUt) / 86400
  const warnings: ChartWarning[] = []
  const res = computeStrengthFromInput(inputFromVector(v, jdTt), settings, warnings)
  return { v, res, warnings }
}

function checkComponents(v: ReturnType<typeof chartVector>, res: ReturnType<typeof computeStrengthFromInput>): void {
  const sb = res.shadbala
  if (sb === null) throw new Error('shadbala null')
  const t = v.components
  for (const [rowName, field] of COMPONENT_FIELDS) {
    const r = rowOf(t, rowName)
    SEVEN.forEach((p, i) => {
      const got = sb[p][field as keyof ShadbalaPlanet] as number
      expect(Math.abs(got - num(c(r, i + 1))), `${v.id} ${rowName} ${p}: ${got} vs ${c(r, i + 1)}`).toBeLessThanOrEqual(TOL)
    })
  }
  const ck = rowOf(t, 'cheshta kendra (deg)')
  SEVEN.forEach((p, i) => {
    const e = c(ck, i + 1)
    if (e === '–') expect(sb[p].cheshtaKendra).toBeNull()
    else expect(Math.abs((sb[p].cheshtaKendra ?? NaN) - num(e)), `${v.id} CK ${p}`).toBeLessThanOrEqual(0.002)
  })
  for (const p of SEVEN) expect(sb[p].saptavargajaByVarga, `${v.id} saptavarga ${p}`).toEqual(v.saptavargaByVarga[p])
  const ctx = res.context
  if (ctx === null) throw new Error('context null')
  expect(ctx.nature).toEqual(v.derived.nature)
  expect(ctx.tribhaga).toEqual(v.derived.tribhaga)
  expect(ctx.abdaLord).toBe(v.derived.abda)
  expect(ctx.masaLord).toBe(v.derived.masa)
  expect(ctx.varaLord).toBe(v.derived.vara)
  expect(ctx.horaLord).toBe(v.derived.hora)
  expect(ctx.horaIndex).toBe(v.derived.horaIndex)
  if (v.derived.yuddha === null) expect(ctx.yuddha).toEqual([])
  else {
    expect(ctx.yuddha?.length).toBe(1)
    const w = ctx.yuddha?.[0]
    expect(w?.victor).toBe(v.derived.yuddha.victor)
    expect(w?.loser).toBe(v.derived.yuddha.loser)
    expect(Math.abs((w?.amount ?? NaN) - v.derived.yuddha.amount)).toBeLessThanOrEqual(TOL)
  }
}

function checkBhava(v: ReturnType<typeof chartVector>, res: ReturnType<typeof computeStrengthFromInput>): void {
  if (v.bhava === null) return
  const bb = res.bhavaBala
  if (bb === null) throw new Error('bhava null')
  expect(res.context?.birthTimeClass).toBe(v.bhava.cls)
  expect(v.bhava.table.rows.length).toBe(12)
  for (const r of v.bhava.table.rows) {
    const h = num(c(r, 0))
    const row = bb[h - 1]
    if (row === undefined) throw new Error(`bhava ${h}`)
    const tag = `${v.id} bhava ${h}`
    expect(row.bhava).toBe(h)
    expect(Math.abs(row.madhya - num(c(r, 1))), `${tag} madhya`).toBeLessThanOrEqual(1e-4)
    expect(row.sign + 1, `${tag} sign`).toBe(num(c(r, 2)))
    expect(row.digClass, `${tag} class`).toBe(c(r, 3))
    expect(Math.abs(row.adhipati - num(c(r, 4))), `${tag} adhipati`).toBeLessThanOrEqual(TOL)
    expect(Math.abs(row.dig - num(c(r, 5))), `${tag} dig`).toBeLessThanOrEqual(TOL)
    expect(Math.abs(row.drishti - num(c(r, 6))), `${tag} drishti`).toBeLessThanOrEqual(TOL)
    expect(row.occupation, `${tag} occupation`).toBe(num(c(r, 7)))
    expect(row.dayNight, `${tag} day/night`).toBe(num(c(r, 8)))
    expect(Math.abs(row.total - num(c(r, 9))), `${tag} total`).toBeLessThanOrEqual(TOL)
  }
}

describe('strength §B12.2 full-chart vectors (pure layer, printed inputs, DEFAULT settings)', () => {
  for (const id of ['V1', 'V2', 'V3', 'V4', 'V5'] as const) {
    it(`${id}: every component, per-varga points, derived row, cheshta kendra${id === 'V1' || id === 'V2' ? ', bhava bala' : ''}`, () => {
      const { v, res } = runVector(id)
      checkComponents(v, res)
      checkBhava(v, res)
      expect(v.bhava !== null).toBe(id === 'V1' || id === 'V2')
    })
  }
})

describe('strength §B8 bphsRashmi Ishta/Kashta vectors (COMPUTED in review)', () => {
  it('V1–V3: C(Sun), C(Moon), Ishta and Kashta for all seven', () => {
    const t = tableAfter('Vectors for `"bphsRashmi"`')
    expect(t.rows.length).toBe(3)
    for (const r of t.rows) {
      const id = c(r, 0) as 'V1' | 'V2' | 'V3'
      const { v, res } = runVector(id, withStrength({ ishtaKashta: { method: 'bphsRashmi' } }))
      const sb = res.shadbala
      if (sb === null) throw new Error('null')
      expect(fold(v.planets.Su.trop + 90) / 3).toBeCloseTo(num(c(r, 1)), 3)
      expect(fold(v.planets.Mo.sid - v.planets.Su.sid) / 3).toBeCloseTo(num(c(r, 2)), 3)
      const ishta = c(r, 3).split(/\s+/).map(num)
      const kashta = c(r, 4).split(/\s+/).map(num)
      SEVEN.forEach((p, i) => {
        expect(Math.abs(sb[p].ishta - (ishta[i] ?? NaN)), `${id} ishta ${p}`).toBeLessThanOrEqual(TOL)
        expect(Math.abs(sb[p].kashta - (kashta[i] ?? NaN)), `${id} kashta ${p}`).toBeLessThanOrEqual(TOL)
      })
    }
  })
})

describe('strength §B12.3 invariant: totals identical under sunMoonCheshta = raman', () => {
  for (const id of ['V1', 'V2', 'V3', 'V4', 'V5'] as const) {
    it(id, () => {
      const a = runVector(id).res.shadbala
      const b = runVector(id, withStrength({ shadbala: { sunMoonCheshta: 'raman' } })).res.shadbala
      if (a === null || b === null) throw new Error('null')
      for (const p of SEVEN) expect(Math.abs(a[p].total - b[p].total)).toBeLessThan(1e-9)
      expect(b.Su.cheshta).toBe(0)
      expect(b.Mo.cheshta).toBe(0)
      expect(b.Mo.paksha).toBeCloseTo(2 * a.Mo.paksha, 12)
      expect(b.Su.ayana).toBeCloseTo(2 * a.Su.ayana, 12)
      // ishta/kashta use the single values regardless of the display setting (strength §B8)
      for (const p of SEVEN) expect(b[p].ishta).toBeCloseTo(a[p].ishta, 12)
    })
  }
})

describe('strength settings alternatives on a real chart (V4 war, V1)', () => {
  it('yuddha: venusAlwaysWins does not affect a Ju–Sa war; higherLongitude picks Ju (276.342116 > 276.341387)', () => {
    const base = runVector('V4').res
    const hl = runVector('V4', withStrength({ shadbala: { yuddha: { victor: 'higherLongitude' } } })).res
    expect(hl.context?.yuddha?.[0]?.victor).toBe('Ju')
    expect(hl.shadbala?.Ju.yuddha).toBeCloseTo(-(base.shadbala?.Ju.yuddha ?? NaN), 9)
    const vw = runVector('V4', withStrength({ shadbala: { yuddha: { venusAlwaysWins: true } } })).res
    expect(vw.context?.yuddha).toEqual(base.context?.yuddha)
  })
  it('yuddha ramanDiameter: Δ = |partial_a − partial_b| / |diam_a − diam_b|', () => {
    const r = runVector('V4', withStrength({ shadbala: { yuddha: { method: 'ramanDiameter' } } })).res
    const sb = r.shadbala
    if (sb === null) throw new Error('null')
    const part = (p: SevenPlanetId): number => sb[p].sthana + sb[p].dig + sb[p].natonnata + sb[p].paksha + sb[p].tribhaga + sb[p].hora
    expect(Math.abs(sb.Sa.yuddha)).toBeCloseTo(Math.abs(part('Ju') - part('Sa')) / Math.abs(190.4 - 158.0), 9)
  })
  it('drik.jupiterMercuryFull = false (quarter everything) and drishti models change drik only', () => {
    const a = runVector('V1').res.shadbala
    const b = runVector('V1', withStrength({ shadbala: { drik: { jupiterMercuryFull: false } } })).res.shadbala
    const c2 = runVector('V1', withStrength({ drishti: { specialModel: 'bphsVerse' } })).res.shadbala
    if (a === null || b === null || c2 === null) throw new Error('null')
    for (const p of SEVEN) {
      expect(a[p].sthana).toBe(b[p].sthana)
      expect(a[p].total - a[p].drik).toBeCloseTo(b[p].total - b[p].drik, 9)
      expect(a[p].total - a[p].drik).toBeCloseTo(c2[p].total - c2[p].drik, 9)
    }
  })
  it('reserved cheshta options yield null shadbala with an error warning (never silently substituted)', () => {
    const r = runVector('V1', withStrength({ shadbala: { cheshta: { method: 'motionState' } } }))
    expect(r.res.shadbala).toBeNull()
    expect(r.warnings.some((w) => w.severity === 'error')).toBe(true)
    const r2 = runVector('V1', withStrength({ shadbala: { cheshta: { meanModel: 'suryaSiddhanta' } } }))
    expect(r2.res.shadbala).toBeNull()
  })
  it('polar (no sunrise): shadbala and bhava bala null with a warning', () => {
    const v = chartVector('V1')
    const inp = { ...inputFromVector(v, v.jdUt), sunrise: null, sunset: null, nextSunrise: null }
    const w: ChartWarning[] = []
    const r = computeStrengthFromInput(inp, S, w)
    expect(r).toEqual({ shadbala: null, bhavaBala: null, context: null })
    expect(w.some((x) => x.code === 'SUNRISE_POLAR')).toBe(true)
  })
  it('every alternative setting computes finite values (V1–V5)', () => {
    const alts: DeepPartial<StrengthSettings>[] = [
      { shadbala: { saptavargaja: { points: 'raman', moolatrikonaScope: 'allVargasSign', temporalBasis: 'eachVarga' } } },
      { shadbala: { kendradi: { houseBasis: 'bhava' }, drekkanaOrder: 'raman', dig: { reference: 'equalHouse' } } },
      { shadbala: { natonnata: { timeBasis: 'localMean' }, paksha: { moonMode: 'alwaysBenefic' }, hora: { mode: 'unequal' } } },
      { shadbala: { abdaMasa: { aharganaCount: 'inclusive' }, ayana: { method: 'bphsKhanda' }, required: 'sun5' } },
      { shadbala: { ayana: { method: 'trueDeclination' } }, drishti: { specialModel: 'pvrOverride' } },
      { common: { mercuryRule: 'anyMalefic', mercuryTieRule: 'malefic', nodesCountForMercury: false } },
      { bhavaBala: { bhavaSystem: 'equalFromLagna', twilightSigns: 'ubhayodaya', twilightMinutes: 48 } },
      { bhavaBala: { bhavaSystem: 'wholeSign' }, ishtaKashta: { method: 'bphsRashmi' } },
    ]
    for (const id of ['V1', 'V2', 'V3', 'V4', 'V5'] as const) {
      for (const alt of alts) {
        const r = runVector(id, withStrength(alt)).res
        const sb = r.shadbala
        if (sb === null || r.bhavaBala === null) throw new Error('null')
        for (const p of SEVEN) for (const v of Object.values(sb[p])) if (typeof v === 'number') expect(Number.isFinite(v)).toBe(true)
        for (const row of r.bhavaBala) expect(Number.isFinite(row.total)).toBe(true)
      }
    }
  })
  it('V1 Moon paksha under alwaysBenefic = 8 (ch. 28 cheshta measure), byNature = 52', () => {
    expect(runVector('V1').res.shadbala?.Mo.paksha).toBeCloseTo(52, 2)
    expect(runVector('V1', withStrength({ shadbala: { paksha: { moonMode: 'alwaysBenefic' } } })).res.shadbala?.Mo.paksha).toBeCloseTo(8, 2)
  })
})

it('spec sanity: the V-chart section exists', () => {
  expect(SPEC_LINES[lineIndex('#### V1 ')]).toContain('New Delhi')
})
