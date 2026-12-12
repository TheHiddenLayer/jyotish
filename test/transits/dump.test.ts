/**
 * The "transits-ext" cross-check section (docs/spec/transits.md §8): its registry place, key order and shape, and that
 * it reports the ledger, Saturn cycle, gochara and kakṣyā of the case chart over [jd_ut, jd_ut + 730.5). The values are
 * compared with oracle/py/transits.py by the cross-check harness, not here.
 */
import { beforeAll, describe, expect, it } from 'vitest'
import type { CalcSettings, ChartInput, ChartResult, GeoPosition, PlanetId } from '@shared/types'
import { DUMP_EXT, DUMP_EXT_KEYS } from '@engine/dumpExt'
import { TRANSITS_EXT_SAMPLES, TRANSITS_EXT_WINDOW_DAYS, transitsExtDump, type DumpTransitsExt } from '@engine/dumpExt/transits'
import { computeChart } from '@engine/chart'
import { ephemerisRange, siderealPosition } from '@engine/ephemeris'
import { gochara, TransitError, transitLedgerForChart } from '@engine/transits'
import { kakshyaOf } from '@shared/astro/kakshya'
import { ALL, ANY_CHART, initEphe, settingsOf, signOf } from './helpers'

beforeAll(initEphe)

const dump = (chart: ChartResult): DumpTransitsExt => transitsExtDump({ id: 'x', chart, dumpSettings: undefined, case: null })

const ZONE_KEYS = ['reference', 'reference_sign', 'raw', 'merged']
const RAW_KEYS = ['start_jd', 'end_jd', 'open_start', 'open_end', 'sign', 'house', 'phase']
const MERGED_KEYS = ['start_jd', 'end_jd', 'open_start', 'open_end', 'phases']

describe('transits-ext (transits §8)', () => {
  const CASES: { name: string; s: CalcSettings }[] = [
    { name: 'defaults', s: settingsOf({}) },
    {
      name: 'variants, true nodes, topocentric',
      s: settingsOf({
        'core.nodes.type': 'true',
        'core.nodes.alwaysRetrograde': false,
        'core.positions.topocentric': true,
        'transits.sadeSati.basis': 'degreeWindow',
        'transits.kantaka.reference': 'lagna',
        'transits.gochara.nodes': 'asSaturn', // the non-default, DISPUTED value (§9: DEFAULT asSun)
        'transits.vedha.nodes': 'included',
      }),
    },
  ]

  it('is registered between sensitivity-ext and unknown-ext', () => {
    const i = DUMP_EXT_KEYS.indexOf('transits-ext')
    expect(DUMP_EXT_KEYS.slice(i - 1, i + 2)).toEqual(['sensitivity-ext', 'transits-ext', 'unknown-ext'])
    expect(DUMP_EXT['transits-ext']).toBe(transitsExtDump)
    expect([TRANSITS_EXT_WINDOW_DAYS, TRANSITS_EXT_SAMPLES]).toEqual([730.5, 8])
  })

  describe.each(CASES)('$name', ({ s }) => {
    let chart: ChartResult
    let d: DumpTransitsExt
    beforeAll(() => {
      chart = computeChart(ANY_CHART, s, { sensitivity: false })
      d = dump(chart)
    })

    it('keys in the §8 order; window [jd_ut, jd_ut + 730.5); natal facts of the chart', () => {
      expect(Object.keys(d)).toEqual(['window', 'natal', 'initial', 'events', 'saturn', 'gochara', 'kakshya'])
      expect(d.window).toEqual({ start_jd: chart.time.jdUt, end_jd: chart.time.jdUt + 730.5 })
      expect(Object.keys(d.natal)).toEqual(['moon_sign', 'lagna_sign', 'moon_lon'])
      expect(d.natal).toEqual({ moon_sign: chart.bodies.Mo.sign, lagna_sign: chart.lagna.sign, moon_lon: chart.bodies.Mo.lon })
      expect(d.initial.map((r) => r.body)).toEqual(ALL)
      for (const r of d.initial) expect(Object.keys(r)).toEqual(['body', 'sign', 'nakshatra', 'retrograde', 'lon'])
      expect(Object.keys(d.saturn)).toEqual(['search', 'sade_sati', 'ashtama', 'kantaka', 'dhaiya'])
      expect(Object.keys(d.saturn.search)).toEqual(['lo_jd', 'hi_jd', 'clipped_lo', 'clipped_hi'])
      expect(Object.keys(d.saturn.sade_sati)).toEqual(['basis', ...ZONE_KEYS])
      for (const z of [d.saturn.sade_sati, d.saturn.ashtama, d.saturn.kantaka, d.saturn.dhaiya]) {
        expect(Object.keys(z).filter((k) => k !== 'basis')).toEqual(ZONE_KEYS)
        for (const r of z.raw) expect(Object.keys(r)).toEqual(RAW_KEYS)
        for (const m of z.merged) {
          expect(Object.keys(m)).toEqual(MERGED_KEYS)
          for (const p of m.phases) expect(Object.keys(p)).toEqual(['phase', 'start_jd', 'end_jd'])
        }
      }
      expect(d.saturn.sade_sati.basis).toBe(s.transits.sadeSati.basis)
      expect(d.saturn.kantaka.reference).toBe(s.transits.kantaka.reference)
    })

    it('events: nine bodies in graha order, each list by t_jd, equal to the ledger of the window', () => {
      const L = transitLedgerForChart(chart, d.window.start_jd, d.window.end_jd)
      expect(Object.keys(d.events)).toEqual(ALL)
      for (const b of ALL) {
        const lists = d.events[b]
        expect(Object.keys(lists)).toEqual(['station', 'sign', 'nakshatra'])
        for (const xs of [lists.station, lists.sign, lists.nakshatra]) {
          for (let i = 1; i < xs.length; i += 1) expect((xs[i]?.t_jd ?? 0) > (xs[i - 1]?.t_jd ?? 0), b).toBe(true)
        }
        for (const x of lists.station) expect(Object.keys(x)).toEqual(['t_jd', 'station', 'lon'])
        for (const x of [...lists.sign, ...lists.nakshatra]) expect(Object.keys(x)).toEqual(['t_jd', 'from', 'to', 'motion', 'contrary'])
        const mine = L.events.filter((e) => e.body === b)
        expect(lists.station).toEqual(mine.flatMap((e) => (e.kind === 'station' ? [{ t_jd: e.jdUt, station: e.station, lon: e.lon }] : [])))
        for (const kind of ['sign', 'nakshatra'] as const) {
          expect(lists[kind]).toEqual(
            mine.flatMap((e) => (e.kind === kind ? [{ t_jd: e.jdUt, from: e.from, to: e.to, motion: e.motion, contrary: e.contrary }] : [])),
          )
        }
      }
      // two years always hold sign crossings of the Sun and the Moon, and Mercury stations
      expect(d.events.Su.sign.length).toBeGreaterThanOrEqual(23)
      expect(d.events.Mo.sign.length).toBeGreaterThan(300)
      expect(d.events.Me.station.length).toBeGreaterThanOrEqual(10)
      expect(d.saturn.search).toEqual({
        lo_jd: L.saturn.search.lo,
        hi_jd: L.saturn.search.hi,
        clipped_lo: L.saturn.search.clippedLo,
        clipped_hi: L.saturn.search.clippedHi,
      })
    })

    it('gochara and kakṣyā at the eight instants start + (i + 0.5)·730.5/8 with the case settings and place', () => {
      const geo: GeoPosition = { lat: ANY_CHART.place.lat, lon: ANY_CHART.place.lon, elevation: ANY_CHART.place.elevation ?? 0 }
      expect(d.gochara.map((g) => g.t_jd)).toEqual([0, 1, 2, 3, 4, 5, 6, 7].map((i) => d.window.start_jd + ((i + 0.5) * 730.5) / 8))
      expect(d.kakshya.map((g) => g.t_jd)).toEqual(d.gochara.map((g) => g.t_jd))
      for (let i = 0; i < 8; i += 1) {
        const g = d.gochara[i] as DumpTransitsExt['gochara'][number]
        const k = d.kakshya[i] as DumpTransitsExt['kakshya'][number]
        const lon = (b: PlanetId): number => siderealPosition(g.t_jd, b, s, geo).lon
        const signs = Object.fromEntries(ALL.map((b) => [b, signOf(lon(b))])) as Record<PlanetId, number>
        const want = gochara({ moonSign: d.natal.moon_sign, lagnaSign: d.natal.lagna_sign }, signs, s)
        expect(g.rows.map((r) => r.body)).toEqual(ALL)
        g.rows.forEach((r, j) => {
          const w = want[j]
          expect(Object.keys(r)).toEqual(['body', 'sign', 'house_moon', 'house_lagna', 'favourable', 'vedha_house', 'vedha_by'])
          expect(r).toEqual({
            body: w?.body,
            sign: w?.sign,
            house_moon: w?.houseFromMoon,
            house_lagna: w?.houseFromLagna,
            favourable: w?.favourable,
            vedha_house: w?.vedhaHouse,
            vedha_by: w?.vedhaBy,
          })
        })
        expect(k.rows.map((r) => r.body)).toEqual(ALL)
        for (const r of k.rows) {
          expect(Object.keys(r)).toEqual(['body', 'index', 'lord', 'bindu', 'bav', 'sav'])
          const ko = kakshyaOf(lon(r.body))
          expect([r.index, r.lord]).toEqual([ko.index, ko.lord])
          expect(r.sav).toBe(chart.ashtakavarga.sav[ko.sign])
          if (r.body === 'Ra' || r.body === 'Ke') expect([r.bindu, r.bav]).toEqual([null, null])
          else {
            expect(r.bindu).toBe(chart.ashtakavarga.prastara[r.body][ko.lord][ko.sign])
            expect(r.bav).toBe(chart.ashtakavarga.bav[r.body][ko.sign])
          }
        }
      }
    })
  })

  it('a case whose two-year window passes the ephemeris end throws DATE_OUT_OF_RANGE (the registry makes it null)', () => {
    const r = ephemerisRange()
    const ist = new Date((r.jdUtMax - 100 - 2440587.5) * 86_400_000 + 5.5 * 3_600_000)
    const input: ChartInput = {
      ...ANY_CHART,
      dateTime: { year: ist.getUTCFullYear(), month: ist.getUTCMonth() + 1, day: ist.getUTCDate(), hour: 12, minute: 0, second: 0 },
    }
    const chart = computeChart(input, settingsOf({}), { sensitivity: false })
    expect(chart.time.jdUt + 730.5).toBeGreaterThan(r.jdUtMax)
    let err: unknown = null
    try {
      dump(chart)
    } catch (e) {
      err = e
    }
    expect(err).toBeInstanceOf(TransitError)
    expect((err as TransitError).code).toBe('DATE_OUT_OF_RANGE')
  })
})
