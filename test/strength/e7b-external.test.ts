/**
 * Every external vector of test/fixtures/external/E7b.json (strength §B12.5): printed worked examples (B. V. Raman,
 * Graha and Bhava Balas; AIFAS, A Text Book on Shadbala), almanac sunrise instants (pyswisseph / timeanddate.com) and
 * the arithmetic of printed rules. None of the expected values was produced by this repository's code. Each vector is
 * read from the fixture file and asserted with the tolerance the fixture states.
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import type { CalcSettings, ChartWarning, DeepPartial, GeoPosition, PlanetId, SevenPlanetId, StrengthResult } from '@shared/types'
import {
  BIMBA_DIAMETER,
  computeStrength,
  computeStrengthFromInput,
  drishtiOnPoint,
  horaLordAt,
  ishtaKashta,
  ishtaKashtaCheshta,
  pakshaBala,
  planetNatures,
  strengthInputFromEphemeris,
} from '@engine/shadbala'
import { bodyPositions, initEphemeris, trueAyanamsaUt } from '@engine/ephemeris'
import { computeChart, strengthExtDump } from '@engine/index'
import { DEFAULT_CALC_SETTINGS, mergeCalcSettings } from '@engine/settings'
import { gregorianToJd, norm, signedDiff, splitLongitude } from '@engine/math'
import { vedicDayAt } from '@engine/vedicDay'
import { EPHE, lineIndex, SEVEN, SPEC_LINES } from './md'

beforeAll(() => initEphemeris(EPHE))

interface Vector {
  id: string
  kind: string
  input: Record<string, unknown>
  settings: Record<string, unknown>
  expected: Record<string, unknown>
  tolerance: { abs?: number | Record<string, number>; exact?: boolean; ruleAbs?: number; engineAbs?: number }
}
const FIXTURE = JSON.parse(readFileSync(resolve('test/fixtures/external/E7b.json'), 'utf8')) as { package: string; vectors: Vector[] }
const ALL_IDS = FIXTURE.vectors.map((v) => v.id)
const tested = new Set<string>()
function vec(id: string): Vector {
  const v = FIXTURE.vectors.find((x) => x.id === id)
  if (v === undefined) throw new Error(`E7b.json has no vector ${id}`)
  tested.add(id)
  return v
}
const absTol = (v: Vector, key?: string): number => {
  const a = v.tolerance.abs
  if (typeof a === 'number') return a
  if (a !== undefined && key !== undefined && typeof a[key] === 'number') return a[key]
  throw new Error(`${v.id}: no abs tolerance${key === undefined ? '' : ` for ${key}`}`)
}
const rec = (x: unknown): Record<string, unknown> => x as Record<string, unknown>
const numRec = (x: unknown): Record<string, number> => x as Record<string, number>

/** "311°17′" or "181°31′34″" → degrees. */
function dms(s: string): number {
  const m = s.match(/^(\d+)°(\d+)′(?:(\d+)″)?/)
  if (m === null) throw new Error(`not a d°m′ value: ${s}`)
  return Number(m[1]) + Number(m[2]) / 60 + Number(m[3] ?? 0) / 3600
}
const natureOf = (s: string): 1 | -1 => (s.startsWith('benefic') ? 1 : -1)
const MODES = ['ramanAshtami', 'byNature', 'alwaysBenefic'] as const
const withSettings = (p: DeepPartial<CalcSettings>): CalcSettings => mergeCalcSettings(p)
const sb = (r: StrengthResult): NonNullable<StrengthResult['shadbala']> => {
  if (r.shadbala === null) throw new Error('shadbala null')
  return r.shadbala
}

/** Raman's Standard Horoscope (1918-10-16 14:22:16 IST, 13°00′ N 77°35′ E) with the book longitudes (spec §B12.4). */
function ramanStandardInput(settings: CalcSettings): ReturnType<typeof strengthInputFromEphemeris> {
  const geo: GeoPosition = { lat: 13, lon: 77 + 35 / 60, elevation: 0 }
  const jd = gregorianToJd(1918, 10, 16, 14 + 22 / 60 + 16 / 3600 - 5.5)
  const inp = strengthInputFromEphemeris(jd, geo, settings)
  const line = SPEC_LINES[lineIndex('- Planet longitudes: Su 180°53′55″')] ?? ''
  const ayan = trueAyanamsaUt(jd, settings)
  for (const p of SEVEN) {
    const m = line.match(new RegExp(`${p} (\\d+°\\d+′\\d+″)`))
    if (m === null || m[1] === undefined) throw new Error(p)
    const lon = dms(m[1])
    inp.planets[p] = { ...inp.planets[p], lon, tropicalLon: norm(lon + ayan) }
  }
  return inp
}
const RAMAN_SETTINGS = (extra: DeepPartial<CalcSettings['strength']> = {}): CalcSettings =>
  withSettings({
    core: { ayanamsa: { mode: 'RAMAN' }, nodes: { type: 'true' } },
    strength: { ...extra, shadbala: { sunMoonCheshta: 'raman', ...extra.shadbala } },
  })

/** The AIFAS-SB example horoscope: 16:40 IST, 22 January 2000, New Delhi (Lahiri, the DEFAULT ayanamsa). */
const AIFAS_GEO: GeoPosition = { lat: 28.6139, lon: 77.209, elevation: 0 }
const AIFAS_JD = gregorianToJd(2000, 1, 22, 16 + 40 / 60 - 5.5)

describe('E7b.json §B3.2 Moon Pakṣa bala (PK)', () => {
  it('E7b-PK-01: Raman Ex. 18 (e = 130°23′, waxing): x, 60 − x, Moon doubled, under every moonMode', () => {
    const v = vec('E7b-PK-01')
    const e = norm(dms(String(v.input.moonSid)) - dms(String(v.input.sunSid)))
    expect(e).toBeCloseTo(Number(v.input.e_deg), 5)
    const exact = numRec(v.expected.exactFromPrintedInputs)
    expect(e / 3).toBeCloseTo(exact.x ?? NaN, 5)
    const printed = numRec(v.expected.paksha)
    for (const mode of v.settings['strength.shadbala.paksha.moonMode'] as (typeof MODES)[number][]) {
      // the full engine on the book's longitudes (sunMoonCheshta = raman doubles the Moon)
      const s = RAMAN_SETTINGS({ shadbala: { paksha: { moonMode: mode } } })
      const r = computeStrengthFromInput(ramanStandardInput(s), s)
      const got = sb(r)
      for (const p of SEVEN) expect(Math.abs(got[p].paksha - (printed[p] ?? NaN)), `${mode} ${p}: ${got[p].paksha}`).toBeLessThanOrEqual(absTol(v))
      // the exact rule on the printed minute values (the book's arc-second longitudes give 86.93)
      expect(2 * pakshaBala('Mo', dms(String(v.input.sunSid)), dms(String(v.input.moonSid)), 1, mode)).toBeCloseTo(exact.MoDoubled ?? NaN, 5)
      expect(r.context?.moonPakshaBenefic, mode).toBe(true)
      // natures as printed (Mercury malefic with the Sun in Libra)
      const nat = rec(v.input.natures)
      for (const p of SEVEN) expect(r.context?.nature?.[p], `${mode} nature ${p}`).toBe(natureOf(String(nat[p])))
    }
  })

  it('E7b-PK-02: AIFAS waning Moon (e = 197°26′): benefic under ramanAshtami and alwaysBenefic; byNature contradicts the print', () => {
    const v = vec('E7b-PK-02')
    const swe = rec(v.input.swissEphemerisCheck)
    const ch = rec(v.input.chart)
    expect(AIFAS_JD).toBeCloseTo(Number(swe.jdUt), 7)
    expect(AIFAS_JD).toBeCloseTo(gregorianToJd(2000, 1, 22, 11 + 10 / 60), 9) // swe.utc 2000-01-22T11:10:00Z
    expect(swe.utc).toBe('2000-01-22T11:10:00Z')
    expect(AIFAS_GEO.lat).toBe(ch.lat)
    expect(AIFAS_GEO.lon).toBe(ch.lon)
    // the engine's own positions at that instant (Lahiri) agree with the fixture's Swiss Ephemeris check
    const b = bodyPositions(AIFAS_JD, AIFAS_GEO, DEFAULT_CALC_SETTINGS)
    expect(Math.abs(b.Su.lon - Number(swe.sunSid))).toBeLessThan(1e-3)
    expect(Math.abs(b.Mo.lon - Number(swe.moonSid))).toBeLessThan(1e-3)
    const e = norm(b.Mo.lon - b.Su.lon)
    expect(Math.abs(e - Number(swe.e_deg))).toBeLessThan(1e-3)
    expect(Math.floor(e / 12) + 1).toBe(swe.tithi)
    // printed-input arithmetic
    const eP = norm(dms(String(v.input.moonSid)) - dms(String(v.input.sunSid)))
    expect(eP).toBeCloseTo(Number(v.input.e_deg), 3)
    const exact = numRec(v.expected.exactFromPrintedInputs)
    expect((360 - eP) / 3).toBeCloseTo(exact.x ?? NaN, 5)
    const printed = numRec(v.expected.printed)
    const perMode = rec(v.expected.perMode)
    const tol = absTol(v)
    for (const mode of v.settings['strength.shadbala.paksha.moonMode'] as (typeof MODES)[number][]) {
      // the exact rule on the printed longitudes
      const want = numRec(perMode[mode])
      const single = pakshaBala('Mo', dms(String(v.input.sunSid)), dms(String(v.input.moonSid)), -1, mode)
      expect(single, mode).toBeCloseTo(want.MoSingle ?? NaN, 5)
      // the full engine on the chart (Swiss Ephemeris positions), sunMoonCheshta = raman as in Table XV
      const s = withSettings({ strength: { shadbala: { sunMoonCheshta: 'raman', paksha: { moonMode: mode } } } })
      const r = computeStrength(AIFAS_JD, AIFAS_GEO, s)
      const got = sb(r)
      expect(Math.abs(got.Mo.paksha - (want.MoDoubled ?? NaN)), `${mode} Mo doubled ${got.Mo.paksha}`).toBeLessThanOrEqual(tol)
      if (mode === 'byNature') {
        expect(perMode.byNature).toMatchObject({ contradictsPrint: true })
        expect(Math.abs(got.Mo.paksha - (printed.MoDoubled_TableXV ?? NaN))).toBeGreaterThan(90)
        expect(r.context?.moonPakshaBenefic).toBe(false)
      } else {
        expect(Math.abs(got.Mo.paksha - (printed.MoDoubled_TableXV ?? NaN)), `${mode} vs Table XV`).toBeLessThanOrEqual(tol)
        expect(r.context?.moonPakshaBenefic).toBe(true)
      }
      // the other printed planets (Saturn's cell is excluded by the fixture as a print slip)
      for (const p of ['Su', 'Ma', 'Me', 'Ju', 'Ve'] as const) {
        expect(Math.abs(got[p].paksha - (printed[p] ?? NaN)), `${mode} ${p}: ${got[p].paksha}`).toBeLessThanOrEqual(tol)
      }
      expect(r.context?.moonPakshaMode).toBe(mode)
    }
  })

  it('E7b-PK-03: Raman §53 Aṣṭamī boundaries, half-open [84, 264), against the other two modes', () => {
    const v = vec('E7b-PK-03')
    const es = v.input.e_deg as number[]
    const want = rec(v.expected.MoSingle)
    for (const mode of v.settings['strength.shadbala.paksha.moonMode'] as (typeof MODES)[number][]) {
      const row = want[mode] as number[]
      expect(row.length).toBe(es.length)
      es.forEach((e, i) => {
        for (const nat of [1, -1] as const) {
          expect(Math.abs(pakshaBala('Mo', 0, e, nat, mode) - (row[i] ?? NaN)), `${mode} e=${e}`).toBeLessThanOrEqual(absTol(v))
        }
      })
    }
  })

  it('E7b-PK-04: V. P. Jain via PyJHora (waxing): structure 60 − x and 2x; the transcribed longitudes give x ≈ 54.40', () => {
    const v = vec('E7b-PK-04')
    const want = numRec(v.expected.paksha)
    const tol = absTol(v)
    const b = Number(v.input.printedBeneficValue)
    const nat = rec(v.input.natures)
    for (const p of SEVEN) {
      const n = natureOf(String(nat[p]))
      const single = n === 1 ? b : 60 - b
      expect(Math.abs((p === 'Mo' ? 2 * single : single) - (want[p] ?? NaN)), p).toBeLessThanOrEqual(tol)
    }
    const lt = rec(v.input.transcribedLongitudes)
    const su = dms(String(lt.Su))
    const mo = dms(String(lt.Mo))
    expect(norm(mo - su)).toBeCloseTo(Number(v.input.e_deg_fromTranscribedLongitudes), 3)
    for (const mode of MODES) {
      const x = pakshaBala('Mo', su, mo, 1, mode)
      expect(Math.abs(x - b), mode).toBeLessThan(0.03) // 54.40 vs the printed 54.38 (source longitudes unknown)
      expect(pakshaBala('Su', su, mo, -1, mode)).toBeCloseTo(60 - x, 12)
      expect(pakshaBala('Me', su, mo, 1, mode)).toBeCloseTo(x, 12)
    }
  })

  it('E7b-PK-05: Raman ch. XI Summary p. 106 (the Moon always with the benefics) is alwaysBenefic; §53 of the same book is the contrast', () => {
    const v = vec('E7b-PK-05')
    const es = v.input.e_deg as number[]
    const want = rec(v.expected.MoSingle)
    const modes = v.settings['strength.shadbala.paksha.moonMode'] as (typeof MODES)[number][]
    expect(modes).toEqual(['alwaysBenefic', 'ramanAshtami'])
    for (const mode of modes) {
      const row = want[mode] as number[]
      expect(row.length).toBe(es.length)
      es.forEach((e, i) => {
        // the Moon's own value follows moonMode alone; the nature passed in (B0.3) must not change it
        for (const nat of [1, -1] as const) {
          expect(Math.abs(pakshaBala('Mo', 0, e, nat, mode) - (row[i] ?? NaN)), `${mode} e=${e}`).toBeLessThanOrEqual(absTol(v))
          // and the same through real longitudes away from 0° (Sun 100°)
          expect(Math.abs(pakshaBala('Mo', 100, norm(100 + e), nat, mode) - (row[i] ?? NaN)), `${mode} e=${e} (Sun 100°)`).toBeLessThanOrEqual(absTol(v))
        }
      })
    }
    // the fixture's "discriminates": the two printed rows differ exactly on [264, 360) ∪ [0, 84), apart from e = 90 and 270
    const a = want.alwaysBenefic as number[]
    const r = want.ramanAshtami as number[]
    es.forEach((e, i) => {
      const disputed = e < 84 || e >= 264
      expect(Math.abs((a[i] ?? NaN) - (r[i] ?? NaN)) > absTol(v), `e=${e}`).toBe(disputed)
    })
  })

  it('E7b-PK-02, Bhāva bala: adopting the change moves the house whose madhya is in Cancer by the Moon\'s own change, and no other house', () => {
    // strength §B3.2 D21 rationale; §B9.2: Bhāvādhipati bala is the Ṣaḍbala total of the lord of the madhya's sign
    const v = vec('E7b-PK-02')
    const perMode = rec(v.expected.perMode)
    // AIFAS-SB's waning Moon: x under the new default, 60 − x under the old, each counted twice in the total
    const delta = (numRec(perMode.alwaysBenefic).MoDoubled ?? NaN) - (numRec(perMode.byNature).MoDoubled ?? NaN)
    expect(delta).toBeCloseTo(4 * (numRec(v.expected.exactFromPrintedInputs).x ?? NaN) - 120, 5)
    const now = computeStrength(AIFAS_JD, AIFAS_GEO, DEFAULT_CALC_SETTINGS)
    const before = computeStrength(AIFAS_JD, AIFAS_GEO, withSettings({ strength: { shadbala: { paksha: { moonMode: 'byNature' } } } }))
    const moonChange = sb(now).Mo.total - sb(before).Mo.total
    expect(Math.abs(moonChange - delta), `Moon ${moonChange}`).toBeLessThanOrEqual(absTol(v))
    for (const p of SEVEN) if (p !== 'Mo') expect(sb(now)[p].total, p).toBe(sb(before)[p].total)
    const rowsNow = now.bhavaBala ?? []
    const rowsBefore = before.bhavaBala ?? []
    expect(rowsNow.length).toBe(12)
    // AIFAS-SB Table XXXIV (p. 46): bhava II's madhya is 3 S 19°03′ (Cancer), its lord the Moon, 8.28 rūpas
    const printed = rec(v.expected.printedBhavaII)
    const t34 = rec(printed.TableXXXIV_p46)
    const t36 = numRec(printed.TableXXXVI_p50)
    expect(t34.lord).toBe('Mo')
    const CANCER = 3
    expect(t34.madhyaSign).toBe(CANCER)
    const moved = rowsNow.filter((r) => r.sign === CANCER).map((r) => r.bhava)
    expect(moved).toEqual([t34.bhava]) // this chart's 2nd madhya lies in Cancer, as in the book
    // Table XXXVI (p. 50) gives bhava II the Moon's Table XXXII total as its adhipati bala (§B9.2), and Table XXXIV
    // the same total in rūpas; the engine's row carries its own Moon total the same way, under both modes
    expect(t36.bhava).toBe(t34.bhava)
    expect(t36.adhipati).toBe(numRec(printed).TableXXXII_p42_MoTotal)
    expect(Number(t34.rupas)).toBe(Math.round(((t36.adhipati ?? NaN) / 60) * 100) / 100)
    const row2Now = rowsNow.find((r) => r.bhava === t36.bhava)
    const row2Before = rowsBefore.find((r) => r.bhava === t36.bhava)
    expect(row2Now?.adhipati).toBeCloseTo(sb(now).Mo.total, 9)
    expect(row2Before?.adhipati).toBeCloseTo(sb(before).Mo.total, 9)
    // the book's own row: dig 40 and drishti −17.66 add to 518.97, not the printed total 518.67 (a 0.30 print slip)
    expect(Math.abs((t36.adhipati ?? NaN) + (t36.dig ?? NaN) + (t36.drishti ?? NaN) - (t36.total ?? NaN) - 0.3)).toBeLessThan(1e-9)
    rowsNow.forEach((r, i) => {
      const b = rowsBefore[i]
      expect(b?.bhava).toBe(r.bhava)
      if (r.sign === CANCER) {
        expect(r.adhipati - (b?.adhipati ?? NaN), `bhava ${r.bhava} adhipati`).toBeCloseTo(moonChange, 9)
        expect(r.total - (b?.total ?? NaN), `bhava ${r.bhava} total`).toBeCloseTo(moonChange, 9)
        expect({ ...r, adhipati: 0, total: 0 }).toEqual({ ...b, adhipati: 0, total: 0 })
      } else expect(r, `bhava ${r.bhava}`).toEqual(b)
    })
  })

  it('E7b-BB-01, Bhāva bala at high latitudes: every house whose Śrīpati madhya is in Cancer (three or four here) moves by the Moon\'s change', () => {
    // strength §B3.2 D21 rationale, §B9.1 (Porphyry madhyas), §B9.2 (Bhāvādhipati = the lord's Ṣaḍbala total)
    const v = vec('E7b-BB-01')
    const charts = v.input.charts as { place: string; lat: number; lon: number; utc: string; jdUt: number }[]
    const want = v.expected.charts as { madhyaSigns: number[]; cancerBhavas: number[]; elongation: number; x: number; moonTotalChange: number }[]
    expect(charts.length).toBe(2)
    expect(want.length).toBe(charts.length)
    const CANCER = 3
    charts.forEach((c, i) => {
      const w = want[i]
      if (w === undefined) throw new Error(`${c.place}: no expected record`)
      // the fixture's own arithmetic: a waning Moon (e ≥ 180) takes x under alwaysBenefic, 60 − x under byNature, twice
      expect(w.elongation, c.place).toBeGreaterThanOrEqual(180)
      expect(w.x).toBeCloseTo((360 - w.elongation) / 3, 5)
      expect(w.moonTotalChange).toBeCloseTo(4 * w.x - 120, 5)
      expect(w.cancerBhavas).toEqual(w.madhyaSigns.flatMap((s, h) => (s === CANCER ? [h + 1] : [])))
      expect(w.cancerBhavas.length, c.place).toBeGreaterThanOrEqual(3)
      // the instant is the stated UTC
      const t = new Date(c.utc)
      expect(gregorianToJd(t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate(), t.getUTCHours() + t.getUTCMinutes() / 60)).toBeCloseTo(c.jdUt, 9)
      const geo: GeoPosition = { lat: c.lat, lon: c.lon, elevation: 0 }
      const now = computeStrength(c.jdUt, geo, DEFAULT_CALC_SETTINGS)
      const before = computeStrength(c.jdUt, geo, withSettings({ strength: { shadbala: { paksha: { moonMode: 'byNature' } } } }))
      const moonChange = sb(now).Mo.total - sb(before).Mo.total
      expect(Math.abs(moonChange - w.moonTotalChange), `${c.place}: Moon ${moonChange}`).toBeLessThanOrEqual(absTol(v))
      for (const p of SEVEN) if (p !== 'Mo') expect(sb(now)[p].total, `${c.place} ${p}`).toBe(sb(before)[p].total)
      const rowsNow = now.bhavaBala ?? []
      const rowsBefore = before.bhavaBala ?? []
      expect(rowsNow.map((r) => r.sign), c.place).toEqual(w.madhyaSigns)
      expect(rowsNow.filter((r) => r.sign === CANCER).map((r) => r.bhava), c.place).toEqual(w.cancerBhavas)
      rowsNow.forEach((r, k) => {
        const b = rowsBefore[k]
        expect(b?.bhava).toBe(r.bhava)
        if (w.cancerBhavas.includes(r.bhava)) {
          expect(r.adhipati, `${c.place} bhava ${r.bhava} adhipati = Moon total`).toBeCloseTo(sb(now).Mo.total, 9)
          expect(r.total - (b?.total ?? NaN), `${c.place} bhava ${r.bhava} total`).toBeCloseTo(moonChange, 9)
          expect({ ...r, adhipati: 0, total: 0 }).toEqual({ ...b, adhipati: 0, total: 0 })
        } else expect(r, `${c.place} bhava ${r.bhava}`).toEqual(b)
      })
    })
  })
})

describe('E7b.json §B8 Ishta/Kashta (IK)', () => {
  it('E7b-IK-01: C(Sun) = fold(sayana Sun + 90)/3 (Raman Ex. 60), under both methods; not the Ayana bala', () => {
    const v = vec('E7b-IK-01')
    const c = ishtaKashtaCheshta('Su', dms(String(v.input.sunSayana)), 0, 0, 0)
    expect(Math.abs(c - Number(v.expected.C_Sun))).toBeLessThanOrEqual(absTol(v))
    expect(Math.abs(c - Number(v.expected.printed))).toBeLessThan(0.05) // the book's 22.66 is a 0.049 slip
    expect(Math.abs(c - Number(rec(v.expected.notTheAyanaBala).RamanAyanaSingle_Ex33))).toBeGreaterThan(3)
    for (const method of v.settings['strength.ishtaKashta.method'] as ('geometric' | 'bphsRashmi')[]) {
      // C enters each method's formula unchanged (U = 3.00 as in Ex. 62)
      const ik = ishtaKashta(3, c, method)
      expect(ik.ishta, method).toBeCloseTo(method === 'geometric' ? Math.sqrt(3 * c) : (3 + c) / 2, 12)
    }
  })

  it('E7b-IK-02: C(Moon) = fold(Mo − Su)/3 (Raman Ex. 61)', () => {
    const v = vec('E7b-IK-02')
    const c = ishtaKashtaCheshta('Mo', 0, dms(String(v.input.sunSid)), dms(String(v.input.moonSid)), 0)
    expect(Math.abs(c - Number(v.expected.C_Moon))).toBeLessThanOrEqual(1e-5)
    expect(Math.abs(c - Number(v.expected.printed))).toBeLessThanOrEqual(absTol(v))
  })

  it('E7b-IK-03: geometric Ishta = √(U·C) (Raman Ex. 62)', () => {
    const v = vec('E7b-IK-03')
    const U = numRec(v.input.U)
    const C = numRec(v.input.C)
    const printed = numRec(rec(v.expected).ishta)
    const exact = numRec(v.expected.exactFromPrintedInputs)
    for (const p of Object.keys(printed)) {
      const got = ishtaKashta(U[p] ?? NaN, C[p] ?? NaN, 'geometric').ishta
      expect(Math.abs(got - (printed[p] ?? NaN)), p).toBeLessThanOrEqual(absTol(v, p))
      expect(got, p).toBeCloseTo(exact[p] ?? NaN, 3)
    }
  })

  it('E7b-IK-04: geometric Kashta = √((60 − U)(60 − C)) (Raman Ex. 63)', () => {
    const v = vec('E7b-IK-04')
    const U = numRec(v.input.U)
    const C = numRec(v.input.C)
    const printed = numRec(v.expected.kashta)
    const exact = numRec(v.expected.exactFromPrintedInputs)
    for (const p of Object.keys(printed)) {
      const got = ishtaKashta(U[p] ?? NaN, C[p] ?? NaN, 'geometric').kashta
      expect(Math.abs(got - (printed[p] ?? NaN)), p).toBeLessThanOrEqual(absTol(v, p))
      expect(got, p).toBeCloseTo(exact[p] ?? NaN, 3)
    }
  })

  it('E7b-IK-01 … IK-04 through the whole engine: Raman Ex. 62–63 for the Sun and the Moon, under every moonMode; not the Ayana-bala C', () => {
    // The strength-ext contract points (strength §B8): C(Sun) = fold(λSun,trop + 90)/3, C(Moon) = fold(Mo − Su)/3
    // whatever moonMode says, √ of the products with no clamp. The engine reads the book's longitudes (§B12.4); its
    // Uchcha is 3.03 for the Sun where Ex. 62 uses the printed 3.00 (a 0.03 difference: tolerance 0.05).
    const ishta = numRec(vec('E7b-IK-03').expected.ishta)
    const kashta = numRec(vec('E7b-IK-04').expected.kashta)
    const ayanaSun = Number(rec(vec('E7b-IK-01').expected.notTheAyanaBala).RamanAyanaSingle_Ex33)
    for (const mode of MODES) {
      const s = RAMAN_SETTINGS({ shadbala: { paksha: { moonMode: mode } } })
      const got = sb(computeStrengthFromInput(ramanStandardInput(s), s))
      for (const p of ['Su', 'Mo'] as const) {
        expect(Math.abs(got[p].ishta - (ishta[p] ?? NaN)), `${mode} ishta ${p}: ${got[p].ishta}`).toBeLessThanOrEqual(0.05)
        expect(Math.abs(got[p].kashta - (kashta[p] ?? NaN)), `${mode} kashta ${p}: ${got[p].kashta}`).toBeLessThanOrEqual(0.05)
      }
      // the pre-E7b C(Sun), the single Ayana bala (19.06, Ex. 33), misses the print by more than 0.5 in Iṣṭa
      expect(Math.abs(Math.sqrt(got.Su.uchcha * ayanaSun) - (ishta.Su ?? NaN))).toBeGreaterThan(0.5)
    }
  })

  it('strength-ext dump: ishta_kashta is null exactly when Shadbala is (strength §B3.0; Tromsø, E7b-PO-01/02)', () => {
    const s = withSettings({ core: { sunrise: { definition: 'upperLimbRefracted' } } })
    const tromso = (hour: number, minute: number) =>
      computeChart(
        {
          name: `Tromsø 2025-11-26 ${hour}:${minute}`,
          dateTime: { year: 2025, month: 11, day: 26, hour, minute, second: 0 },
          place: { name: 'Tromsø', lat: 69.6492, lon: 18.9553, elevation: 0, tz: 'Europe/Oslo' },
          timeMode: 'zone',
        },
        s,
      )
    // PO-01: 11:30 CET, a day birth with no next sunrise (computed); PO-02: 20:00 CET, a night birth (not computed)
    expect(vec('E7b-PO-01').input.local).toMatch(/^2025-11-26 11:30 CET/)
    expect(vec('E7b-PO-02').input.local).toMatch(/^2025-11-26 20:00 CET/)
    // the same instants as the vectors (the chart's jdUt is UT1, within a second of the vectors' UTC-based JD)
    const day = tromso(11, 30)
    expect(Math.abs(day.time.jdUt - Number(vec('E7b-PO-01').input.tJdUt)) * 86400).toBeLessThan(1)
    const night = tromso(20, 0)
    expect(Math.abs(night.time.jdUt - Number(vec('E7b-PO-02').input.tJdUt)) * 86400).toBeLessThan(1)
    const d = strengthExtDump(day)
    expect(day.strength.shadbala).not.toBeNull()
    expect(d.ishta_kashta).not.toBeNull()
    for (const p of SEVEN) expect(d.ishta_kashta?.[p], p).toEqual({ ishta: sb(day.strength)[p].ishta, kashta: sb(day.strength)[p].kashta })
    expect(d.bhava_bala?.birth_period).toBe('day')
    const n = strengthExtDump(night)
    expect(night.strength.shadbala).toBeNull()
    expect(n.ishta_kashta).toBeNull()
    expect(n.bhava_bala).toBeNull()
  })
})

describe('E7b.json §B3.4 Hora (HR)', () => {
  it('E7b-HR-01: Raman Ex. 31, Wednesday, 8 h 06 m after sunrise → k = 8, Chandra', () => {
    const v = vec('E7b-HR-01')
    const sr = 2451545.25
    const h = horaLordAt(sr + (8 + 6 / 60) / 24, sr, sr + 0.5, sr + 1, v.input.varaLord as SevenPlanetId, 'equal')
    expect(h).toEqual({ index: v.expected.k, lord: v.expected.horaLord })
    expect(h.index + 1).toBe(v.expected.horaNumber)
  })

  it('E7b-HR-02: AIFAS, Saturday, 9 h 23 m after sunrise → k = 9, Mars (formula and the full engine)', () => {
    const v = vec('E7b-HR-02')
    const sr = 2451545.25
    const h = horaLordAt(sr + (9 + 23 / 60) / 24, sr, sr + 0.4, sr + 1, v.input.varaLord as SevenPlanetId, 'equal')
    expect(h).toEqual({ index: v.expected.k, lord: v.expected.horaLord })
    // the same chart through the engine (DEFAULT settings: hinduGeometric sunrise)
    const r = computeStrength(AIFAS_JD, AIFAS_GEO, DEFAULT_CALC_SETTINGS)
    expect(r.context?.varaLord).toBe(v.input.varaLord)
    expect(r.context?.horaIndex).toBe(v.expected.k)
    expect(r.context?.horaLord).toBe(v.expected.horaLord)
    expect(sb(r).Ma.hora).toBe(60)
  })

  for (const id of ['E7b-HR-03', 'E7b-HR-04', 'E7b-HR-05', 'E7b-HR-06', 'E7b-HR-07']) {
    it(`${id}: Vedic day longer than 24 h; birth in [sr + 24 h, nsr) keeps the 24th hora (clamp)`, () => {
      const v = vec(id)
      const geo: GeoPosition = { lat: Number(v.input.lat), lon: Number(v.input.lon), elevation: 0 }
      const s = withSettings({ core: { sunrise: { definition: v.settings['core.sunrise.definition'] as 'hinduGeometric' } } })
      expect(s.strength.shadbala.hora.mode).toBe(v.settings['strength.shadbala.hora.mode'])
      const t = Number(v.input.tJdUt)
      const day = vedicDayAt(t, geo, s)
      // the engine's sunrises agree with pyswisseph (< 0.2 s)
      expect(Math.abs((day.sunrise ?? NaN) - Number(v.input.sunriseJdUt)) * 86400).toBeLessThan(0.2)
      expect(Math.abs((day.nextSunrise ?? NaN) - Number(v.input.nextSunriseJdUt)) * 86400).toBeLessThan(0.2)
      // the clamp is what decides: unclamped k would be 24
      expect(Math.floor((t - (day.sunrise ?? NaN)) * 24)).toBe(rec(v.expected.unclampedWouldGive).k)
      const r = computeStrength(t, geo, s)
      expect(r.context?.varaLord).toBe(v.input.varaLord)
      expect(r.context?.horaIndex).toBe(v.expected.horaIndex)
      expect(r.context?.horaLord).toBe(v.expected.horaLord)
      const got = sb(r)
      for (const p of SEVEN) expect(got[p].hora, p).toBe(p === v.expected.horaLord ? 60 : 0)
    })
  }

  it('E7b-HR-06: the polar-circle day length of §B3.4 and C.14 (Murmansk 68.97 N, 33.08 E) and its latitude sensitivity', () => {
    const v = vec('E7b-HR-06')
    const s = withSettings({ core: { sunrise: { definition: v.settings['core.sunrise.definition'] as 'hinduGeometric' } } })
    const t = Number(v.input.tJdUt)
    const day = vedicDayAt(t, { lat: Number(v.input.lat), lon: Number(v.input.lon), elevation: 0 }, s)
    const excess = ((day.nextSunrise ?? NaN) - (day.sunrise ?? NaN) - 1) * 1440
    expect(Math.abs(excess - Number(v.expected.dayLengthMinusDayMinutes)), `L − 24 h = ${excess} min`).toBeLessThan(0.01)
    // the clamped 24th hora runs from sr + 23 h to the next sunrise: 1 h 28.6 min (§B3.4 "1 h 29 min")
    expect(Math.abs(60 + excess - Number(v.expected.twentyFourthHoraMinutes))).toBeLessThan(0.01)
    expect(Math.round(60 + excess)).toBe(89)
    // 0.01° further south the same night's day is 4.2 min shorter (§B3.4: ill-conditioned in latitude)
    const near = rec(v.input.latitudeSensitivity)
    const d2 = vedicDayAt(t, { lat: Number(near.lat), lon: Number(near.lon), elevation: 0 }, s)
    expect(Math.abs((d2.sunrise ?? NaN) - Number(near.sunriseJdUt)) * 86400).toBeLessThan(0.2)
    expect(Math.abs((d2.nextSunrise ?? NaN) - Number(near.nextSunriseJdUt)) * 86400).toBeLessThan(0.2)
    const excess2 = ((d2.nextSunrise ?? NaN) - (d2.sunrise ?? NaN) - 1) * 1440
    expect(excess - excess2).toBeGreaterThan(4)
  })
  it('E7b-HR-07: C.14 gives examples, not a bound: at Longyearbyen (78.22 N, 15.65 E) ahoratra/24 moves the 24th hora by 46.9 min', () => {
    const v = vec('E7b-HR-07')
    const s = withSettings({ core: { sunrise: { definition: v.settings['core.sunrise.definition'] as 'hinduGeometric' } } })
    const t = Number(v.input.tJdUt)
    const day = vedicDayAt(t, { lat: Number(v.input.lat), lon: Number(v.input.lon), elevation: 0 }, s)
    const excess = ((day.nextSunrise ?? NaN) - (day.sunrise ?? NaN) - 1) * 1440
    expect(Math.abs(excess - Number(v.expected.dayLengthMinusDayMinutes)), `L − 24 h = ${excess} min`).toBeLessThan(0.01)
    // the clamped 24th hora runs from sr + 23 h to the next sunrise: 1 h 48.9 min (§B3.4 "1 h 49 min")
    expect(Math.abs(60 + excess - Number(v.expected.twentyFourthHoraMinutes))).toBeLessThan(0.01)
    expect(Math.round(60 + excess)).toBe(109)
    // §B3.4: ahoratra/24 moves the boundary after hora k by |L − 24 h|·(k + 1)/24; before the 24th hora k = 22
    const move = (excess * 23) / 24
    expect(Math.abs(move - Number(v.expected.ahoratraBoundaryMoveMinutes))).toBeLessThan(0.01)
    // more than Murmansk's move (E7b-HR-06's own day length) and more than the former "up to about 27 min"
    const murmansk = (Number(vec('E7b-HR-06').expected.dayLengthMinusDayMinutes) * 23) / 24
    const beyond = numRec(v.expected.exceedsMinutes)
    expect(Math.abs(murmansk - (beyond.murmanskMoveE7bHR06 ?? NaN))).toBeLessThan(0.0001)
    expect(move).toBeGreaterThan(murmansk)
    expect(move).toBeGreaterThan(beyond.formerCap ?? NaN)
    // 0.01° further south the same night's day is 4.05 min shorter; at 78.23 N there is no sunrise that night
    const near = rec(v.input.latitudeSensitivity)
    const d2 = vedicDayAt(t, { lat: Number(near.lat), lon: Number(near.lon), elevation: 0 }, s)
    expect(Math.abs((d2.sunrise ?? NaN) - Number(near.sunriseJdUt)) * 86400).toBeLessThan(0.2)
    expect(Math.abs((d2.nextSunrise ?? NaN) - Number(near.nextSunriseJdUt)) * 86400).toBeLessThan(0.2)
    expect(excess - ((d2.nextSunrise ?? NaN) - (d2.sunrise ?? NaN) - 1) * 1440).toBeGreaterThan(4)
  })
})

describe('E7b.json §B3.0 polar context (PO), Tromsø 2025-11-26/28 under upperLimbRefracted', () => {
  const tromso = (v: Vector): GeoPosition => ({ lat: Number(v.input.lat), lon: Number(v.input.lon), elevation: 0 })
  const settingsOf = (v: Vector): CalcSettings =>
    withSettings({ core: { sunrise: { definition: v.settings['core.sunrise.definition'] as 'upperLimbRefracted' } } })

  it('E7b-PO-01: day birth on the last day before the polar night: defined, no SUNRISE_POLAR', () => {
    const v = vec('E7b-PO-01')
    const s = settingsOf(v)
    expect(s.strength.bhavaBala.twilightMinutes).toBe(v.settings['strength.bhavaBala.twilightMinutes'])
    const t = Number(v.input.tJdUt)
    const day = vedicDayAt(t, tromso(v), s)
    expect(Math.abs((day.sunrise ?? NaN) - Number(v.input.sunriseJdUt)) * 86400).toBeLessThan(1)
    expect(Math.abs((day.sunset ?? NaN) - Number(v.input.sunsetJdUt)) * 86400).toBeLessThan(1)
    expect(day.nextSunrise).toBe(v.input.nextSunriseJdUt)
    const w: ChartWarning[] = []
    const r = computeStrength(t, tromso(v), s, w)
    expect(w.filter((x) => x.code === 'SUNRISE_POLAR')).toEqual([])
    expect(r.shadbala !== null && r.bhavaBala !== null).toBe(v.expected.shadbalaDefined)
    expect(r.context).toMatchObject(rec(v.expected.context))
    const got = sb(r)
    for (const p of SEVEN) expect(got[p].tribhaga, `tribhaga ${p}`).toBe(p === 'Su' || p === 'Ju' ? 60 : 0)
    for (const p of SEVEN) expect(got[p].vara, `vara ${p}`).toBe(p === 'Me' ? 45 : 0)
    for (const p of SEVEN) expect(got[p].hora, `hora ${p}`).toBe(p === 'Me' ? 60 : 0)
  })

  it('E7b-PO-02: night birth with no next sunrise: null, exactly the printed warning', () => {
    const v = vec('E7b-PO-02')
    const w: ChartWarning[] = []
    const r = computeStrength(Number(v.input.tJdUt), tromso(v), settingsOf(v), w)
    expect(r).toEqual({ shadbala: v.expected.shadbala, bhavaBala: v.expected.bhavaBala, context: v.expected.context })
    expect(w).toEqual(v.expected.warnings)
  })

  it('E7b-PO-03: no sunrise in the look-back: null, one warning, data.missing = day.missing joined', () => {
    const v = vec('E7b-PO-03')
    const t = Number(v.input.tJdUt)
    const s = settingsOf(v)
    const day = vedicDayAt(t, tromso(v), s)
    expect(day.missing[0]).toBe('sunrise')
    const w: ChartWarning[] = []
    const r = computeStrength(t, tromso(v), s, w)
    expect(r).toEqual({ shadbala: v.expected.shadbala, bhavaBala: v.expected.bhavaBala, context: v.expected.context })
    const want = (v.expected.warnings as Record<string, unknown>[])[0] ?? {}
    expect(w.length).toBe(1)
    expect(w[0]).toMatchObject({ code: want.code, severity: want.severity, source: want.source, data: { missing: day.missing.join(','), period: null } })
    const names = day.missing.map((e) => (e === 'nextSunrise' ? 'next sunrise' : e))
    const list = names.length === 1 ? names[0] : `${names.slice(0, -1).join(', ')} or ${names[names.length - 1]}`
    // strength §B3.0 <needs>: a missing sunrise takes the first row under either hora.mode
    expect(w[0]?.message).toBe(`Ṣaḍbala and Bhāva bala are not computed: this Vedic day has no ${list} at this place (Tribhāga, Vāra and Horā bala need it).`)
  })
})

describe('E7b.json §B0.3 the Moon\'s nature for aspects (DR, contrast)', () => {
  it('E7b-DR-01: AIFAS Table XXXI counts the waning Moon (e = 197°26′) benefic in Drik bala; §B0.3 (DISPUTED) keeps her malefic', () => {
    const v = vec('E7b-DR-01')
    expect(v.kind).toBe('contrast')
    const lp = rec(v.input.longitudesPrinted)
    const lons = Object.fromEntries(SEVEN.map((p) => [p, dms(String(lp[p]))])) as Record<SevenPlanetId, number>
    expect(norm(lons.Mo - lons.Su)).toBeCloseTo(Number(v.input.e_deg), 5)
    const s = {
      drishti: { specialModel: v.settings['strength.drishti.specialModel'] as 'bphsAdditive' },
      shadbala: { drik: { jupiterMercuryFull: v.settings['strength.shadbala.drik.jupiterMercuryFull'] as boolean } },
    }
    expect(s).toEqual({ drishti: { specialModel: 'bphsAdditive' }, shadbala: { drik: { jupiterMercuryFull: false } } })
    const np = rec(v.input.naturesPrinted)
    const printedNat = Object.fromEntries(SEVEN.map((p) => [p, natureOf(String(np[p]))])) as Record<SevenPlanetId, 1 | -1>
    const rule = rec(v.expected.ruleFromPrintedLongitudes)
    const ruleAbs = v.tolerance.ruleAbs ?? NaN
    // the rule (§B0.4 bphsAdditive, every aspect 1/4) once with the Moon benefic and once malefic
    for (const [label, moon] of [
      ['moonBenefic', 1],
      ['moonMalefic', -1],
    ] as const) {
      const want = numRec(rule[label])
      for (const p of SEVEN) {
        const got = drishtiOnPoint(lons[p], lons, { ...printedNat, Mo: moon }, s, p)
        expect(Math.abs(got - (want[p] ?? NaN)), `${label} ${p}: ${got}`).toBeLessThanOrEqual(ruleAbs)
      }
    }
    // the discriminating printed cells side with the benefic Moon
    const printed = numRec(v.expected.printedTableXXXI)
    const withAngles = numRec(v.expected.ruleWithPrintedAnglesMoonBenefic)
    const cellsOf = v.expected.discriminatingCells as SevenPlanetId[]
    expect(cellsOf).toEqual(['Ma', 'Me'])
    for (const p of cellsOf) {
      expect(Math.abs((printed[p] ?? NaN) - (numRec(rule.moonBenefic)[p] ?? NaN)), `${p} vs Moon benefic`).toBeLessThanOrEqual(absTol(v))
      expect(Math.abs((printed[p] ?? NaN) - (numRec(rule.moonMalefic)[p] ?? NaN)), `${p} vs Moon malefic`).toBeGreaterThan(10)
      expect(Math.abs((printed[p] ?? NaN) - (withAngles[p] ?? NaN)), `${p} with the printed angles`).toBeLessThanOrEqual(0.005)
    }
    // the Table XXIX angles the fixture transcribes where they differ from the printed longitudes
    for (const [k, a] of Object.entries(rec(v.input.anglesFromPrintedLongitudes))) {
      const [y, p] = k.split('->') as [SevenPlanetId, SevenPlanetId]
      expect(Math.abs(norm(lons[p] - lons[y]) - dms(String(a))), k).toBeLessThan(1e-9)
    }
    // the contrast: §B0.3 (the waxing test) makes this Moon malefic for aspects, so the engine's Drik bala for Mars and
    // Mercury is the moonMalefic row, not the print (Ketu: the Swiss Ephemeris mean node of E7b-ME-02)
    const ke = Number(FIXTURE.vectors.find((x) => x.id === 'E7b-ME-02')?.input.KeSid_swissEphemerisMeanNode)
    const nat = planetNatures({ ...lons, Ra: norm(ke + 180), Ke: ke }, DEFAULT_CALC_SETTINGS.strength.common)
    expect(nat.Mo === 1 ? 'benefic' : 'malefic').toBe(v.expected.strengthB03MoonNature)
    expect(nat).toEqual({ ...printedNat, Mo: -1 })
    for (const p of cellsOf) {
      const got = drishtiOnPoint(lons[p], lons, nat, s, p)
      expect(Math.abs(got - (numRec(rule.moonMalefic)[p] ?? NaN)), `engine ${p}`).toBeLessThanOrEqual(ruleAbs)
    }
  })
})

describe('E7b.json §B6 Dṛk bala weights (DK)', () => {
  it('E7b-DK-01: Raman §120, Ex. 54–55: Drik bala is a quarter of the Drishti Pinda, Jupiter\'s aspect included (jupiterMercuryFull = false)', () => {
    const v = vec('E7b-DK-01')
    expect(v.settings).toEqual({ 'strength.shadbala.drik.jupiterMercuryFull': false, 'strength.drishti.specialModel': 'bphsAdditive' })
    const pinda = numRec(v.input.drishtiPindaPrinted_Ex55)
    const drik = numRec(v.expected.drikPrinted_Ex55)
    // the printed rule: every planet's Drik bala is ¼ of its pinda, to the print's 0.01
    for (const p of SEVEN) expect(Math.abs((pinda[p] ?? NaN) / 4 - (drik[p] ?? NaN)), p).toBeLessThanOrEqual(absTol(v))
    // Ravi's and Budha's Ex. 54 columns: the pinda is their sum, Guru's full aspect included, and it too is quartered
    const cells = v.expected.discriminatingCells as SevenPlanetId[]
    expect(cells).toEqual(['Su', 'Me'])
    const asp = rec(v.input.aspectsOnPrinted_Ex54)
    const full = numRec(v.expected.jupiterMercuryFullReading)
    for (const p of cells) {
      const a = numRec(asp[p])
      const sum = Object.values(a).reduce((x, y) => x + y, 0)
      expect(Math.abs(sum - (pinda[p] ?? NaN)), `${p} column`).toBeLessThanOrEqual(absTol(v))
      const ju = a.Ju ?? NaN
      expect(ju + (sum - ju) / 4, p).toBeCloseTo(full[p] ?? NaN, 9)
      expect(Math.abs((full[p] ?? NaN) - (drik[p] ?? NaN)), p).toBeGreaterThan(30)
    }
    // the engine on the same chart (the book's longitudes), both settings
    const nat = rec(v.input.naturesPrinted)
    for (const jmf of [false, true]) {
      const s = RAMAN_SETTINGS({ shadbala: { drik: { jupiterMercuryFull: jmf } } })
      const r = computeStrengthFromInput(ramanStandardInput(s), s)
      for (const p of SEVEN) expect(r.context?.nature?.[p], `nature ${p}`).toBe(natureOf(String(nat[p])))
      const got = sb(r)
      for (const p of SEVEN) {
        const off = Math.abs(got[p].drik - (drik[p] ?? NaN))
        if (!jmf) expect(off, `quarter ${p}: ${got[p].drik}`).toBeLessThanOrEqual(v.tolerance.engineAbs ?? NaN)
        else if (cells.includes(p)) expect(off, `full ${p}: ${got[p].drik}`).toBeGreaterThan(30)
      }
    }
  })
})

describe('E7b.json §B3.6 Yuddha (YD)', () => {
  /** Smallest pairwise separation of the five star-planets (astro-core §7.4 measures |signedDiff|). */
  const minSeparation = (lons: Record<string, number>): number => {
    const ids = Object.keys(lons)
    let m = Infinity
    for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) m = Math.min(m, Math.abs(signedDiff(lons[ids[i] ?? ''] ?? NaN, lons[ids[j] ?? ''] ?? NaN)))
    return m
  }

  it('E7b-YD-01: Raman Standard Horoscope has no war (Ex. 34); refutes the Me–Ju pair of the PyJHora transcription', () => {
    const v = vec('E7b-YD-01')
    const lt = rec(v.input.longitudesTranscribed)
    const lons = Object.fromEntries(Object.entries(lt).map(([k, x]) => [k, dms(String(x))]))
    expect(minSeparation(lons) * 60).toBeCloseTo(10 * 60 + 21 + 38 / 60, 2) // Me–Ve 10°21′38″
    const s = RAMAN_SETTINGS()
    expect(s.core.grahaYuddha.maxSeparationDeg).toBe(v.settings['core.grahaYuddha.maxSeparationDeg'])
    const inp = ramanStandardInput(s)
    expect(inp.yuddha).toEqual([]) // the dignity unit's pairs at that instant
    const r = computeStrengthFromInput(inp, s)
    expect(r.context?.yuddha).toEqual(v.expected.contextYuddha)
    const got = sb(r)
    for (const p of SEVEN) expect(got[p].yuddha, p).toBe(numRec(v.expected.yuddhaBala)[p])
  })

  it('E7b-YD-02: AIFAS example has no war (p. 24, Table XV)', () => {
    const v = vec('E7b-YD-02')
    const lt = rec(v.input.longitudesPrinted_TableI)
    expect(minSeparation(Object.fromEntries(Object.entries(lt).map(([k, x]) => [k, dms(String(x))])))).toBeGreaterThan(1)
    expect(DEFAULT_CALC_SETTINGS.core.grahaYuddha.maxSeparationDeg).toBe(v.settings['core.grahaYuddha.maxSeparationDeg'])
    const r = computeStrength(AIFAS_JD, AIFAS_GEO, DEFAULT_CALC_SETTINGS)
    expect(r.context?.yuddha).toEqual(v.expected.contextYuddha)
    const got = sb(r)
    for (const p of SEVEN) expect(got[p].yuddha, p).toBe(numRec(v.expected.yuddhaBala)[p])
  })

  it('E7b-YD-03: ramanDiameter Δ = |P_a − P_b| / |D_a − D_b| with Raman §77 diameters; P includes Abda, Masa, Vara', () => {
    const v = vec('E7b-YD-03')
    expect(BIMBA_DIAMETER).toEqual(v.input.diameters)
    const cases = v.input.cases as { pair: [keyof typeof BIMBA_DIAMETER, keyof typeof BIMBA_DIAMETER]; P_a_minus_P_b: number }[]
    const amounts = v.expected.amounts as number[]
    cases.forEach((cs, i) => {
      const [a, b] = cs.pair
      expect(Math.abs(cs.P_a_minus_P_b / Math.abs(BIMBA_DIAMETER[a] - BIMBA_DIAMETER[b]) - (amounts[i] ?? NaN)), cs.pair.join('–')).toBeLessThanOrEqual(absTol(v))
    })
    // Through the engine: a Me–Ju war on the AIFAS chart (a Saturday: Vara 45 is Saturn's, so take the pair whose
    // Abda/Masa/Vara differ). The amount uses P with Abda, Masa and Vara; PyJHora's P (without them) would differ.
    const s = withSettings({ strength: { shadbala: { yuddha: { method: v.settings['strength.shadbala.yuddha.method'] as 'ramanDiameter' } } } })
    const base = strengthInputFromEphemeris(AIFAS_JD, AIFAS_GEO, s)
    const probe = sb(computeStrengthFromInput(base, s))
    const extra = (p: SevenPlanetId): number => probe[p].abda + probe[p].masa + probe[p].vara
    const stars = ['Ma', 'Me', 'Ju', 'Ve', 'Sa'] as const
    // a before b in STAR order, as DignityResult.yuddha lists them
    const pair = stars.flatMap((a, i) => stars.slice(i + 1).filter((b) => extra(a) !== extra(b)).map((b) => [a, b] as const))[0]
    if (pair === undefined) throw new Error('no star-planet pair with different Abda/Masa/Vara on this chart')
    const [a, b] = pair
    const r = computeStrengthFromInput({ ...base, yuddha: [{ a, b, separationDeg: 0.5, latA: 0, latB: 0, magA: null, magB: null, winner: a, loser: b, rule: 'lesserLongitude' }] }, s)
    const got = sb(r)
    const P = (p: SevenPlanetId): number =>
      got[p].sthana + got[p].dig + got[p].natonnata + got[p].paksha + got[p].tribhaga + got[p].abda + got[p].masa + got[p].vara + got[p].hora
    const pyj = (p: SevenPlanetId): number => P(p) - extra(p)
    const dD = Math.abs(BIMBA_DIAMETER[a] - BIMBA_DIAMETER[b])
    expect(got[a].yuddha).toBeCloseTo(Math.abs(P(a) - P(b)) / dD, 12)
    expect(got[b].yuddha).toBeCloseTo(-Math.abs(P(a) - P(b)) / dD, 12)
    expect(Math.abs(got[a].yuddha - Math.abs(pyj(a) - pyj(b)) / dD)).toBeGreaterThan(1e-3)
  })
})

describe('E7b.json §B0.3 Mercury (ME)', () => {
  const lonsWith = (seven: Partial<Record<PlanetId, number>>, rest: Record<PlanetId, number>): Record<PlanetId, number> => ({ ...rest, ...seven })

  it('E7b-ME-01: Raman Ex. 18, Mercury with the Sun in Libra → malefic under majority and anyMalefic; Paksha 16.54', () => {
    const v = vec('E7b-ME-01')
    const s = RAMAN_SETTINGS()
    const inp = ramanStandardInput(s)
    const lons = Object.fromEntries(Object.entries(inp.planets).map(([k, x]) => [k, x.lon])) as Record<PlanetId, number>
    expect(lons.Me).toBeCloseTo(dms(String(v.input.MeSid)), 9)
    expect(lons.Su).toBeCloseTo(dms(String(v.input.SuSid)), 9)
    const meSign = splitLongitude(lons.Me).sign
    const co = (['Su', 'Mo', 'Ma', 'Ju', 'Ve', 'Sa', 'Ra', 'Ke'] as const).filter((p) => splitLongitude(lons[p]).sign === meSign)
    expect(co).toEqual(v.input.coTenants)
    for (const rule of v.settings['strength.common.mercuryRule'] as ('majority' | 'anyMalefic')[]) {
      const nat = planetNatures(lons, { ...s.strength.common, mercuryRule: rule })
      expect(nat.Me, rule).toBe(natureOf(String(v.expected.mercury)))
      expect(Math.abs(pakshaBala('Me', lons.Su, lons.Mo, nat.Me, 'ramanAshtami') - Number(v.expected.pakshaMe))).toBeLessThanOrEqual(absTol(v))
    }
  })

  it('E7b-ME-02: AIFAS, Mercury with the Sun and Ketu in Capricorn → malefic under every rule; Paksha 5.8', () => {
    const v = vec('E7b-ME-02')
    const b = bodyPositions(AIFAS_JD, AIFAS_GEO, DEFAULT_CALC_SETTINGS)
    const ke = Number(v.input.KeSid_swissEphemerisMeanNode)
    expect(Math.abs(b.Ke.lon - ke)).toBeLessThan(1e-3) // DEFAULT mean node
    const rest = Object.fromEntries(Object.entries(b).map(([k, x]) => [k, x.lon])) as Record<PlanetId, number>
    const lons = lonsWith({ Me: dms(String(v.input.MeSid)), Su: dms(String(v.input.SuSid)), Ke: ke, Ra: norm(ke + 180) }, rest)
    const meSign = splitLongitude(lons.Me).sign
    const co = (['Su', 'Mo', 'Ma', 'Ju', 'Ve', 'Sa', 'Ra', 'Ke'] as const).filter((p) => splitLongitude(lons[p]).sign === meSign)
    expect(co).toEqual(v.input.coTenants)
    for (const rule of v.settings['strength.common.mercuryRule'] as ('majority' | 'anyMalefic')[]) {
      for (const nodes of v.settings['strength.common.nodesCountForMercury'] as boolean[]) {
        const nat = planetNatures(lons, { ...DEFAULT_CALC_SETTINGS.strength.common, mercuryRule: rule, nodesCountForMercury: nodes })
        expect(nat.Me, `${rule} nodes=${String(nodes)}`).toBe(natureOf(String(v.expected.mercury)))
      }
    }
    // the full engine on the chart
    const r = computeStrength(AIFAS_JD, AIFAS_GEO, DEFAULT_CALC_SETTINGS)
    expect(r.context?.nature?.Me).toBe(-1)
    expect(Math.abs(sb(r).Me.paksha - Number(v.expected.pakshaMe))).toBeLessThanOrEqual(absTol(v))
  })

  it('E7b-ME-03: V. P. Jain via PyJHora, Mercury with Jupiter (0°08′) and Saturn (4°10′) → nearest/benefic: benefic, malefic: malefic', () => {
    const v = vec('E7b-ME-03')
    // the chart's other bodies from the ephemeris (1981-09-13 01:30 IST, 28°39′ N 77°13′ E); none of them is in Virgo
    const geo: GeoPosition = { lat: 28 + 39 / 60, lon: 77 + 13 / 60, elevation: 0 }
    const b = bodyPositions(gregorianToJd(1981, 9, 13, 1.5 - 5.5), geo, DEFAULT_CALC_SETTINGS)
    const rest = Object.fromEntries(Object.entries(b).map(([k, x]) => [k, x.lon])) as Record<PlanetId, number>
    const co = rec(v.input.coTenants)
    const lons = lonsWith({ Me: dms(String(v.input.MeSid)), Ju: dms(String(co.Ju)), Sa: dms(String(co.Sa)) }, rest)
    const meSign = splitLongitude(lons.Me).sign
    expect((['Su', 'Mo', 'Ma', 'Ju', 'Ve', 'Sa', 'Ra', 'Ke'] as const).filter((p) => splitLongitude(lons[p]).sign === meSign)).toEqual(['Ju', 'Sa'])
    const C = { ...DEFAULT_CALC_SETTINGS.strength.common, mercuryRule: 'majority' as const }
    const want = rec(v.expected)
    for (const tie of v.settings['strength.common.mercuryTieRule'] as ('nearest' | 'benefic' | 'malefic')[]) {
      expect(planetNatures(lons, { ...C, mercuryTieRule: tie }).Me, tie).toBe(natureOf(String(want[tie])))
    }
    expect(planetNatures(lons, { ...C, mercuryRule: 'anyMalefic' }).Me).toBe(natureOf(String(want.anyMalefic)))
    // nearest makes Mercury take the benefic value (54.38 in the transcription = Jupiter's value)
    const nat = planetNatures(lons, C)
    expect(pakshaBala('Me', lons.Su, lons.Mo, nat.Me, 'ramanAshtami')).toBe(pakshaBala('Ju', lons.Su, lons.Mo, 1, 'ramanAshtami'))
  })
})

it('every vector of E7b.json is asserted above', () => {
  expect(FIXTURE.package).toBe('E7b')
  expect([...tested].sort()).toEqual([...ALL_IDS].sort())
})
