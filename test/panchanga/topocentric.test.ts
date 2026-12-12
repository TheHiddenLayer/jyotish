/**
 * Topocentric dual of the birth pañcāṅga and the daśā pakṣa (spec panchanga §8.2, §8.3; D6; North Star §2.2,
 * CAN-058; plan E6a, PF E6 item 2).
 *
 * External vectors TOPO-01..04 of test/fixtures/external/E6a.json: JPL Horizons DE441 geocentric and topocentric
 * apparent ecliptic-of-date longitudes at New Delhi (altitude 0) minus the LAHIRI true ayanamsa, and the Drik day
 * pages for the geocentric limbs. Indices are compared exactly; the engine's longitudes are compared with Horizons
 * within 1″ (Horizons time is UTC, the engine's UT1: |UT1 − UTC| < 0.9 s ≈ 0.5″ of Moon; the fixture says SE and
 * Horizons agree to ≤ 0.1″, and every margin to a boundary is ≥ 0.27°).
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import type { CalcSettings, ChartInput, ChartWarning, Place, TopocentricPanchanga } from '@shared/types'
import { initEphemeris, siderealPosition } from '@engine/ephemeris'
import { computeChart } from '@engine/index'
import { mergeCalcSettings } from '@engine/settings'
import { birthPanchanga, pakshaForDashas, panchangaIndices, TOPOCENTRIC_LIMBS, topocentricDual } from '@engine/panchanga'
import { CHENNAI, EPHE, geoOf, IST, jdAt } from './helpers'

beforeAll(() => initEphemeris(EPHE))

interface TopoVector {
  id: string
  input: { instantUt: string; jdUt: number; place: Place & { note?: string }; settings: Record<string, unknown> }
  expected: {
    'geocentric (birth fields)': Record<string, number | string>
    topocentric: Record<string, number | string>
    warning: { code: string; severity: string; data: { limbs: string } }
    pakshaForDashas: string
  }
}
const FIXTURE = JSON.parse(readFileSync(resolve('test/fixtures/external/E6a.json'), 'utf8')) as { vectors: TopoVector[] }
const TOPO = FIXTURE.vectors.filter((v) => v.id.startsWith('TOPO-'))

const ARCSEC = 1 / 3600
const placeOf = (v: TopoVector): Place => ({ name: v.input.place.name, lat: v.input.place.lat, lon: v.input.place.lon, elevation: v.input.place.elevation, tz: v.input.place.tz })
/** The fixture's settings ({"core.positions.topocentric": true, …}) over the defaults. */
const settingsOf = (v: TopoVector, topocentric = true): CalcSettings => {
  const f = v.input.settings
  return mergeCalcSettings({
    core: { positions: { topocentric }, ayanamsa: { mode: f['core.ayanamsa.mode'] as 'LAHIRI' } },
    panchanga: { calendarAyanamsa: f['panchanga.calendarAyanamsa'] as 'LAHIRI' },
  })
}
const jdOf = (iso: string): number => Date.parse(iso) / 86_400_000 + 2440587.5
/** IST wall time of a UT instant, for ChartInput. */
const istInput = (v: TopoVector): ChartInput => {
  const d = new Date(Date.parse(v.input.instantUt) + 330 * 60_000)
  return {
    name: v.id,
    dateTime: { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate(), hour: d.getUTCHours(), minute: d.getUTCMinutes(), second: d.getUTCSeconds() },
    place: placeOf(v),
    timeMode: 'zone',
  }
}
const civilOf = (v: TopoVector): { year: number; month: number; day: number } => istInput(v).dateTime
const limbsOf = (e: Record<string, number | string>): TopocentricPanchanga => ({
  nakshatra: e['nakshatra'] as number,
  pada: e['pada'] as number,
  moonSign: e['moonSign'] as number,
  tithi: e['tithi'] as number,
  karana: e['karana'] as number,
  yoga: e['yoga'] as number,
  paksha: e['paksha'] as 'shukla' | 'krishna',
})

describe('E6A-X TOPO-01..04: the topocentric dual against JPL Horizons (panchanga §8.2)', () => {
  for (const v of TOPO) {
    it(`${v.id} ${v.input.instantUt}: geocentric limbs, topocentric dual, warning, daśā pakṣa`, () => {
      const jd = jdOf(v.input.instantUt)
      expect(Math.abs(jd - v.input.jdUt) * 86400).toBeLessThan(1e-3)
      const w: ChartWarning[] = []
      const b = birthPanchanga(jd, geoOf(placeOf(v)), settingsOf(v), civilOf(v), w)
      const geo = limbsOf(v.expected['geocentric (birth fields)'])
      expect({
        nakshatra: b.nakshatra.index,
        pada: b.nakshatra.pada,
        moonSign: b.moonSign,
        tithi: b.tithi.index,
        karana: b.karana.index,
        yoga: b.yoga.index,
        paksha: b.paksha,
      }).toEqual(geo)
      expect(b.topocentric).toEqual(limbsOf(v.expected.topocentric))
      expect(w).toHaveLength(1)
      expect(w[0]).toMatchObject({ ...v.expected.warning, source: 'panchanga §8.2; astro-core §2.1' })
      expect(pakshaForDashas(b)).toBe(v.expected.pakshaForDashas.split(' ')[0])
    })

    it(`${v.id}: the engine's geocentric and topocentric sidereal λ agree with Horizons within 1″`, () => {
      const jd = jdOf(v.input.instantUt)
      const g = v.expected['geocentric (birth fields)']
      const t = v.expected.topocentric
      const geoS = settingsOf(v, false)
      const topoS = settingsOf(v, true)
      const geo = geoOf(placeOf(v))
      const near = (a: number, b: number): number => Math.abs(((a - b + 540) % 360) - 180)
      expect(near(siderealPosition(jd, 'Mo', geoS, geo).lon, g['λM'] as number)).toBeLessThan(ARCSEC)
      expect(near(siderealPosition(jd, 'Su', geoS, geo).lon, g['λS'] as number)).toBeLessThan(ARCSEC)
      expect(near(siderealPosition(jd, 'Mo', topoS, geo).lon, t['λM'] as number)).toBeLessThan(ARCSEC)
      expect(near(siderealPosition(jd, 'Su', topoS, geo).lon, t['λS'] as number)).toBeLessThan(ARCSEC)
    })
  }

  it('TOPO-03 with topocentric positions off: no dual, no warning, the daśā pakṣa is the geocentric Śukla', () => {
    const v = TOPO.find((x) => x.id === 'TOPO-03') as TopoVector
    const w: ChartWarning[] = []
    const b = birthPanchanga(jdOf(v.input.instantUt), geoOf(placeOf(v)), settingsOf(v, false), civilOf(v), w)
    expect(b.topocentric).toBeNull()
    expect(w).toEqual([])
    expect(pakshaForDashas(b)).toBe('shukla')
  })
})

describe('panchanga §8.2: the dual uses the chart’s own topocentric Sun and Moon', () => {
  for (const v of TOPO) {
    it(`${v.id} through computeChart: the dual is the index set of bodies.Su and bodies.Mo, bit for bit`, () => {
      const c = computeChart(istInput(v), settingsOf(v))
      expect(c.meta.topocentric).toBe(true)
      const i = panchangaIndices(c.bodies.Su.lon, c.bodies.Mo.lon, c.settings.panchanga.karana.fixedOrder)
      expect(c.panchanga.topocentric).toEqual({
        nakshatra: i.nakshatra,
        pada: i.pada,
        moonSign: i.moonRashi,
        tithi: i.tithi,
        karana: i.karana,
        yoga: i.yoga,
        paksha: i.tithi < 15 ? 'shukla' : 'krishna',
      })
      // The planet table is topocentric too, so its Moon nakṣatra is the dual's, not the pañcāṅga's.
      expect(c.bodies.Mo.nakshatra.index).toBe(c.panchanga.topocentric?.nakshatra)
      expect(c.warnings.filter((x) => x.code === 'PANCHANGA_TOPOCENTRIC_DIFFERS').map((x) => x.data?.['limbs'])).toEqual([v.expected.warning.data.limbs])
    })
  }

  it('the topocentric yoga keeps the calendar basis (re-evaluated under the calendar ayanamsa)', () => {
    const v = TOPO.find((x) => x.id === 'TOPO-04') as TopoVector // λ sum 0.78° past a yoga boundary topocentrically
    const jd = jdOf(v.input.instantUt)
    const geo = geoOf(placeOf(v))
    const chartRaman = mergeCalcSettings({ core: { positions: { topocentric: true }, ayanamsa: { mode: 'RAMAN' } } }) // calendar LAHIRI
    const lahiri = settingsOf(v)
    const dual = topocentricDual(jd, geo, chartRaman)
    expect(dual?.yoga).toBe(topocentricDual(jd, geo, lahiri)?.yoga) // the Lahiri (calendar) yoga, as TOPO-04 says
    expect(dual?.yoga).toBe(limbsOf(v.expected.topocentric).yoga)
    // ... while every other limb is the chart's (RAMAN) one.
    const raman = panchangaIndices(siderealPosition(jd, 'Su', chartRaman, geo).lon, siderealPosition(jd, 'Mo', chartRaman, geo).lon)
    expect(dual).toMatchObject({ nakshatra: raman.nakshatra, pada: raman.pada, moonSign: raman.moonRashi, tithi: raman.tithi, karana: raman.karana })
  })
})

describe('panchanga §8.2 warning text and order', () => {
  it('TOPO-03 names every differing limb with its geocentric and topocentric values, then the janma nakṣatra consequence', () => {
    const v = TOPO.find((x) => x.id === 'TOPO-03') as TopoVector
    const w: ChartWarning[] = []
    birthPanchanga(jdOf(v.input.instantUt), geoOf(placeOf(v)), settingsOf(v), civilOf(v), w)
    expect(w[0]?.message).toBe(
      'With topocentric positions these birth pañcāṅga limbs differ from the geocentric ones: ' +
        'nakṣatra geocentric Āśleṣā, topocentric Maghā; pāda geocentric 4, topocentric 1; Moon sign geocentric Karka (Karkaṭa), topocentric Siṃha; ' +
        'tithi geocentric Pūrṇimā, topocentric Kṛṣṇa Pratipadā; karaṇa geocentric Bava, topocentric Bālava; pakṣa geocentric Śukla, topocentric Kṛṣṇa. ' +
        'The pañcāṅga shows the geocentric values (almanac convention); the planet table, the daśā seed, the daśā pakṣa and the tārās use the topocentric Moon. ' +
        'The janma nakṣatra, and with it the Viṃśottarī lord and the tārā count, differ from a geocentric reading.',
    )
  })

  it('TOPO-04 (yoga only) has no janma-nakṣatra sentence', () => {
    const v = TOPO.find((x) => x.id === 'TOPO-04') as TopoVector
    const w: ChartWarning[] = []
    birthPanchanga(jdOf(v.input.instantUt), geoOf(placeOf(v)), settingsOf(v), civilOf(v), w)
    expect(w[0]?.message).toBe(
      'With topocentric positions these birth pañcāṅga limbs differ from the geocentric ones: yoga geocentric Vajra, topocentric Siddhi. ' +
        'The pañcāṅga shows the geocentric values (almanac convention); the planet table, the daśā seed, the daśā pakṣa and the tārās use the topocentric Moon.',
    )
  })

  it('the message uses no glyph outside the bundled fonts (display §11.5: no U+2192 arrow)', () => {
    for (const id of ['TOPO-01', 'TOPO-02', 'TOPO-03', 'TOPO-04']) {
      const v = TOPO.find((x) => x.id === id) as TopoVector
      const w: ChartWarning[] = []
      birthPanchanga(jdOf(v.input.instantUt), geoOf(placeOf(v)), settingsOf(v), civilOf(v), w)
      for (const x of w) expect([...x.message].filter((ch) => '→←≥≤│℞◆★□○●△▲▼'.includes(ch)), `${id} ${x.code}`).toEqual([])
    }
  })

  it('the limbs are listed in the fixed order and the warning follows the calendar note', () => {
    expect(TOPOCENTRIC_LIMBS).toEqual(['nakshatra', 'pada', 'moonSign', 'tithi', 'karana', 'yoga', 'paksha'])
    const v = TOPO.find((x) => x.id === 'TOPO-01') as TopoVector
    const s = mergeCalcSettings({ core: { positions: { topocentric: true } }, panchanga: { calendarAyanamsa: 'RAMAN' } })
    const w: ChartWarning[] = []
    birthPanchanga(jdOf(v.input.instantUt), geoOf(placeOf(v)), s, civilOf(v), w)
    expect(w.map((x) => x.code)).toEqual(['PANCHANGA_CALENDAR_AYANAMSA', 'PANCHANGA_TOPOCENTRIC_DIFFERS'])
    expect(String(w[1]?.data?.['limbs'])).toMatch(/^nakshatra,pada(,|$)/)
  })
})

describe('panchanga §8.3: the daśā pakṣa follows the daśā seed’s Moon', () => {
  it('TOPO-03 (18:35 IST, a night birth at the full moon): Aṣṭottarī pakṣa/day-night applicability flips with topocentric positions', () => {
    const v = TOPO.find((x) => x.id === 'TOPO-03') as TopoVector
    const rule = { dasha: { ashtottari: { applicability: 'pakshaDayNight' as const } } }
    const geoChart = computeChart(istInput(v), mergeCalcSettings(rule, settingsOf(v, false)))
    const topoChart = computeChart(istInput(v), mergeCalcSettings(rule, settingsOf(v, true)))
    expect([geoChart.panchanga.dayNight, topoChart.panchanga.dayNight]).toEqual(['night', 'night'])
    expect([geoChart.panchanga.paksha, topoChart.panchanga.paksha]).toEqual(['shukla', 'shukla']) // the pañcāṅga stays geocentric
    // dashas §4.4: applicable iff (day ∧ Kṛṣṇa) ∨ (night ∧ Śukla)
    expect(geoChart.dashas.ashtottari.applicable).toBe(true)
    expect(topoChart.dashas.ashtottari.applicable).toBe(false)
  })
})

describe('internal regression (COMPUTED, not external): a Chennai topocentric janma-nakṣatra flip (plan-fixes E6 tests)', () => {
  // A synthetic instant with the property of the plan-fixes E6 Chennai case (geocentric 22/4, topocentric 23/1);
  // the plan's own instant is not committed because it may be a real person's birth data (panchanga §8.2).
  // Expected values COMPUTED with pyswisseph 2.10.03 (SIDM_LAHIRI, set_topo(80.27833, 13.08778, 0)), not with
  // this engine: geocentric λM 306.2528° (Dhaniṣṭhā p4), topocentric λM 307.0901° (Śatabhiṣā p1), boundary
  // 306.6667°; tithi 13, karaṇa 26, yoga 7, Kumbha and Śukla both ways (every other margin ≥ 0.41°).
  it('Chennai 2024-09-16 15:53 IST: geocentric nakṣatra 22 pada 4, topocentric 23 pada 1, only those limbs differ', () => {
    const s = mergeCalcSettings({ core: { positions: { topocentric: true } } })
    const w: ChartWarning[] = []
    const b = birthPanchanga(jdAt('2024-09-16 15:53', IST), geoOf(CHENNAI), s, { year: 2024, month: 9, day: 16 }, w)
    expect([b.nakshatra.index, b.nakshatra.pada]).toEqual([22, 4])
    expect(b.topocentric).toEqual({ nakshatra: 23, pada: 1, moonSign: 10, tithi: 13, karana: 26, yoga: 7, paksha: 'shukla' })
    expect(w.map((x) => [x.code, x.data?.['limbs']])).toEqual([['PANCHANGA_TOPOCENTRIC_DIFFERS', 'nakshatra,pada']])
  })
})
