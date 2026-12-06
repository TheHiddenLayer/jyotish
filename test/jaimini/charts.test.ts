// spec jaimini-misc §13 end-to-end charts C-A, C-B, C-C [SCRIPT] with CK-05..10, AR-02..05, special lagnas,
// time-based upagrahas, nakshatra and rasi aspects. The spec's sunrise is SE rise_trans default (upper limb,
// refraction, 1013.25 hPa, 10 °C), so these tests use that sunrise convention (§13: "compare using the same
// sunrise instants"); tolerances: planets/ascendant ±1″, sunrise-dependent values ±2″.
import { resolve } from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import type { CalcSettings, ChartWarning, DeepPartial, GeoPosition, PlanetId } from '@shared/types'
import { bodyPositions, initEphemeris, lagnaAndMc, sweJulday } from '@engine/ephemeris'
import { mergeCalcSettings } from '@engine/settings'
import {
  computeArudhas,
  computeKarakas,
  computeSpecialLagnas,
  computeUpagrahas,
  jaiminiSettingWarnings,
  nakshatraPadaNavamsa,
  rasiAspects,
  vedicDayAt,
} from '@engine/jaimini'
import { arcsec, lonOf, sg } from './helpers'

beforeAll(() => initEphemeris(resolve('resources/ephe')))

const SR_PATCH = { core: { sunrise: { definition: 'upperLimbRefracted', pressureHPa: 1013.25, temperatureC: 10 } } } as const
const S = (patch: DeepPartial<CalcSettings> = {}): CalcSettings =>
  mergeCalcSettings(patch, mergeCalcSettings(SR_PATCH as DeepPartial<CalcSettings>))

interface ChartCase {
  name: string
  jdUt: number
  geo: GeoPosition
  tzHours: number
  planets: Record<PlanetId, string>
  rahuTrue: string
  asc: string
  sunrise: string
  sunset: string
  nextSunrise: string
  vara: number
  night: boolean
}

const CA: ChartCase = {
  name: 'C-A',
  jdUt: 0,
  geo: { lat: 28.6139, lon: 77.209, elevation: 0 },
  tzHours: 5.5,
  planets: {
    Su: 'Cn 27°59′20″',
    Mo: 'Cn 03°59′01″',
    Ma: 'Ge 07°27′22″',
    Me: 'Cn 13°40′27″',
    Ju: 'Li 25°52′40″',
    Ve: 'Cn 22°33′40″',
    Sa: 'Cn 20°28′23″',
    Ra: 'Ta 05°04′11″',
    Ke: 'Sc 05°04′11″',
  },
  rahuTrue: 'Ta 05°44′45″',
  asc: 'Ta 07°43′56″',
  sunrise: '05:49:03',
  sunset: '19:02:21',
  nextSunrise: '05:49:36',
  vara: 4,
  night: true,
}
const CB: ChartCase = {
  name: 'C-B',
  jdUt: 0,
  geo: { lat: 19.076, lon: 72.8777, elevation: 0 },
  tzHours: 5.5,
  planets: {
    Su: 'Ge 00°07′25″',
    Mo: 'Aq 17°44′55″',
    Ma: 'Pi 17°06′15″',
    Me: 'Ta 11°27′54″',
    Ju: 'Ge 22°05′57″',
    Ve: 'Ar 24°42′26″',
    Sa: 'Cp 00°19′18″',
    Ra: 'Cp 15°59′10″',
    Ke: 'Cn 15°59′10″',
  },
  rahuTrue: 'Cp 14°23′24″',
  asc: 'Cn 29°52′08″',
  sunrise: '06:00:37',
  sunset: '19:17:04',
  nextSunrise: '06:00:45',
  vara: 5,
  night: false,
}
const CC: ChartCase = {
  name: 'C-C',
  jdUt: 2451545.0,
  geo: { lat: 51.5074, lon: -0.1278, elevation: 0 },
  tzHours: 0,
  planets: {
    Su: 'Sg 16°30′57″',
    Mo: 'Li 19°28′14″',
    Ma: 'Aq 04°06′36″',
    Me: 'Sg 08°02′10″',
    Ju: 'Ar 01°24′00″',
    Ve: 'Sc 07°42′45″',
    Sa: 'Ar 16°32′33″',
    Ra: 'Cn 11°11′15″',
    Ke: 'Cp 11°11′15″',
  },
  rahuTrue: 'Cn 10°06′03″',
  asc: 'Ar 00°09′41″',
  sunrise: '08:06:09',
  sunset: '16:01:36',
  nextSunrise: '08:06:04',
  vara: 6,
  night: false,
}

beforeAll(() => {
  CA.jdUt = sweJulday(1947, 8, 14, 18.5) // 1947-08-15 00:00 IST
  CB.jdUt = sweJulday(1990, 6, 15, 5) // 1990-06-15 10:30 IST
})

function lonsOf(c: ChartCase, s: CalcSettings): Record<PlanetId, number> {
  const b = bodyPositions(c.jdUt, c.geo, s)
  const out = {} as Record<PlanetId, number>
  for (const p of Object.keys(b) as PlanetId[]) out[p] = b[p].lon
  return out
}
const ascOf = (c: ChartCase, s: CalcSettings): number => lagnaAndMc(c.jdUt, c.geo, s).lagna

/** Local clock seconds-of-day of a UT JD. */
function clockSec(jdUt: number, tz: number): number {
  const x = jdUt + 0.5 + tz / 24
  return (x - Math.floor(x)) * 86400
}
const hms = (s: string): number => {
  const [h, m, sec] = s.split(':').map(Number)
  return (h ?? 0) * 3600 + (m ?? 0) * 60 + (sec ?? 0)
}
/** Printed clock times are whole seconds (truncated or rounded): allow 1.5 s. */
function expectClock(jdUt: number | null | undefined, c: ChartCase, printed: string): void {
  expect(jdUt).not.toBeNull()
  const d = Math.abs(clockSec(jdUt ?? NaN, c.tzHours) - hms(printed))
  expect(Math.min(d, 86400 - d)).toBeLessThan(1.5)
}
const near = (actual: number | null | undefined, exp: string, tolArcsec: number): void => {
  expect(actual).not.toBeNull()
  expect(actual).toBeDefined()
  expect(arcsec(actual ?? NaN, lonOf(exp))).toBeLessThanOrEqual(tolArcsec)
}

describe.each([CA, CB, CC])('chart inputs $name', (c) => {
  it('planets ±1″ (mean node), true Rahu, ascendant', () => {
    const l = lonsOf(c, S())
    for (const p of Object.keys(c.planets) as PlanetId[]) near(l[p], c.planets[p], 1)
    near(lonsOf(c, S({ core: { nodes: { type: 'true' } } })).Ra, c.rahuTrue, 1)
    near(ascOf(c, S()), c.asc, 1)
  })

  it('sunrise / sunset / next sunrise, Vedic weekday', () => {
    const d = vedicDayAt(c.jdUt, c.geo, S())
    expectClock(d.sunrise, c, c.sunrise)
    expectClock(d.sunset, c, c.sunset)
    expectClock(d.nextSunrise, c, c.nextSunrise)
    expect(d.vara).toBe(c.vara)
    expect(c.jdUt >= (d.sunset ?? NaN)).toBe(c.night)
  })
})

describe('T-CK chart vectors CK-05..10', () => {
  const k = (c: ChartCase, patch: DeepPartial<CalcSettings> = {}) => computeKarakas(lonsOf(c, S(patch)), S(patch)).byPlanet
  it('CK-05 C-A mean node', () => {
    expect(k(CA)).toEqual({ Su: 'AK', Ju: 'AmK', Ra: 'BK', Ve: 'MK', Sa: 'PiK', Me: 'PK', Ma: 'GK', Mo: 'DK' })
  })
  it('CK-06 C-B mean node', () => {
    expect(k(CB)).toEqual({ Ve: 'AK', Ju: 'AmK', Mo: 'BK', Ma: 'MK', Ra: 'PiK', Me: 'PK', Sa: 'GK', Su: 'DK' })
  })
  it('CK-07 C-C mean node', () => {
    expect(k(CC)).toEqual({ Mo: 'AK', Ra: 'AmK', Sa: 'BK', Su: 'MK', Me: 'PiK', Ve: 'PK', Ma: 'GK', Ju: 'DK' })
  })
  it('CK-08 C-C true node flips the AK', () => {
    expect(k(CC, { core: { nodes: { type: 'true' } } })).toEqual({ Ra: 'AK', Mo: 'AmK', Sa: 'BK', Su: 'MK', Me: 'PiK', Ve: 'PK', Ma: 'GK', Ju: 'DK' })
  })
  it('CK-09 C-C sevenNoPitri', () => {
    expect(k(CC, { jaimini: { karaka: { scheme: 'sevenNoPitri' } } })).toEqual({ Mo: 'AK', Sa: 'AmK', Su: 'BK', Me: 'MK', Ve: 'PK', Ma: 'GK', Ju: 'DK' })
  })
  it('CK-10 C-A sevenNoPitri', () => {
    expect(k(CA, { jaimini: { karaka: { scheme: 'sevenNoPitri' } } })).toEqual({ Su: 'AK', Ju: 'AmK', Ve: 'BK', Sa: 'MK', Me: 'PK', Ma: 'GK', Mo: 'DK' })
  })
})

describe('T-AR chart vectors AR-02..05 and Upapada', () => {
  const pads = (c: ChartCase, patch: DeepPartial<CalcSettings>) => {
    const s = S(patch)
    return computeArudhas(ascOf(c, s), lonsOf(c, s), s)
  }
  const single = { jaimini: { arudha: { coLord: 'parashariSingle' } } } as const
  it('AR-02 C-A parashariSingle', () => {
    expect(pads(CA, single).padas.map((p) => p.sign)).toEqual(['Vi', 'Le', 'Ar', 'Ge', 'Ta', 'Cp', 'Cp', 'Le', 'Li', 'Sg', 'Ta', 'Le'].map(sg))
  })
  it('AR-03 C-A exceptions=none', () => {
    const exp = ['Vi', 'Le', 'Cn', 'Ge', 'Ta', 'Ar', 'Cp', 'Le', 'Cp', 'Sg', 'Ta', 'Le'].map(sg)
    expect(pads(CA, { jaimini: { arudha: { coLord: 'parashariSingle', exceptions: 'none' } } }).padas.map((p) => p.sign)).toEqual(exp)
    // Derived: in C-A the default pvrStrength resolves Sc → Ma (rule 0: Ke in Sc) and Aq → Sa (rule 1: 4 vs 0),
    // so the default co-lord setting gives the same padas.
    const d = pads(CA, { jaimini: { arudha: { exceptions: 'none' } } })
    expect(d.padas.map((p) => p.sign)).toEqual(exp)
    expect(d.coLords.scorpio).toMatchObject({ lord: 'Ma', rule: 0 })
    expect(d.coLords.aquarius).toMatchObject({ lord: 'Sa', rule: 1 })
  })
  it('AR-04 C-B parashariSingle', () => {
    expect(pads(CB, single).padas.map((p) => p.sign)).toEqual(['Vi', 'Ar', 'Cp', 'Cn', 'Cn', 'Vi', 'Li', 'Sg', 'Ge', 'Aq', 'Pi', 'Ar'].map(sg))
  })
  it('AR-05 C-C parashariSingle', () => {
    expect(pads(CC, single).padas.map((p) => p.sign)).toEqual(['Sg', 'Aq', 'Pi', 'Li', 'Ar', 'Sg', 'Sg', 'Aq', 'Le', 'Ar', 'Ge', 'Ta'].map(sg))
  })
  it('Upapada: C-C (odd lagna) Ta under both settings; C-A (even) Le under both', () => {
    expect(pads(CC, single).ul).toBe(sg('Ta'))
    expect(pads(CC, { jaimini: { arudha: { coLord: 'parashariSingle', upapadaHouse: 'byLagnaParity' } } }).ul).toBe(sg('Ta'))
    expect(pads(CA, single).ul).toBe(sg('Le'))
    const p = pads(CA, { jaimini: { arudha: { coLord: 'parashariSingle', upapadaHouse: 'byLagnaParity' } } })
    expect(p.ul).toBe(sg('Le'))
    expect(p.ulHouse).toBe(2)
  })
})

describe('special lagnas end-to-end (§8)', () => {
  const sl = (c: ChartCase, patch: DeepPartial<CalcSettings> = {}) => {
    const s = S(patch)
    return computeSpecialLagnas(c.jdUt, c.geo, s, lonsOf(c, s), ascOf(c, s), [])
  }
  const cases: [ChartCase, number, string, string, string, string, string, string, string][] = [
    // chart, Δmin, BL, HL, GL, SL, PP(birth), PP(sunrise), default Varnada
    [CA, 1090.9356, 'Ar 29°59′42″', 'Aq 02°43′44″', 'Ta 10°55′50″', 'Ta 25°17′19″', 'Vi 22°40′01″', 'Vi 21°56′21″', 'Ar'],
    [CB, 269.3833, 'Le 07°17′27″', 'Li 14°38′12″', 'Ta 06°40′27″', 'Ta 29°04′50″', 'Ge 27°02′25″', 'Li 26°51′42″', 'Aq'],
    [CC, 233.8376, 'Aq 14°48′34″', 'Ar 13°16′08″', 'Li 08°38′50″', 'Pi 15°51′56″', 'Cn 15°42′14″', 'Cn 15°32′18″', 'Ta'],
  ]
  it.each(cases)('%# BL/HL/GL/SL/PP/VL', (c, dmin, bl, hl, gl, sree, ppB, ppS, vl) => {
    const r = sl(c)
    expect(r.elapsedMinutes ?? NaN).toBeCloseTo(dmin, 3)
    near(r.bhava, bl, 2)
    near(r.hora, hl, 2)
    near(r.ghati, gl, 2)
    near(r.sree, sree, 1)
    near(r.pranapada, ppB, 2)
    near(sl(c, { jaimini: { pranapada: { sunAt: 'sunrise' } } }).pranapada, ppS, 2)
    expect(r.varnadaSign).toBe(sg(vl))
  })
  it('S0 (Sun at sunrise): C-A 117.261157°, C-B Ta 29°56′42″, C-C Sg 16°21′01″', () => {
    // S0 = BL − 6G, recovered from the result to check the Sun-at-sunrise input.
    for (const [c, s0] of [
      [CA, 'Cn 27°15′40.17″'],
      [CB, 'Ta 29°56′42″'],
      [CC, 'Sg 16°21′01″'],
    ] as const) {
      const r = sl(c)
      near((r.bhava ?? NaN) - 6 * (r.ghatis ?? NaN), s0, 1)
    }
  })
  it('Varnada variants: C-A countParity → Ge; C-B countParity → Sg; C-C resultParity → Aq', () => {
    expect(sl(CA, { jaimini: { varnada: { addSubBy: 'countParity' } } }).varnadaSign).toBe(sg('Ge'))
    expect(sl(CA, { jaimini: { varnada: { addSubBy: 'countParity', finalCountBy: 'resultParity' } } }).varnadaSign).toBe(sg('Ge'))
    expect(sl(CA, { jaimini: { varnada: { finalCountBy: 'resultParity' } } }).varnadaSign).toBe(sg('Ar'))
    expect(sl(CB, { jaimini: { varnada: { finalCountBy: 'resultParity' } } }).varnadaSign).toBe(sg('Aq'))
    expect(sl(CB, { jaimini: { varnada: { addSubBy: 'countParity' } } }).varnadaSign).toBe(sg('Sg'))
    expect(sl(CB, { jaimini: { varnada: { addSubBy: 'countParity', finalCountBy: 'resultParity' } } }).varnadaSign).toBe(sg('Sg'))
    expect(sl(CC, { jaimini: { varnada: { finalCountBy: 'resultParity' } } }).varnadaSign).toBe(sg('Aq'))
    expect(sl(CC, { jaimini: { varnada: { addSubBy: 'countParity', finalCountBy: 'resultParity' } } }).varnadaSign).toBe(sg('Aq'))
    expect(sl(CC, { jaimini: { varnada: { addSubBy: 'countParity' } } }).varnadaSign).toBe(sg('Ta'))
  })
})

describe('time-based upagrahas end-to-end (§9.3)', () => {
  const up = (c: ChartCase, patch: DeepPartial<CalcSettings> = {}) => {
    const s = S(patch)
    return computeUpagrahas(c.jdUt, c.geo, s, lonsOf(c, s).Su, [])
  }
  const AFTER = { jaimini: { upagraha: { portionLordless: 'afterSaturn' } } } as const
  const G_MID = { jaimini: { upagraha: { gulikaPoint: 'middle', mandiPoint: 'middle' } } } as const
  const G_END = { jaimini: { upagraha: { gulikaPoint: 'end', mandiPoint: 'end' } } } as const

  it('C-A (Thursday night): Saturn part 6th 01:46:53-03:07:48; Gulika = Mandi = Ge 04°35′45″', () => {
    const r = up(CA)
    expect(r.gulika).toMatchObject({ portion: 6, night: true })
    expectClock(r.gulika?.instantJdUt, CA, '01:46:53')
    expectClock(up(CA, G_END).gulika?.instantJdUt, CA, '03:07:48')
    near(r.gulika?.lon, 'Ge 04°35′45″', 2)
    near(r.mandi?.lon, 'Ge 04°35′45″', 2)
    const mid = up(CA, G_MID)
    expectClock(mid.gulika?.instantJdUt, CA, '02:27:20')
    near(mid.gulika?.lon, 'Ge 13°48′26″', 2)
    near(mid.mandi?.lon, 'Ge 13°48′26″', 2)
    near(up(CA, G_END).gulika?.lon, 'Ge 22°43′07″', 2)
  })
  it('C-A Kaala: bphsEighth 7th part 03:48:15 Cn 01°26′49″; afterSaturn 8th part 05:09:09 Cn 18°42′36″', () => {
    const a = up(CA)
    expect(a.kaala?.portion).toBe(7)
    expectClock(a.kaala?.instantJdUt, CA, '03:48:15')
    near(a.kaala?.lon, 'Cn 01°26′49″', 2)
    const b = up(CA, AFTER)
    expect(b.kaala?.portion).toBe(8)
    expectClock(b.kaala?.instantJdUt, CA, '05:09:09')
    near(b.kaala?.lon, 'Cn 18°42′36″', 2)
  })
  it('C-A Mrityu / Ardhaprahara / Yamaghantaka (same in both schemes)', () => {
    for (const r of [up(CA), up(CA, AFTER)]) {
      expectClock(r.mrityu?.instantJdUt, CA, '21:03:43')
      near(r.mrityu?.lon, 'Pi 10°56′56″', 2)
      expectClock(r.ardhaprahara?.instantJdUt, CA, '22:24:37')
      near(r.ardhaprahara?.lon, 'Ar 08°58′02″', 2)
      expectClock(r.yamaghantaka?.instantJdUt, CA, '23:45:32')
      near(r.yamaghantaka?.lon, 'Ta 03°42′10″', 2)
    }
  })
  it('C-B (Friday day): Saturn part 2nd 07:40:10-09:19:43; Gulika/Mandi start Ge 21°44′22″, middle Cn 02°49′24″, end Cn 13°56′12″', () => {
    const r = up(CB)
    expect(r.gulika).toMatchObject({ portion: 2, night: false })
    expectClock(r.gulika?.instantJdUt, CB, '07:40:10')
    expectClock(up(CB, G_END).gulika?.instantJdUt, CB, '09:19:43')
    near(r.gulika?.lon, 'Ge 21°44′22″', 2)
    near(r.mandi?.lon, 'Ge 21°44′22″', 2)
    near(up(CB, G_MID).gulika?.lon, 'Cn 02°49′24″', 2)
    near(up(CB, G_END).gulika?.lon, 'Cn 13°56′12″', 2)
  })
  it('C-B Kaala and Yamaghantaka in both schemes', () => {
    const a = up(CB)
    expectClock(a.kaala?.instantJdUt, CB, '10:09:30')
    near(a.kaala?.lon, 'Cn 25°11′05″', 2)
    expectClock(a.yamaghantaka?.instantJdUt, CB, '16:47:44')
    near(a.yamaghantaka?.lon, 'Li 27°57′51″', 2)
    const b = up(CB, AFTER)
    expectClock(b.kaala?.instantJdUt, CB, '11:49:03')
    near(b.kaala?.lon, 'Le 18°15′03″', 2)
    expectClock(b.yamaghantaka?.instantJdUt, CB, '18:27:17')
    near(b.yamaghantaka?.lon, 'Sc 20°09′54″', 2)
  })
  it('C-C (Saturday day): Saturn part 1st 08:06:09-09:05:35; Gulika/Mandi = lagna at sunrise Sg 14°33′02″', () => {
    const r = up(CC)
    expect(r.gulika).toMatchObject({ portion: 1, night: false })
    expectClock(r.gulika?.instantJdUt, CC, '08:06:09')
    expectClock(up(CC, G_END).gulika?.instantJdUt, CC, '09:05:35')
    near(r.gulika?.lon, 'Sg 14°33′02″', 2)
    near(r.mandi?.lon, 'Sg 14°33′02″', 2)
    near(up(CC, G_MID).gulika?.lon, 'Sg 22°39′53″', 2)
    near(up(CC, G_END).gulika?.lon, 'Cp 01°55′51″', 2)
  })
  it('C-C Kaala: bphsEighth 09:35:18 Cp 12°44′41″; afterSaturn 10:34:44 Aq 10°34′30″', () => {
    const a = up(CC)
    expectClock(a.kaala?.instantJdUt, CC, '09:35:18')
    near(a.kaala?.lon, 'Cp 12°44′41″', 2)
    const b = up(CC, AFTER)
    expectClock(b.kaala?.instantJdUt, CC, '10:34:44')
    near(b.kaala?.lon, 'Aq 10°34′30″', 2)
  })
  it('Sun-based upagrahas in the chart result (UP-03)', () => {
    const r = up(CA)
    near(r.dhuma, 'Sg 11°19′20″', 1)
    near(r.upaketu, 'Ge 27°59′20″', 1)
  })
})

describe('nakshatra and rasi aspects of the charts', () => {
  it.each([
    [CA, 8, 1, 'Le'],
    [CB, 24, 4, 'Pi'],
    [CC, 15, 4, 'Pi'],
  ] as const)('%# Moon nakshatra / pada / navamsa', (c, nak, pada, nav) => {
    const r = nakshatraPadaNavamsa(lonsOf(c, S()).Mo)
    expect(r.nakshatra + 1).toBe(nak)
    expect(r.pada).toBe(pada)
    expect(r.navamsaSign).toBe(sg(nav))
  })
  it('C-A rasi aspects of lagna sign Ta: Cn, Li, Cp', () => {
    expect(rasiAspects(sg('Ta'))).toEqual(['Cn', 'Li', 'Cp'].map(sg))
  })
})

describe('polar day and default sunrise convention', () => {
  it('no sunrise (78°N, June): time-based quantities null with SUNRISE_POLAR warnings, others defined', () => {
    const s = mergeCalcSettings({})
    const geo = { lat: 78.2232, lon: 15.6267, elevation: 0 }
    const jd = 2451717.0 // 2000-06-21 12:00 UT
    const lons = { Su: 66, Mo: 200, Ma: 10, Me: 50, Ju: 30, Ve: 70, Sa: 25, Ra: 100, Ke: 280 } as Record<PlanetId, number>
    const w: ChartWarning[] = []
    const day = vedicDayAt(jd, geo, s)
    expect(day.sunrise).toBeNull()
    const u = computeUpagrahas(jd, geo, s, lons.Su, w, day)
    expect(u.gulika).toBeNull()
    expect(u.yamaghantaka).toBeNull()
    expect(u.dhuma).toBeCloseTo(66 + 133 + 1 / 3, 9)
    const sl = computeSpecialLagnas(jd, geo, s, lons, 100, w, day)
    expect(sl.hora).toBeNull()
    expect(sl.sree).not.toBeNull()
    expect(w.map((x) => x.code)).toEqual(['SUNRISE_POLAR', 'SUNRISE_POLAR'])
  })

  it('default settings (hinduGeometric sunrise) compute without error and give the same Saturn portion', () => {
    const s = mergeCalcSettings({})
    const r = computeUpagrahas(CA.jdUt, CA.geo, s, 117.9, [])
    expect(r.gulika?.portion).toBe(6)
    expect(jaiminiSettingWarnings(s)).toEqual([])
    expect(jaiminiSettingWarnings(mergeCalcSettings({ jaimini: { varnada: { finalCountBy: 'resultParity' } } })).map((x) => x.code)).toEqual(['UNVERIFIED_RULE'])
  })
})
