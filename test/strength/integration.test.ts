/**
 * Ephemeris-driven strength tests: the §B12 vectors recomputed end-to-end through Swiss Ephemeris
 * (strength §D: pyswisseph SE 2.10, SEFLG_SWIEPH, Lahiri, true node, swe_rise_trans default = upper limb refracted).
 */
import { beforeAll, describe, expect, it } from 'vitest'
import type { CalcSettings, ChartWarning, PlanetId, SevenPlanetId, ShadbalaPlanet } from '@shared/types'
import { computeAshtakavarga } from '@engine/ashtakavarga'
import { computeStrength, computeStrengthFromInput, strengthInputFromEphemeris } from '@engine/shadbala'
import { bodyPositions, initEphemeris, sweDeltaTSeconds, trueAyanamsaUt } from '@engine/ephemeris'
import { DEFAULT_CALC_SETTINGS, mergeCalcSettings } from '@engine/settings'
import { gregorianToJd, norm, splitLongitude } from '@engine/math'
import { c, EPHE, lineIndex, num, rowOf, SEVEN, SPEC_LINES, tableAfter } from './md'
import { chartVector, COMPONENT_FIELDS } from './vectors'

beforeAll(() => initEphemeris(EPHE))

/**
 * The settings the §B12 vectors were produced with (strength §D): true node and pyswisseph `rise_trans` defaults, i.e.
 * upper limb with refraction at atpress = 0 (SE: auto, 1013.25 hPa at sea level) and attemp = 0 °C. The engine's own
 * defaults (1013.25 hPa, 15 °C) move sunrise by ~15 s, which changes no discrete value in V1–V5.
 */
const SPEC_SETTINGS: CalcSettings = mergeCalcSettings({
  core: { nodes: { type: 'true' }, sunrise: { definition: 'upperLimbRefracted', pressureHPa: 0, temperatureC: 0 } },
})

/** Printed JD_UT is rounded to 1e-6; the instants are whole minutes. */
function exactJd(jd: number): number {
  return Math.round((jd + 0.5) * 1440) / 1440 - 0.5
}

describe('strength §B12.2 V1–V5 end-to-end through Swiss Ephemeris', () => {
  for (const id of ['V1', 'V2', 'V3', 'V4', 'V5'] as const) {
    it(`${id}: inputs and every component`, () => {
      const v = chartVector(id)
      const jd = exactJd(v.jdUt)
      const geo = { lat: v.lat, lon: v.lon, elevation: 0 }
      const inp = strengthInputFromEphemeris(jd, geo, SPEC_SETTINGS)
      // inputs (printed to 6 decimals; H to 4; sunrise searched by SE to ~0.1 s)
      expect(Math.abs(inp.asc - v.asc)).toBeLessThan(2e-6)
      expect(Math.abs(inp.mc - v.mc)).toBeLessThan(2e-6)
      expect(Math.abs(inp.sunHourAngle - v.hourAngle)).toBeLessThan(1e-4)
      expect(Math.abs((inp.day.sunrise ?? NaN) - v.sunrise)).toBeLessThan(2e-5)
      expect(Math.abs((inp.day.sunset ?? NaN) - v.sunset)).toBeLessThan(2e-5)
      expect(Math.abs((inp.day.nextSunrise ?? NaN) - v.nextSunrise)).toBeLessThan(2e-5)
      for (const p of SEVEN) {
        expect(Math.abs(inp.planets[p].lon - v.planets[p].sid), `${p} sid`).toBeLessThan(2e-6)
        expect(Math.abs(inp.planets[p].tropicalLon - v.planets[p].trop), `${p} trop`).toBeLessThan(2e-6)
        expect(Math.abs(inp.planets[p].lat - v.planets[p].lat), `${p} lat`).toBeLessThan(2e-6)
      }
      expect(Math.abs(inp.planets.Ra.lon - v.rahu)).toBeLessThan(2e-6)

      const warnings: ChartWarning[] = []
      const res = computeStrength(jd, geo, SPEC_SETTINGS, warnings)
      const sb = res.shadbala
      if (sb === null) throw new Error('null')
      for (const [rowName, field] of COMPONENT_FIELDS) {
        const r = rowOf(v.components, rowName)
        SEVEN.forEach((p, i) => {
          const got = sb[p][field as keyof ShadbalaPlanet] as number
          expect(Math.abs(got - num(c(r, i + 1))), `${id} ${rowName} ${p}`).toBeLessThanOrEqual(0.01)
        })
      }
      if (v.bhava !== null) {
        expect(res.context?.birthTimeClass).toBe(v.bhava.cls)
        for (const r of v.bhava.table.rows) {
          const row = res.bhavaBala?.[num(c(r, 0)) - 1]
          expect(Math.abs((row?.total ?? NaN) - num(c(r, 9))), `${id} bhava ${c(r, 0)}`).toBeLessThanOrEqual(0.01)
        }
      }
      expect(warnings.filter((w) => w.severity === 'error')).toEqual([])
    })
  }

  it('§A8.7 AV-V1/AV-V2 signs equal the D1 signs of the V1/V2 instants', () => {
    for (const [id, av] of [
      ['V1', 'AV-V1'],
      ['V2', 'AV-V2'],
    ] as const) {
      const v = chartVector(id)
      const jd = exactJd(v.jdUt)
      const b = bodyPositions(jd, { lat: v.lat, lon: v.lon, elevation: 0 }, SPEC_SETTINGS)
      const head = SPEC_LINES[lineIndex(`#### ${av}`)] ?? ''
      const signs: Record<string, number> = {}
      for (const part of (head.split('(Aries=1): ')[1] ?? '').split(',')) {
        const [k, n] = part.trim().split(/\s+/)
        signs[k === 'La' ? 'As' : (k ?? '')] = Number(n) - 1
      }
      for (const p of ['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa', 'Ra', 'Ke'] as PlanetId[]) expect(b[p].sign, `${av} ${p}`).toBe(signs[p])
      expect(splitLongitude(v.asc).sign).toBe(signs.As)
      const res = computeAshtakavarga({ ...Object.fromEntries((Object.keys(b) as PlanetId[]).map((p) => [p, b[p].sign])), As: splitLongitude(v.asc).sign } as never, DEFAULT_CALC_SETTINGS)
      expect(res.invariantsOk).toBe(true)
    }
  })

  it('DEFAULT engine settings (mean node, hinduGeometric sunrise) give the same discrete Kala context for V1–V5', () => {
    for (const id of ['V1', 'V2', 'V3', 'V4', 'V5'] as const) {
      const v = chartVector(id)
      const jd = exactJd(v.jdUt)
      const res = computeStrength(jd, { lat: v.lat, lon: v.lon, elevation: 0 }, DEFAULT_CALC_SETTINGS)
      expect(res.context?.tribhaga, id).toEqual(v.derived.tribhaga)
      expect(res.context?.varaLord, id).toBe(v.derived.vara)
      expect(res.context?.horaLord, id).toBe(v.derived.hora)
      expect(res.context?.abdaLord, id).toBe(v.derived.abda)
      expect(res.context?.masaLord, id).toBe(v.derived.masa)
    }
  })
})

describe('strength §B12.1 Natonnata at Ujjain, 2000-03-20 (apparent)', () => {
  it('every row: H, Sun group, Moon group', () => {
    const t = tableAfter('Natonnata at Ujjain (23.1765 N, 75.7885 E)')
    expect(t.rows.length).toBe(4)
    const geo = { lat: 23.1765, lon: 75.7885, elevation: 0 }
    for (const r of t.rows) {
      const [hh, mm] = c(r, 0).split(':').map(Number)
      const jd = gregorianToJd(2000, 3, 20, (hh ?? 0) + (mm ?? 0) / 60)
      const inp = strengthInputFromEphemeris(jd, geo, SPEC_SETTINGS)
      expect(Math.abs(inp.sunHourAngle - num(c(r, 1))), c(r, 0)).toBeLessThan(0.001)
      const res = computeStrengthFromInput(inp, SPEC_SETTINGS)
      expect(Math.abs((res.shadbala?.Su.natonnata ?? NaN) - num(c(r, 2)))).toBeLessThan(0.001)
      expect(Math.abs((res.shadbala?.Mo.natonnata ?? NaN) - num(c(r, 3)))).toBeLessThan(0.001)
      expect(res.shadbala?.Me.natonnata).toBe(60)
    }
  })
})

describe('strength §B12.1 Cheshta kendra at astronomical events', () => {
  it('every row: CK (deg), bala, daily speed', () => {
    const t = tableAfter('Cheshta kendra at astronomical events (B4)')
    expect(t.rows.length).toBe(9)
    for (const r of t.rows) {
      const m = c(r, 0).match(/^(\w\w) .* (\d{4})-(\d\d)-(\d\d) (\d\d):(\d\d)$/)
      if (m === null) throw new Error(c(r, 0))
      const p = m[1] as 'Ma' | 'Me' | 'Ju' | 'Ve' | 'Sa'
      const jd = gregorianToJd(Number(m[2]), Number(m[3]), Number(m[4]), Number(m[5]) + Number(m[6]) / 60)
      const geo = { lat: 0, lon: 0, elevation: 0 }
      const b = bodyPositions(jd, geo, DEFAULT_CALC_SETTINGS)
      const jdTt = jd + sweDeltaTSeconds(jd) / 86400
      // via the full input path so the adapter's tropical longitude is what is tested
      const inp = strengthInputFromEphemeris(jd, { lat: 23, lon: 75, elevation: 0 }, SPEC_SETTINGS, { jdTt })
      const res = computeStrengthFromInput(inp, SPEC_SETTINGS)
      const ck = res.shadbala?.[p].cheshtaKendra ?? NaN
      expect(Math.abs(ck - num(c(r, 1))), c(r, 0)).toBeLessThan(0.001)
      expect(Math.abs((res.shadbala?.[p].cheshta ?? NaN) - num(c(r, 2)))).toBeLessThan(0.001)
      expect(Math.abs(b[p].speedLon - num(c(r, 3)))).toBeLessThan(0.002)
    }
  })
})

describe('strength §B12.4 B.V. Raman worked example (secondary transcription; spec "ours" rows)', () => {
  it('all "ours" rows (Raman settings and DEFAULT rows) within 0.01; Asc/MC/H as stated', () => {
    const settings = mergeCalcSettings({
      core: { ayanamsa: { mode: 'RAMAN' }, nodes: { type: 'true' }, sunrise: { definition: 'upperLimbRefracted', pressureHPa: 0, temperatureC: 0 } },
      strength: {
        shadbala: { saptavargaja: { points: 'raman' }, drekkanaOrder: 'raman', sunMoonCheshta: 'raman', drik: { jupiterMercuryFull: false } },
      },
    })
    const geo = { lat: 13, lon: 77 + 35 / 60, elevation: 0 }
    const jd = gregorianToJd(1918, 10, 16, 14 + 22 / 60 + 16 / 3600 - 5.5)
    const inp = strengthInputFromEphemeris(jd, geo, settings)
    expect(inp.asc).toBeCloseTo(297.396, 3)
    expect(inp.mc).toBeCloseTo(215.727, 3)
    expect(inp.sunHourAngle).toBeCloseTo(34.202, 3)
    // book longitudes (transcribed in the spec)
    const line = SPEC_LINES[lineIndex('- Planet longitudes: Su 180°53′55″')] ?? ''
    const ayan = trueAyanamsaUt(jd, settings)
    for (const p of SEVEN) {
      const m = line.match(new RegExp(`${p} (\\d+)°(\\d+)′(\\d+)″`))
      if (m === null) throw new Error(p)
      const lon = Number(m[1]) + Number(m[2]) / 60 + Number(m[3]) / 3600
      inp.planets[p] = { ...inp.planets[p], lon, tropicalLon: norm(lon + ayan) }
    }
    const res = computeStrengthFromInput(inp, settings)
    const sb = res.shadbala
    if (sb === null) throw new Error('null')
    const t = tableAfter('| component | source | Su | Mo |')
    const ours = t.rows.filter((r) => c(r, 1) === 'ours (Raman settings)')
    expect(ours.length).toBe(18)
    for (const r of ours) {
      const field = c(r, 0) as keyof ShadbalaPlanet
      SEVEN.forEach((p: SevenPlanetId, i) => {
        // under sunMoonCheshta = raman the Sun's ayana row is the doubled value used in Kala (37.92 = 2 × 18.96)
        const got = sb[p][field] as number
        expect(Math.abs(got - num(c(r, i + 2))), `${field} ${p}: ${got}`).toBeLessThanOrEqual(0.01)
      })
    }
    const dflt = mergeCalcSettings({ ...settings, strength: { ...settings.strength, shadbala: { ...settings.strength.shadbala, saptavargaja: { ...settings.strength.shadbala.saptavargaja, points: 'bphs' }, drekkanaOrder: 'bphs' } } })
    const res2 = computeStrengthFromInput(inp, dflt).shadbala
    if (res2 === null) throw new Error('null')
    const sv = t.rows.find((r) => c(r, 0) === 'saptavargaja' && c(r, 1) === 'ours (DEFAULT bphs points)')
    const dk = t.rows.find((r) => c(r, 0) === 'drekkana' && c(r, 1) === 'ours (DEFAULT bphs order)')
    if (sv === undefined || dk === undefined) throw new Error('rows')
    SEVEN.forEach((p, i) => {
      expect(res2[p].saptavargaja).toBe(num(c(sv, i + 2)))
      expect(res2[p].drekkana).toBe(num(c(dk, i + 2)))
    })
    // Exact agreements with the transcription itself (strength §B12.4 "Reading the comparison")
    const tr = t.rows.filter((r) => c(r, 1) === 'transcription')
    for (const name of ['saptavargaja', 'ojayugma', 'kendradi', 'drekkana', 'tribhaga', 'abda', 'masa', 'vara', 'hora']) {
      const r = tr.find((x) => c(x, 0) === name)
      if (r === undefined) throw new Error(name)
      SEVEN.forEach((p, i) => expect(sb[p][name as keyof ShadbalaPlanet], `${name} ${p}`).toBe(num(c(r, i + 2))))
    }
    expect(res.context?.abdaLord).toBe('Sa')
    expect(res.context?.masaLord).toBe('Me')
    expect(res.context?.varaLord).toBe('Me')
    expect(res.context?.horaLord).toBe('Mo')
  })
})
