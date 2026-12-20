/**
 * Intake plausibility checks (src/renderer/src/model/intakeChecks.ts; plan I1, plan-fixes E3 item 2): the picked place
 * against edited coordinates, the zone against the real gazetteer's nearest places (the main process's own
 * `PlaceIndex.nearest` over resources/geo/places.json, plan E16) with offsets from the shared zone-rule seam, duplicate
 * names, and the Resolved panel's formatting of the engine's resolveTime record.
 *
 * Negative cases (must not be flagged; a longitude × 4 test flags them): Kashgar on Asia/Shanghai, A Coruña on
 * Europe/Madrid, Mendoza on America/Argentina/Mendoza. Positive cases: a New York zone at Delhi's coordinates,
 * Etc/GMT+5 at Varanasi, Delhi with its longitude typed as −74.
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { JD_UT_MAX, JD_UT_MIN } from '@shared/constants'
import { isValidZone, zoneOffsetMinutes } from '@shared/tz'
import type { ChartInput, ChartSummary, ChartWarning, NearestPlace, Place, TimeResolution } from '@shared/types'
import { initEphemeris, resolveChartTime, resolveTime } from '@engine/index'
import { DEFAULT_CALC_SETTINGS } from '@engine/settings'
import { PlaceIndex, distanceKm } from '../../src/main/places'
import {
  EARTH_RADIUS_KM,
  PLACE_DRIFT_KM,
  ZONE_NEIGHBOURS,
  ZONE_NEIGHBOUR_KM,
  checkZone,
  civilDateOf,
  coordinatesPlace,
  dayClockChange,
  dayClockTexts,
  dayClockTitle,
  dayEnd,
  dayShiftText,
  duplicateText,
  elevationLabel,
  etcZoneNote,
  findDuplicates,
  greatCircleKm,
  historicalZoneSince,
  kmText,
  nameKey,
  offPlaceKm,
  offsetGapText,
  offsetLabel,
  placeDrift,
  placeDriftText,
  placeMeta,
  readsZoneClock,
  resolutionChecks,
  territoryClock,
  territoryClockChange,
  utcDayShift,
  zoneCheckBadge,
  zoneCheckOf,
  zoneCheckText,
  zoneRulesText,
  type DayEnd,
  type ResolvedCheck,
  type ZoneCheck,
} from '../../src/renderer/src/model/intakeChecks'
import { chartZone, formatOffset, msToJd, zoneAbbr } from '../../src/renderer/src/model/time'

/** The fields of an E4b resolveTime vector (test/fixtures/external/E4b.json) these checks read. */
interface E4bVector {
  id: string
  input: { dateTime: string; place: { name: string; lat: number; lon: number; tz: string } }
  expected: { warningCodes: string[]; severity?: Record<string, string> }
}

const GAZETTEER = PlaceIndex.fromJson(readFileSync(resolve('resources/geo/places.json'), 'utf8'))

/** What the intake asks the main process: `nearestPlaces(lat, lon, ZONE_NEIGHBOURS)`. */
const nearest = (lat: number, lon: number): NearestPlace[] => GAZETTEER.nearest(lat, lon, ZONE_NEIGHBOURS)

/** Each zone's own offset at the birth instant through the shared zone-rule seam (null for an unknown zone). */
const offsetsAt =
  (utcIso: string) =>
  (zone: string): number | null =>
    isValidZone(zone) ? zoneOffsetMinutes(zone, Date.parse(utcIso)) : null

const check = (zone: string, lat: number, lon: number, utcIso: string): ZoneCheck => checkZone(zone, nearest(lat, lon), offsetsAt(utcIso))

/** Gazetteer coordinates (GeoNames, as in resources/geo/places.json). */
const KASHGAR = { lat: 39.46718, lon: 75.98675 }
const A_CORUNA = { lat: 43.37135, lon: -8.396 }
const MENDOZA = { lat: -32.88946, lon: -68.84582 }
const SAN_JUAN_AR = { lat: -31.53726, lon: -68.52568 }
const VARANASI = { lat: 25.3176, lon: 82.9739 }
const DELHI = { lat: 28.6139, lon: 77.209 }
const CHENNAI = { lat: 13.08784, lon: 80.27847 }
const NEW_DELHI: Place = { name: 'New Delhi', lat: 28.62137, lon: 77.2148, elevation: 211, tz: 'Asia/Kolkata', countryCode: 'IN', admin1: 'Delhi', geonameId: 1261481 }

describe('distance and the picked place', () => {
  it('great-circle distance on the mean sphere, identical to the gazetteer’s own', () => {
    expect(EARTH_RADIUS_KM).toBe(6371.0088)
    expect(greatCircleKm({ lat: 0, lon: 0 }, { lat: 1, lon: 0 })).toBeCloseTo((2 * Math.PI * EARTH_RADIUS_KM) / 360, 9) // 111.195 km
    expect(greatCircleKm({ lat: 0, lon: 0 }, { lat: 0, lon: 90 })).toBeCloseTo((Math.PI * EARTH_RADIUS_KM) / 2, 9) // quarter circle
    expect(greatCircleKm({ lat: 0, lon: 0 }, { lat: 90, lon: 123 })).toBeCloseTo((Math.PI * EARTH_RADIUS_KM) / 2, 9) // to the pole
    // The antipode: haversine's asin(√h) at h → 1 loses about √ε·R ≈ 0.2 m, so metres are what can be asserted there.
    expect(greatCircleKm({ lat: 10, lon: 20 }, { lat: -10, lon: -160 })).toBeCloseTo(Math.PI * EARTH_RADIUS_KM, 3)
    expect(greatCircleKm(CHENNAI, CHENNAI)).toBe(0)
    for (const [a, b] of [
      [KASHGAR, A_CORUNA],
      [MENDOZA, SAN_JUAN_AR],
      [DELHI, { lat: 28.6139, lon: -74 }],
    ] as const) {
      expect(greatCircleKm(a, b)).toBe(distanceKm(a.lat, a.lon, b.lat, b.lon))
    }
  })

  it('coordinates off the named place: km from it; its own point (within 1e-6°): null', () => {
    const chennai = { lat: 13.08784, lon: 80.27847 }
    expect(offPlaceKm(chennai, 13.08784, 80.27847)).toBeNull()
    expect(offPlaceKm(chennai, 13.0878405, 80.2784695)).toBeNull()
    // Pasted 13.0827 N 80.2707 E, named by the nearest place: Chennai, about 1 km off.
    expect(kmText(offPlaceKm(chennai, 13.0827, 80.2707)!)).toBe('1 km')
    expect(offPlaceKm(chennai, 13.0827, 80.2707)).toBe(greatCircleKm(chennai, { lat: 13.0827, lon: 80.2707 }))
    expect(kmText(offPlaceKm(chennai, 13.08785, 80.27847)!)).toBe('under 1 km')
  })

  it('kilometres are whole, truncated and grouped', () => {
    expect(kmText(0.99)).toBe('under 1 km')
    expect(kmText(1)).toBe('1 km')
    expect(kmText(31.9)).toBe('31 km')
    expect(kmText(999.99)).toBe('999 km')
    expect(kmText(12034.6)).toBe('12,034 km')
    expect(kmText(1234567)).toBe('1,234,567 km')
  })

  it('Delhi with its longitude typed as −74 is flagged as far from the picked place', () => {
    const d = placeDrift(NEW_DELHI, 28.6139, -74)
    expect(d).not.toBeNull()
    expect(d?.km).toBeGreaterThan(12000)
    expect(placeDriftText(d as NonNullable<typeof d>, 'Asia/Kolkata')).toBe(
      `Coordinates are ${kmText(greatCircleKm(NEW_DELHI, { lat: 28.6139, lon: -74 }))} from New Delhi, Delhi, India; the place name and zone came from there.`,
    )
    expect(placeDriftText(d as NonNullable<typeof d>, 'America/New_York')).toMatch(/; the place name came from there\.$/)
    expect(placeDriftText({ km: 31.4, picked: NEW_DELHI }, 'Asia/Kolkata')).toBe(
      'Coordinates are 31 km from New Delhi, Delhi, India; the place name and zone came from there.',
    )
  })

  it('within 25 km the coordinates still belong to the picked place', () => {
    expect(PLACE_DRIFT_KM).toBe(25)
    expect(placeDrift(NEW_DELHI, DELHI.lat, DELHI.lon)).toBeNull() // 1 km
    expect(placeDrift(null, 1, 2)).toBeNull()
    expect(placeDrift(NEW_DELHI, null, 77)).toBeNull()
    expect(placeDrift(NEW_DELHI, 28.6, null)).toBeNull()
    // The boundary: 25 km is still the place, just beyond it is not.
    const dLat = 25 / ((2 * Math.PI * EARTH_RADIUS_KM) / 360)
    expect(placeDrift(NEW_DELHI, NEW_DELHI.lat + dLat * 0.999999, NEW_DELHI.lon)).toBeNull()
    expect(placeDrift(NEW_DELHI, NEW_DELHI.lat + dLat * 1.000001, NEW_DELHI.lon)).not.toBeNull()
  })

  it('carries admin area, country and GeoNames id only while within 25 km', () => {
    expect(placeMeta(NEW_DELHI, DELHI.lat, DELHI.lon)).toEqual({ admin1: 'Delhi', countryCode: 'IN', geonameId: 1261481 })
    expect(placeMeta(NEW_DELHI, 28.6139, -74)).toEqual({})
    expect(placeMeta(null, DELHI.lat, DELHI.lon)).toEqual({})
    const bare: Place = { name: 'Somewhere', lat: 10, lon: 10, elevation: 0, tz: 'Africa/Lagos' }
    expect(placeMeta(bare, 10, 10)).toEqual({})
  })
})

describe('coordinates typed into a place field with no zone field (PlaceSearch)', () => {
  const near1 = (lat: number, lon: number): NearestPlace | null => GAZETTEER.nearest(lat, lon, 1)[0] ?? null

  // The elevation: the place's own only at its own point, as the birth form takes a pasted pair's (a city's elevation is
  // not that of a point up to 25 km from it); elsewhere not known (null), never the measured-looking 0 m it once was
  // (QA W2A: pasted coordinates beyond 25 km read "0 m"; types/place: the engine reads null as 0 m, the app "unknown").
  it('within 25 km of a gazetteer place: that place, at the coordinates given, with its zone; its elevation only at its own point', () => {
    const at = { lat: 13.0827, lon: 80.2707 } // central Chennai, about 1 km from the gazetteer's point
    const n = near1(at.lat, at.lon)
    expect(n?.place.name).toBe('Chennai')
    expect(n?.place.elevation).toBe(14)
    const p = coordinatesPlace(at.lat, at.lon, n)
    expect(p).toEqual({ name: 'Chennai', lat: at.lat, lon: at.lon, elevation: null, tz: 'Asia/Kolkata', admin1: n?.place.admin1, countryCode: 'IN', geonameId: n?.place.geonameId, country: 'India' })
    const own = n ? coordinatesPlace(n.place.lat, n.place.lon, { ...n, distanceKm: 0 }) : null
    expect(own?.elevation).toBe(14)
  })

  it('beyond 25 km but within 150 km: named by its coordinates, its elevation not known, in the nearest place’s zone', () => {
    const at = { lat: 12.5, lon: 80.9 } // the Bay of Bengal off Mahabalipuram
    const n = near1(at.lat, at.lon)
    expect(n && n.distanceKm > PLACE_DRIFT_KM && n.distanceKm <= ZONE_NEIGHBOUR_KM).toBe(true)
    expect(coordinatesPlace(at.lat, at.lon, n)).toEqual({ name: '12°30′00″N 80°54′00″E', lat: 12.5, lon: 80.9, elevation: null, tz: 'Asia/Kolkata' })
  })

  it('a gazetteer place whose elevation GeoNames does not give (Tromsø, Maracaibo) keeps it unknown, and says so', () => {
    for (const [q, lat, lon] of [
      ['Tromsø', 69.6489, 18.95508],
      ['Maracaibo', 10.64232, -71.61089],
    ] as const) {
      const n = near1(lat, lon)
      expect(n?.place.name).toBe(q)
      expect(n?.place.elevation).toBeNull()
      expect(n && coordinatesPlace(n.place.lat, n.place.lon, n)?.elevation).toBeNull()
    }
    expect(elevationLabel(null)).toBe('elevation unknown')
    expect(elevationLabel(14)).toBe('14 m')
    expect(elevationLabel(0)).toBe('0 m') // a measured sea level stays one
    expect(elevationLabel(-28.4)).toBe('−28 m') // the app's minus sign (U+2212), as model/format elevationText writes a negative
    expect(elevationLabel(-0.4)).toBe('0 m') // a depth that rounds to nothing is sea level, never `−0 m`
  })

  it('no gazetteer place within 150 km: no zone can be given, so no place', () => {
    const n = near1(-30, -140) // the South Pacific
    expect(n !== null && n.distanceKm > ZONE_NEIGHBOUR_KM).toBe(true)
    expect(coordinatesPlace(-30, -140, n)).toBeNull()
    expect(coordinatesPlace(10, 10, null)).toBeNull()
  })

  it('a gazetteer place with no admin area, country code or country carries none', () => {
    const bare: NearestPlace = { place: { name: 'Somewhere', lat: 10, lon: 10, elevation: 7, tz: 'Africa/Lagos' }, distanceKm: 3, tz: 'Africa/Lagos' }
    expect(coordinatesPlace(10.01, 10, bare)).toEqual({ name: 'Somewhere', lat: 10.01, lon: 10, elevation: null, tz: 'Africa/Lagos' })
    expect(coordinatesPlace(10, 10, { ...bare, distanceKm: 0 })).toEqual({ name: 'Somewhere', lat: 10, lon: 10, elevation: 7, tz: 'Africa/Lagos' })
  })
})

describe('zone plausibility against the gazetteer (no longitude × 4 test)', () => {
  it('asks for the 5 nearest places and trusts those within 150 km', () => {
    expect(ZONE_NEIGHBOURS).toBe(5)
    expect(ZONE_NEIGHBOUR_KM).toBe(150)
  })

  it('negative: Kashgar on Asia/Shanghai (a longitude test would put it at UTC+05:04)', () => {
    const c = check('Asia/Shanghai', KASHGAR.lat, KASHGAR.lon, '1987-08-22T23:22:00.000Z')
    expect(c).toMatchObject({ status: 'consistent', by: 'zone', place: { place: { name: 'Kashgar' }, tz: 'Asia/Shanghai' } })
    expect(zoneCheckText(c, 'Asia/Shanghai')).toBeNull()
    // Xinjiang time is in local use: Artux, 34 km away, is on Asia/Urumqi.
    expect(check('Asia/Urumqi', KASHGAR.lat, KASHGAR.lon, '1987-08-22T23:22:00.000Z')).toMatchObject({ status: 'consistent', by: 'zone', place: { place: { name: 'Artux' } } })
    // Etc/GMT-8 is UTC+08:00, China's offset outside its 1986–1991 summer time.
    expect(check('Etc/GMT-8', KASHGAR.lat, KASHGAR.lon, '2000-01-01T00:00:00.000Z')).toMatchObject({ status: 'consistent', by: 'offset' })
  })

  it('negative: A Coruña on Europe/Madrid (a longitude test would put it at UTC−00:34)', () => {
    const c = check('Europe/Madrid', A_CORUNA.lat, A_CORUNA.lon, '2000-06-15T12:00:00.000Z')
    expect(c).toMatchObject({ status: 'consistent', by: 'zone', place: { place: { name: 'A Coruña' } } })
    expect(zoneCheckText(c, 'Europe/Madrid')).toBeNull()
  })

  it('negative: Mendoza and San Juan on their Argentine zones (a longitude test would put them at UTC−04:35)', () => {
    expect(check('America/Argentina/Mendoza', MENDOZA.lat, MENDOZA.lon, '2000-06-15T12:00:00.000Z')).toMatchObject({ status: 'consistent', by: 'zone' })
    expect(check('America/Argentina/San_Juan', SAN_JUAN_AR.lat, SAN_JUAN_AR.lon, '2000-06-15T12:00:00.000Z')).toMatchObject({
      status: 'consistent',
      by: 'zone',
      place: { place: { name: 'San Juan', countryCode: 'AR' } },
    })
  })

  it('a zone with the same offset at the birth instant is plausible; in a year the offsets differ it is not', () => {
    // Buenos Aires and Mendoza both kept UTC−03:00 in 2000.
    expect(check('America/Argentina/Buenos_Aires', MENDOZA.lat, MENDOZA.lon, '2000-06-15T12:00:00.000Z')).toMatchObject({ status: 'consistent', by: 'offset' })
    // In June 1991 Mendoza kept UTC−04:00 while Buenos Aires kept UTC−03:00: Buenos Aires time misreads a Mendoza birth.
    expect(offsetsAt('1991-06-15T12:00:00.000Z')('America/Argentina/Mendoza')).toBe(-240)
    expect(offsetsAt('1991-06-15T12:00:00.000Z')('America/Argentina/Buenos_Aires')).toBe(-180)
    const c = check('America/Argentina/Buenos_Aires', MENDOZA.lat, MENDOZA.lon, '1991-06-15T12:00:00.000Z')
    expect(c).toMatchObject({ status: 'mismatch', nearest: { place: { name: 'Mendoza' }, tz: 'America/Argentina/Mendoza' } })
    // The link name and the gazetteer's canonical name agree by offset.
    expect(check('Asia/Calcutta', CHENNAI.lat, CHENNAI.lon, '1987-08-22T23:22:00.000Z')).toMatchObject({ status: 'consistent', by: 'offset', place: { place: { name: 'Chennai' } } })
  })

  it('positive: a New York zone at Delhi’s coordinates', () => {
    const c = check('America/New_York', DELHI.lat, DELHI.lon, '1990-01-01T06:30:00.000Z')
    expect(c.status).toBe('mismatch')
    if (c.status !== 'mismatch') return
    expect(c.nearest.tz).toBe('Asia/Kolkata')
    expect(zoneCheckText(c, 'America/New_York')).toBe(
      `No place within 150 km keeps America/New_York’s time: the nearest, ${c.nearest.place.name}, ${c.nearest.place.admin1}, India (${kmText(c.nearest.distanceKm)}), uses Asia/Kolkata.`,
    )
  })

  it('positive: Etc/GMT+5 at Varanasi (UTC−05:00, not +05:00), with its sign note', () => {
    const c = check('Etc/GMT+5', VARANASI.lat, VARANASI.lon, '1987-08-22T23:22:00.000Z')
    expect(c).toMatchObject({ status: 'mismatch', nearest: { place: { name: 'Varanasi' }, tz: 'Asia/Kolkata' } })
    expect(zoneCheckText(c, 'Etc/GMT+5')).toMatch(/^No place within 150 km keeps Etc\/GMT\+5’s time: the nearest, Varanasi, Uttar Pradesh, India \(\d+ km\), uses Asia\/Kolkata\.$/)
    expect(etcZoneNote('Etc/GMT+5')).toEqual({ offsetMinutes: -300, text: 'Etc/GMT+5 means UTC−05:00 (POSIX sign); use Fixed offset for +05:00.' })
    // The note's offset is the zone rules' own.
    expect(zoneOffsetMinutes('Etc/GMT+5', Date.parse('1987-08-22T23:22:00.000Z'))).toBe(-300)
    expect(zoneOffsetMinutes('Etc/GMT-14', 0)).toBe(etcZoneNote('Etc/GMT-14')?.offsetMinutes)
    expect(etcZoneNote('Etc/GMT-14')?.text).toBe('Etc/GMT-14 means UTC+14:00 (POSIX sign); use Fixed offset for −14:00.')
  })

  it('positive: a zone near the coordinates but on another offset (Asia/Kolkata at Kashgar)', () => {
    const c = check('Asia/Kolkata', KASHGAR.lat, KASHGAR.lon, '2000-01-01T00:00:00.000Z')
    expect(c).toMatchObject({ status: 'mismatch', nearest: { place: { name: 'Kashgar' } } })
  })

  it('unchecked: no gazetteer place within 150 km (Delhi with longitude −74; mid-Atlantic)', () => {
    const c = check('Asia/Kolkata', 28.6139, -74, '1990-01-01T06:30:00.000Z')
    expect(c).toEqual({ status: 'unchecked', reason: 'no-place-nearby' })
    expect(nearest(28.6139, -74)[0]?.distanceKm).toBeGreaterThan(ZONE_NEIGHBOUR_KM)
    expect(zoneCheckText(c, 'Asia/Kolkata')).toBe('No gazetteer place lies within 150 km, so Asia/Kolkata was not checked against the coordinates.')
    expect(check('Atlantic/Azores', 30, -40, '1990-01-01T00:00:00.000Z')).toEqual({ status: 'unchecked', reason: 'no-place-nearby' })
    expect(checkZone('Asia/Kolkata', [], offsetsAt('1990-01-01T00:00:00.000Z'))).toEqual({ status: 'unchecked', reason: 'no-place-nearby' })
  })

  it('unchecked: the entered zone’s offset is unknown', () => {
    const c = checkZone('Mars/Olympus', nearest(DELHI.lat, DELHI.lon), offsetsAt('1990-01-01T00:00:00.000Z'))
    expect(c).toEqual({ status: 'unchecked', reason: 'no-offset' })
    expect(zoneCheckText(c, 'Mars/Olympus')).toBeNull()
  })

  it('reads only the 5 nearest within 150 km, nearest first, whatever order they come in', () => {
    const at = (name: string, tz: string, distanceKm: number): NearestPlace => ({ place: { name, lat: 0, lon: 0, elevation: 0, tz }, distanceKm, tz })
    const offsets: Record<string, number> = { 'Zone/A': 60, 'Zone/B': 120, 'Zone/C': 180 }
    const off = (z: string): number | null => offsets[z] ?? null
    const far = at('Far', 'Zone/C', 150.0001)
    const edge = at('Edge', 'Zone/C', 150)
    expect(checkZone('Zone/C', [far], off)).toEqual({ status: 'unchecked', reason: 'no-place-nearby' })
    expect(checkZone('Zone/C', [far, edge], off)).toEqual({ status: 'consistent', by: 'zone', place: edge })
    const list = [at('p3', 'Zone/A', 30), at('p1', 'Zone/A', 10), at('p2', 'Zone/A', 20), at('p5', 'Zone/A', 50), at('p4', 'Zone/A', 40), at('p6', 'Zone/B', 60)]
    // The sixth place is not consulted, by zone or by offset.
    expect(checkZone('Zone/B', list, off)).toEqual({ status: 'mismatch', nearest: list[1] })
    expect(checkZone('Zone/B', list.slice(0, 5).concat(at('p0', 'Zone/B', 5)), off)).toMatchObject({ status: 'consistent', by: 'zone', place: { place: { name: 'p0' } } })
    // A neighbour whose zone has no known offset never vouches by offset.
    expect(checkZone('Zone/A', [at('x', 'Zone/Unknown', 5)], off)).toMatchObject({ status: 'mismatch' })
    expect(checkZone('Zone/A', [at('x', 'Zone/Unknown', 5), at('y', 'Other/A', 6)], (z) => (z === 'Other/A' ? 60 + 1e-10 : off(z)))).toMatchObject({
      status: 'consistent',
      by: 'offset',
      place: { place: { name: 'y' } },
    })
    expect(checkZone('Zone/A', [at('y', 'Other/A', 6)], (z) => (z === 'Other/A' ? 60 + 1e-8 : off(z)))).toMatchObject({ status: 'mismatch' })
    // The input list is not reordered in place.
    expect(list.map((n) => n.place.name)).toEqual(['p3', 'p1', 'p2', 'p5', 'p4', 'p6'])
  })

  // The zone check runs for every mode whose wall time is read on the zone's clock (QA W2A: it ran in zone-time mode only,
  // so an iṣṭakāla, a zone chart by owner ruling 13, passed a wrong zone in silence). The intake's own path: the engine's
  // resolveTime channel (`resolveChartTime`, which reads an iṣṭakāla too) for the entered zone, the gazetteer's nearest
  // places, and the same input resolved in their zones.
  it('every mode whose offset comes from the zone is checked, an iṣṭakāla as zone time (Mumbai, 21 June 2025 sunrise)', async () => {
    initEphemeris(resolve('resources/ephe'))
    expect(['zone', 'ishtakala', 'lmt', 'fixedOffset'].map((m) => readsZoneClock(m as ChartInput['timeMode']))).toEqual([true, true, false, false])
    const MUMBAI = GAZETTEER.search('Mumbai', 5).find((p) => p.name === 'Mumbai' && p.tz === 'Asia/Kolkata')
    expect(MUMBAI).toBeDefined()
    if (!MUMBAI) return
    const near = nearest(MUMBAI.lat, MUMBAI.lon)
    const ik = (tz: string): ChartInput => ({
      name: 'ik',
      timeMode: 'ishtakala',
      dateTime: { year: 2025, month: 6, day: 21, hour: 12, minute: 0, second: 0 },
      ishtakala: { vedicDayDate: { year: 2025, month: 6, day: 21 }, ghati: 54, vighati: 42 },
      place: { name: 'Mumbai', lat: MUMBAI.lat, lon: MUMBAI.lon, elevation: MUMBAI.elevation, tz },
    })
    const clock = (tz: string): ChartInput => ({ ...ik(tz), timeMode: 'zone', dateTime: { year: 2025, month: 6, day: 22, hour: 4, minute: 0, second: 0 }, ishtakala: undefined })
    const zoneOf = async (input: ChartInput): Promise<ZoneCheck | null> => {
      const res = resolveChartTime(input, DEFAULT_CALC_SETTINGS)
      const asked: string[] = []
      const c = await zoneCheckOf(input, res.offsetMinutes, near, async (z) => {
        asked.push(z)
        return resolveChartTime({ ...input, place: { ...input.place, tz: z }, offsetChoice: null }, DEFAULT_CALC_SETTINGS).offsetMinutes
      })
      if (c?.status === 'consistent' && c.by === 'zone') expect(asked).toEqual([]) // a zone kept by name asks nothing more
      return c
    }
    // The zone the place keeps: consistent, in both modes.
    for (const input of [ik('Asia/Kolkata'), clock('Asia/Kolkata')]) {
      const c = await zoneOf(input)
      expect(c).toMatchObject({ status: 'consistent', by: 'zone' })
      expect(zoneCheckBadge(c)).toEqual({ tone: 'ok', text: 'zone used by nearby places' })
    }
    // A link name with the same offset: consistent by offset, the neighbours' offsets resolved as the input is.
    expect(await zoneOf(ik('Asia/Calcutta'))).toMatchObject({ status: 'consistent', by: 'offset' })
    // A wrong zone typed: `zone not used nearby` in the iṣṭakāla as in zone time, with its callout.
    for (const input of [ik('Asia/Karachi'), clock('Asia/Karachi'), ik('Etc/GMT+5')]) {
      const c = await zoneOf(input)
      expect(c?.status, `${input.timeMode} ${input.place.tz}`).toBe('mismatch')
      expect(zoneCheckBadge(c)).toEqual({ tone: 'caution', text: 'zone not used nearby' })
      if (c) expect(zoneCheckText(c, input.place.tz)).toMatch(new RegExp(`^No place within 150 km keeps ${input.place.tz.replace('+', '\\+')}’s time: the nearest, .+, uses Asia/Kolkata\\.$`))
    }
    // Local mean time and a fixed offset read no zone: no check.
    expect(await zoneOf({ ...clock('Asia/Karachi'), timeMode: 'lmt' })).toBeNull()
    expect(await zoneOf({ ...clock('Asia/Karachi'), timeMode: 'fixedOffset', fixedOffsetMinutes: 330 })).toBeNull()
    // A neighbour's zone that does not resolve leaves its offset unknown, never a match.
    expect(await zoneCheckOf(ik('Asia/Karachi'), 300, near, () => Promise.reject(new Error('cancelled')))).toMatchObject({ status: 'mismatch' })
  })

  it('Etc zones without a POSIX-sign surprise get no note', () => {
    expect(etcZoneNote('Etc/GMT')).toBeNull()
    expect(etcZoneNote('Etc/GMT+0')).toBeNull()
    expect(etcZoneNote('Etc/GMT-0')).toBeNull()
    expect(etcZoneNote('Etc/UTC')).toBeNull()
    expect(etcZoneNote('Asia/Kolkata')).toBeNull()
    expect(etcZoneNote('Etc/GMT+12')?.offsetMinutes).toBe(-720)
  })
})

describe('duplicate names', () => {
  const summary = (id: string, name: string, wallTime: string): ChartSummary => ({ id, name, wallTime, placeName: 'Chennai', modifiedAtIso: '2026-01-01T00:00:00.000Z' })
  const LIB = [
    summary('a', 'Ānanya  RAO', '1987-08-23 04:52:00'),
    summary('b', 'ananya rao', '1990-01-01 12:00:00'),
    summary('c', 'Someone Else', '1987-08-23 04:52:00'),
    summary('d', 'Ananya Rao', '1987-08-23 05:10:00'),
  ]

  it('names compare without diacritics, case or extra spaces', () => {
    expect(nameKey('  Ānanya  RAO ')).toBe('ananya rao')
    expect(nameKey('Kr̥ṣṇa')).toBe('krsna')
  })

  it('finds same-name charts, same birth date first, except the one being edited', () => {
    const d = { year: 1987, month: 8, day: 23 }
    expect(findDuplicates('Ananya Rao', d, LIB).map((m) => [m.chart.id, m.sameDate])).toEqual([
      ['a', true],
      ['d', true],
      ['b', false],
    ])
    expect(findDuplicates('Ananya Rao', d, LIB, 'a').map((m) => m.chart.id)).toEqual(['d', 'b'])
    expect(findDuplicates('Ananya Rao', null, LIB).every((m) => !m.sameDate)).toBe(true)
    expect(findDuplicates('   ', d, LIB)).toEqual([])
    expect(findDuplicates('Nobody', d, LIB)).toEqual([])
  })

  it('says what is already saved', () => {
    const d = { year: 1987, month: 8, day: 23 }
    expect(duplicateText([])).toBe('no duplicate found')
    expect(duplicateText(findDuplicates('Ananya Rao', d, LIB))).toBe('2 saved charts have this name and birth date')
    expect(duplicateText(findDuplicates('Ananya Rao', d, LIB, 'd'))).toBe('already saved with this birth date')
    expect(duplicateText(findDuplicates('Ananya Rao', { year: 2000, month: 1, day: 1 }, LIB))).toBe('3 saved charts have this name')
    expect(duplicateText(findDuplicates('Someone else', { year: 2000, month: 1, day: 1 }, LIB))).toBe('a saved chart has this name (born 1987-08-23)')
  })
})

describe('the Resolved panel', () => {
  const warning = (code: ChartWarning['code']): ChartWarning => ({ code, severity: 'info', message: code, source: 'astro-core §4' })
  const base: TimeResolution = {
    status: 'ok',
    jdUt: 2447030.47361,
    jdTt: 2447030.47425,
    utcIso: '1987-08-22T23:22:00.000Z',
    offsetMinutes: 330,
    offsetSource: 'iana',
    deltaTSeconds: 55.6,
    candidates: [{ offsetMinutes: 330, utcIso: '1987-08-22T23:22:00.000Z', jdUt: 2447030.47361, jdTt: 2447030.47425 }],
    gap: null,
    zone: 'Asia/Kolkata',
    lmtEra: false,
    tzdataVersion: '2026a',
    jdConversion: 'utcToJd',
    historicalAlternatives: [],
    warnings: [],
  }
  const two = [
    { offsetMinutes: -240, utcIso: '2021-11-07T05:30:00.000Z', jdUt: 2459525.72917, jdTt: 2459525.72997 },
    { offsetMinutes: -300, utcIso: '2021-11-07T06:30:00.000Z', jdUt: 2459525.77083, jdTt: 2459525.77163 },
  ]
  const gap = { offsetBefore: -300, offsetAfter: -240, transitionUtcIso: '2021-03-14T07:00:00.000Z', wallBefore: '2021-03-14T02:00:00', wallAfter: '2021-03-14T03:00:00' }

  it('checks: unambiguous, in range', () => {
    expect(resolutionChecks(base)).toEqual([
      { tone: 'ok', text: 'unambiguous' },
      { tone: 'ok', text: 'in ephemeris range' },
    ])
  })

  it('checks: a wall time that occurred twice or was skipped, before and after a choice', () => {
    expect(resolutionChecks({ ...base, status: 'ambiguous', jdUt: null, candidates: two })).toEqual([
      { tone: 'caution', text: 'occurred twice: choose one', code: 'TIME_AMBIGUOUS' },
      { tone: 'ok', text: 'in ephemeris range' },
    ])
    expect(resolutionChecks({ ...base, status: 'nonexistent', jdUt: null, candidates: two, gap })[0]).toEqual({
      tone: 'caution',
      text: 'skipped by the clocks: choose one',
      code: 'TIME_NONEXISTENT',
    })
    expect(resolutionChecks({ ...base, candidates: two, offsetSource: 'iana-choice' })[0]).toEqual({ tone: 'info', text: 'clock change: chosen offset used', code: 'TIME_AMBIGUOUS' })
    expect(resolutionChecks({ ...base, candidates: two, gap, offsetSource: 'iana-choice' })[0]).toEqual({ tone: 'info', text: 'clock change: chosen offset used', code: 'TIME_NONEXISTENT' })
    // An edit that reuses its chart's saved choice says so (the Resolved panel shows that choice's instant).
    expect(resolutionChecks({ ...base, candidates: two, offsetSource: 'iana-choice' }, true)[0]).toEqual({ tone: 'info', text: 'clock change: saved choice used', code: 'TIME_AMBIGUOUS' })
    expect(resolutionChecks({ ...base, status: 'ambiguous', jdUt: null, candidates: two }, true)[0]?.text).toBe('occurred twice: choose one')
  })

  it('the zone check’s badge says what the gazetteer found, in words', () => {
    const near = nearest(DELHI.lat, DELHI.lon)
    const ok = checkZone('Asia/Kolkata', near, offsetsAt('1990-01-01T06:30:00.000Z'))
    expect(ok.status).toBe('consistent')
    expect(zoneCheckBadge(ok)).toEqual({ tone: 'ok', text: 'zone used by nearby places' })
    expect(zoneCheckBadge(check('America/New_York', DELHI.lat, DELHI.lon, '1990-01-01T06:30:00.000Z'))).toEqual({ tone: 'caution', text: 'zone not used nearby' })
    expect(zoneCheckBadge({ status: 'unchecked', reason: 'no-place-nearby' })).toBeNull()
    expect(zoneCheckBadge(null)).toBeNull()
  })

  it('checks: the ephemeris range at its ends, and no instant at all', () => {
    const range = (jdUt: number | null, candidates = base.candidates): string[] => resolutionChecks({ ...base, jdUt, candidates }).map((c) => c.text)
    expect(range(JD_UT_MIN)).toContain('in ephemeris range')
    expect(range(JD_UT_MAX)).toContain('in ephemeris range')
    expect(range(JD_UT_MIN - 1e-6)).toContain('outside ephemeris range')
    expect(range(JD_UT_MAX + 1e-6)).toContain('outside ephemeris range')
    expect(resolutionChecks({ ...base, jdUt: JD_UT_MAX + 1 })[1]).toEqual({ tone: 'caution', text: 'outside ephemeris range' })
    expect(range(null, [])).toEqual(['unambiguous'])
  })

  // The zone-history row used to say `before 1970` for every name; ZR-2's bound is 1996-03-31 for WET and 1980-09-28 for
  // EET (astro-core §4.7, fix round 4), and a notice that offers an offset is a warning, so the row follows the notice.
  it('checks: local mean time era, zone history before its bound, Indian clocks', () => {
    const historical = (severity: ChartWarning['severity'], since: string): ChartWarning => ({
      ...warning('TIME_HISTORICAL_ZONE'),
      severity,
      message: `Before ${since} the runtime's tz data (tzdata 2026a, ICU) gives WET the history of Europe/Lisbon.`,
    })
    const r = resolutionChecks({ ...base, lmtEra: true, warnings: [historical('info', '1970'), warning('TIME_INDIA_HISTORICAL')] })
    expect(r.slice(2)).toEqual([
      { tone: 'info', text: 'local mean time era' },
      { tone: 'info', text: 'zone history before 1970', code: 'TIME_HISTORICAL_ZONE' },
      { tone: 'caution', text: 'several Indian clocks in use', code: 'TIME_INDIA_HISTORICAL' },
    ])
    expect(resolutionChecks({ ...base, warnings: [historical('warning', '1996-03-31')] })[2]).toEqual({
      tone: 'caution',
      text: 'zone history before 1996-03-31: check the birth record',
      code: 'TIME_HISTORICAL_ZONE',
    })
    // `data.since`, where the engine gives it, is read before the message; a notice that names no period says so.
    expect(historicalZoneSince({ ...historical('info', '1970'), data: { since: '1980-09-28' } })).toBe('1980-09-28')
    expect(resolutionChecks({ ...base, warnings: [warning('TIME_HISTORICAL_ZONE')] })[2]?.text).toBe('zone history differs')
  })

  // The engine's own records for E4b's external vectors (zdump of TZ-MAIN and TZ-BZ; LM-10 territories), formatted.
  describe('E4b vectors through resolveTime', () => {
    initEphemeris(resolve('resources/ephe')) // the civil-date range check reads the ephemeris range
    const E4B = (JSON.parse(readFileSync(resolve('test/fixtures/external/E4b.json'), 'utf8')) as { vectors: E4bVector[] }).vectors
    const run = (id: string): { v: E4bVector; res: TimeResolution; rows: ResolvedCheck[] } => {
      const v = E4B.find((x) => x.id === id)
      if (v === undefined) throw new Error(`no ${id} in E4b.json`)
      const [d = '', t = ''] = v.input.dateTime.split('T')
      const [year = 0, month = 0, day = 0] = d.split('-').map(Number)
      const [hour = 0, minute = 0, second = 0] = t.split(':').map(Number)
      const input: ChartInput = { name: id, timeMode: 'zone', dateTime: { year, month, day, hour, minute, second }, place: { ...v.input.place, elevation: 0 } }
      const res = resolveTime(input, DEFAULT_CALC_SETTINGS)
      expect(res.warnings.map((w) => w.code)).toEqual(v.expected.warningCodes) // the record is the vector's
      return { v, res, rows: resolutionChecks(res) }
    }
    const row = (rows: readonly ResolvedCheck[], code: string): ResolvedCheck | undefined => rows.find((c) => c.code === code)

    it('E4b-ZR2-27: WET in 1975 (Lisbon’s CET in the runtime, WET +0:00 offered) is a caution before 1996-03-31', () => {
      const { v, res, rows } = run('E4b-ZR2-27')
      expect(v.expected.severity?.['TIME_HISTORICAL_ZONE']).toBe('warning')
      expect(res.warnings[0]?.severity).toBe('warning')
      expect(row(rows, 'TIME_HISTORICAL_ZONE')).toEqual({ tone: 'caution', text: 'zone history before 1996-03-31: check the birth record', code: 'TIME_HISTORICAL_ZONE' })
      expect(rows.map((c) => c.text).join(' ')).not.toContain('1970')
    })

    it('E4b-ZR2-29: EET in 1975 is before 1980-09-28; E4b-ZR2-22: EST in 1950 (nothing offered) is an info before 1970', () => {
      expect(row(run('E4b-ZR2-29').rows, 'TIME_HISTORICAL_ZONE')).toEqual({ tone: 'caution', text: 'zone history before 1980-09-28: check the birth record', code: 'TIME_HISTORICAL_ZONE' })
      expect(row(run('E4b-ZR2-22').rows, 'TIME_HISTORICAL_ZONE')).toEqual({ tone: 'info', text: 'zone history before 1970', code: 'TIME_HISTORICAL_ZONE' })
    })

    it('E4b-ZR6-01: a legacy three-letter id says which zone it was read as', () => {
      expect(row(run('E4b-ZR6-01').rows, 'TIME_LEGACY_ZONE_ID')).toEqual({ tone: 'caution', text: 'legacy zone id, read as Pacific/Auckland', code: 'TIME_LEGACY_ZONE_ID' })
    })

    // The check named neither the clock nor the territory (`territory’s legal time used`), and the Zone row showed a bare
    // `UTC−00:25:21`: a practitioner could not see that Dublin Mean Time was applied without hovering. The names are
    // tzdb's for the legal clocks (Europe/Dublin: DMT −0:25:21, IST +0:34:39 in 1916; Europe/Berlin: CET, CEST).
    it('LM-10: the territory’s legal time used (E4b-LM10-07), offered (E4b-LM10-22), or not the clock there (E4b-LM10-02)', () => {
      expect(row(run('E4b-LM10-07').rows, 'TIME_TERRITORY_LEGAL_TIME')).toEqual({ tone: 'info', text: 'Dublin Mean Time used (Ireland’s legal time)', code: 'TIME_TERRITORY_LEGAL_TIME' })
      expect(row(run('E4b-LM10-22').rows, 'TIME_TERRITORY_LEGAL_TIME')).toEqual({ tone: 'caution', text: 'territory’s time: check the birth record', code: 'TIME_TERRITORY_LEGAL_TIME' })
      const metz = run('E4b-LM10-02').rows
      expect(metz.map((c) => c.text)).toEqual(['unambiguous', 'in ephemeris range', 'local mean time era', 'territory’s clock history'])
    })

    it('LM-10: the legal clock applied is named in the check and, for the birth, as the clock (DMT, CET, CEST)', () => {
      const belfast = run('E4b-LM10-07').res
      expect(territoryClock(belfast)).toEqual({ abbr: 'DMT', name: 'Dublin Mean Time', legal: 'Ireland’s legal time' })
      const strasbourg = run('E4b-LM10-01')
      expect(row(strasbourg.rows, 'TIME_TERRITORY_LEGAL_TIME')?.text).toBe('German time used (Alsace-Moselle’s legal time)')
      expect(territoryClock(strasbourg.res)?.abbr).toBe('CET')
      const summer = run('E4b-LM10-04')
      expect(row(summer.rows, 'TIME_TERRITORY_LEGAL_TIME')?.text).toBe('German summer time used (Alsace-Moselle’s legal time)')
      expect(territoryClock(summer.res)?.abbr).toBe('CEST')
      // A wall time still to choose has no offset yet: the check names the territory's legal time, and no clock is named.
      const gap = run('E4b-LM10-26')
      expect(row(gap.rows, 'TIME_TERRITORY_LEGAL_TIME')?.text).toBe('Alsace-Moselle’s legal time used')
      expect(territoryClock(gap.res)).toBeNull()
      // Off the legal clock (Metz 1892 on its own mean time) nothing is named.
      expect(territoryClock(run('E4b-LM10-02').res)).toBeNull()
    })

    it('LM-10: Irish summer time of 1916 is IST, +0:34:39 (tzdb Europe/Dublin: "-0:25:21 1:00 IST 1916 Oct 1 2:00s")', () => {
      const input: ChartInput = { name: 'Belfast 1916', timeMode: 'zone', dateTime: { year: 1916, month: 7, day: 1, hour: 12, minute: 0, second: 0 }, place: { name: 'Belfast', lat: 54.59682, lon: -5.92541, elevation: 0, tz: 'Europe/London' } }
      const res = resolveTime(input, DEFAULT_CALC_SETTINGS)
      expect(Math.round((res.offsetMinutes ?? NaN) * 60)).toBe(34 * 60 + 39)
      expect(territoryClock(res)).toEqual({ abbr: 'IST', name: 'Irish summer time', legal: 'Ireland’s legal time' })
      expect(resolutionChecks(res).find((c) => c.code === 'TIME_TERRITORY_LEGAL_TIME')?.text).toBe('Irish summer time used (Ireland’s legal time)')
    })

    // The resolution dialog said "In Europe/Paris the clock jumped forward from 1916-04-30 23:00:00 to 1916-05-01
    // 00:00:00" for Strasbourg, where Paris did not change (France's summer time began on 1916-06-14) and German summer
    // time began (the engine's own message: "the clocks of Europe/Paris did not change then, and in Alsace-Moselle the
    // clocks went from German time (+1:00) to German time (+2:00)"); and "In Europe/London" for Belfast beside Dublin
    // time's readings, which London never kept. The clock change is the territory's, and each reading is named.
    it('LM-10: a wall time to choose on a territory’s legal clock names the territory, its legal time and each reading’s clock', () => {
      const CEST = { abbr: 'CEST', name: 'German summer time' }
      const CET = { abbr: 'CET', name: 'German time' }
      const IST = { abbr: 'IST', name: 'Irish summer time' }
      const DMT = { abbr: 'DMT', name: 'Dublin Mean Time' }
      const gap = run('E4b-LM10-26').res // Strasbourg 1916-04-30 23:30: German summer time began
      expect(gap.status).toBe('nonexistent')
      expect(gap.candidates.map((c) => c.offsetMinutes)).toEqual([120, 60])
      expect(territoryClockChange(gap)).toEqual({ name: 'Alsace-Moselle', time: 'German time', clocks: [CEST, CET] })
      const fold = run('E4b-LM10-28').res // Strasbourg 1916-10-01 00:30: German summer time ended
      expect(fold.status).toBe('ambiguous')
      expect(territoryClockChange(fold)).toEqual({ name: 'Alsace-Moselle', time: 'German time', clocks: [CEST, CET] })
      const dublinGap = run('E4b-LM10-25').res // Belfast 1916-05-21 02:30: Irish summer time began
      expect(dublinGap.candidates.map((c) => c.offsetMinutes)).toEqual([34.65, -25.35])
      expect(territoryClockChange(dublinGap)).toEqual({ name: 'Ireland', time: 'Dublin time', clocks: [IST, DMT] })
      // Belfast 1916-10-01 02:30: Irish summer time ended on Greenwich Mean Time (Time (Ireland) Act 1916), which the
      // engine reads as Dublin time past the period's end ("occurred twice in Dublin time, at +00:34:39 and then at +00:00",
      // LM-8 `F` with two-digit hours since 2026-12-09).
      const dublinFold = run('E4b-LM10-21').res
      expect(dublinFold.candidates.map((c) => c.offsetMinutes)).toEqual([34.65, 0])
      expect(territoryClockChange(dublinFold)).toEqual({ name: 'Ireland', time: 'Dublin time', clocks: [IST, { abbr: 'GMT', name: 'Greenwich Mean Time' }] })
      // The territory's first legal day began on a jump from the birthplace's own mean time (ruling 8: 00:00 LMT on
      // 1893-04-01): the territory is named, its legal time is not (only one reading is on it), and the other reading is
      // the birthplace's mean time (+0:30:59).
      const place = { name: 'Strasbourg', lat: 48.58392, lon: 7.74553, elevation: 0, tz: 'Europe/Paris' }
      const first = resolveTime({ name: 'Strasbourg 1893', timeMode: 'zone', dateTime: { year: 1893, month: 4, day: 1, hour: 0, minute: 15, second: 0 }, place }, DEFAULT_CALC_SETTINGS)
      expect(first.status).toBe('nonexistent')
      expect(first.gap?.wallBefore).toBe('1893-04-01T00:00:00')
      expect(first.gap?.wallAfter).toBe('1893-04-01T00:29:01')
      expect(territoryClockChange(first)).toEqual({ name: 'Alsace-Moselle', time: null, clocks: [CET, { abbr: 'LMT', name: 'local mean time' }] })
      // Not the territory's clock: a reading offered in the border band (E4b-LM10-22) and a zone's own gap say the zone.
      expect(territoryClockChange(run('E4b-LM10-22').res)).toBeNull()
      const ny = resolveTime(
        { name: 'New York 2021', timeMode: 'zone', dateTime: { year: 2021, month: 3, day: 14, hour: 2, minute: 30, second: 0 }, place: { name: 'New York', lat: 40.71427, lon: -74.00597, elevation: 0, tz: 'America/New_York' } },
        DEFAULT_CALC_SETTINGS,
      )
      expect(ny.status).toBe('nonexistent')
      expect(territoryClockChange(ny)).toBeNull()
    })

    it('LM-10: an iṣṭakāla whose sunrise alone is on the legal clock says so, and names no clock for the birth', () => {
      const w: ChartWarning = {
        code: 'TIME_TERRITORY_LEGAL_TIME',
        severity: 'info',
        message: 'Alsace-Moselle was part of the German Empire …: the iṣṭakāla gives the sunrise on German time (UTC+1:00) and the birth on France’s time (UTC+0:00).',
        source: 'astro-core §4.4',
        data: { territory: 'ALSACE-MOSELLE', position: 'inside', offsetMinutes: 0, legalApplied: true, zoneOffsetMinutes: 0, sunriseOffsetMinutes: 60, legalAtSunrise: true, legalAtBirth: false },
      }
      const res = { ...base, offsetMinutes: 0, warnings: [w] }
      expect(resolutionChecks(res).find((c) => c.code === w.code)?.text).toBe('German time used at sunrise (Alsace-Moselle’s legal time)')
      expect(territoryClock(res)).toBeNull()
    })
  })

  it('zone rules source', () => {
    expect(zoneRulesText(undefined)).toBeNull()
    expect(zoneRulesText({ source: 'runtime-icu', version: '2026a' })).toBe('tzdata 2026a (ICU)')
    expect(zoneRulesText({ source: 'runtime-icu', version: 'unknown' })).toBe('tzdata (ICU, version unknown)')
  })

  it('UTC day relative to the civil date (DESIGN: Chennai 04:52 IST is 23:22 UTC the previous day)', () => {
    const d = { year: 1987, month: 8, day: 23 }
    expect(utcDayShift(d, '1987-08-22T23:22:00.000Z')).toBe(-1)
    expect(utcDayShift(d, '1987-08-23T00:00:00.000Z')).toBe(0)
    expect(utcDayShift({ year: 1989, month: 12, day: 31 }, '1990-01-01T04:00:00.000Z')).toBe(1) // across a year
    expect(utcDayShift({ year: 2000, month: 3, day: 1 }, '2000-02-29T20:00:00.000Z')).toBe(-1) // across a leap day
    expect(utcDayShift(d, 'not a date')).toBe(0)
    expect(dayShiftText(-1)).toBe('previous day')
    expect(dayShiftText(1)).toBe('next day')
    expect(dayShiftText(0)).toBeNull()
    // An iṣṭakāla's Date field is the date of its sunrise: the word names the civil date it is measured from (QA W2A:
    // Mumbai 04:00 IST on 22 June, counted from the sunrise of 21 June, read "previous day" beside "2025-06-21").
    expect(dayShiftText(-1, 'Sun 22 Jun')).toBe('the day before the civil date, Sun 22 Jun')
    expect(dayShiftText(1, 'Sun 22 Jun')).toBe('the day after the civil date, Sun 22 Jun')
    expect(dayShiftText(0, 'Sun 22 Jun')).toBeNull()
  })

  // Offsets go to the nearest second, as astro-core §4.4 LM-8 `F(m)`, the engine's messages and the chart header's
  // formatOffset write them. They were truncated, like angles, until the detail QA found the LMT row contradicting both
  // the engine and itself: Strasbourg's +0:30:58.93 read `+00:30:58` beside the engine's "+0:30:59", and `+00:30:58`
  // with `29m 01s behind CET` adds up to 59:59. Chennai's mean time, 5:21:06.80, was `+05:21:06`.
  it('offsets to the nearest second, U+2212 minus', () => {
    expect(offsetLabel(80.27833 * 4)).toBe('+05:21:07') // Chennai's mean time, 5:21:06.80
    expect(offsetLabel(7.74553 * 4)).toBe('+00:30:59') // Strasbourg's, 0:30:58.93
    expect(offsetLabel(353 + 1 / 3)).toBe('+05:53:20') // Calcutta time (353.333… × 60 = 21199.999… s in floating point)
    expect(offsetLabel(-74.00597 * 4)).toBe('−04:56:01') // New York's, −4:56:01.43
    expect(offsetLabel(-281.1225)).toBe('−04:41:07')
    expect(offsetLabel(330)).toBe('+05:30')
    expect(offsetLabel(330, true)).toBe('UTC+05:30')
    expect(offsetLabel(-300, true)).toBe('UTC−05:00')
    expect(offsetLabel(0)).toBe('+00:00')
    expect(offsetLabel(-1e-9)).toBe('+00:00')
    expect(offsetLabel(-0.5)).toBe('−00:00:30')
    expect(offsetLabel(840)).toBe('+14:00')
  })

  // The gap is a span, written as every span on the sheet and in the banners (astro-core §1.4.8 `span`: each figure
  // bound to its unit by a no-break space, zero parts omitted). DESIGN wrote `8m 53s`, which put a second grammar beside
  // the strip's `2 min 33 s` on one sheet (QA W2A).
  it('how far local mean time is from the zone’s clock (DESIGN: 8 min 53 s behind IST)', () => {
    expect(offsetGapText(80.27847 * 4, 330, 'IST')).toBe('8\u00a0min 53\u00a0s behind IST')
    expect(offsetGapText(75.98675 * 4, 480, 'CST')).toBe('2\u00a0h 56\u00a0min 3\u00a0s behind CST')
    expect(offsetGapText(340, 330, 'IST')).toBe('10\u00a0min ahead of IST')
    expect(offsetGapText(329.5, 330, 'IST')).toBe('30\u00a0s behind IST')
    expect(offsetGapText(-150, -180, 'ART')).toBe('30\u00a0min ahead of ART')
    expect(offsetGapText(330, 330, 'IST')).toBe('same as IST')
    expect(offsetGapText(330 - 1e-9, 330, 'IST')).toBe('same as IST')
    expect(offsetGapText(7.74553 * 4, 60, 'CET')).toBe('29\u00a0min 1\u00a0s behind CET') // Strasbourg 1900, beside `+00:30:59`
    expect(offsetGapText(-74.00597 * 4, -300, 'EST')).toBe('3\u00a0min 59\u00a0s ahead of EST') // New York, beside `−04:56:01`
    expect(offsetGapText(0, 60, 'CET')).toBe('1\u00a0h behind CET')
    expect(offsetGapText(0, 60 + 1 / 60, 'Z')).toBe('1\u00a0h 1\u00a0s behind Z')
  })

  /** Signed seconds of an `offsetLabel` (`+05:21:07`, `UTC−04:56:01`). */
  const labelSec = (s: string): number => {
    const m = /^(?:UTC)?([+−])(\d\d):(\d\d)(?::(\d\d))?$/.exec(s)
    if (!m) throw new Error(`not an offset label: ${s}`)
    return (m[1] === '−' ? -1 : 1) * (Number(m[2]) * 3600 + Number(m[3]) * 60 + Number(m[4] ?? 0))
  }
  /** Signed seconds the zone's clock is ahead of local mean time, from an `offsetGapText`. */
  const gapSec = (s: string): number => {
    if (s.startsWith('same as ')) return 0
    // the span grammar (`2 h 56 min 3 s`, zero parts omitted, each figure and unit joined by a no-break space)
    const m = /^(?:(\d+)\u00a0h)? ?(?:(\d+)\u00a0min)? ?(?:(\d+)\u00a0s)? (behind|ahead of) \S+$/.exec(s)
    if (!m || (m[1] ?? m[2] ?? m[3]) === undefined) throw new Error(`not a gap: ${s}`)
    return (m[4] === 'behind' ? 1 : -1) * (Number(m[1] ?? 0) * 3600 + Number(m[2] ?? 0) * 60 + Number(m[3] ?? 0))
  }

  /** Longitudes from −180° to 180° in steps of √2/100° (3.39 s of mean time: the seconds' fractions fill [0, 1) and never sit on ½). */
  const LONGITUDES = Array.from({ length: Math.floor(36000 / Math.SQRT2) + 1 }, (_, k) => -180 + (k * Math.SQRT2) / 100)

  it('the LMT row adds up: its offset and its gap make the zone’s offset, for every longitude', () => {
    // On the 15-minute zones either side of the longitude's mean time, IST, Nepal's +5:45, Chatham's +12:45 and −9:30.
    const wrong: string[] = []
    for (const lon of LONGITUDES) {
      const lmt = lon * 4
      for (const zone of [Math.floor(lmt / 15) * 15, Math.ceil(lmt / 15) * 15, 330, 345, 765, -570]) {
        const at = offsetLabel(lmt)
        const gap = offsetGapText(lmt, zone, 'Z')
        if (labelSec(at) + gapSec(gap) !== zone * 60) wrong.push(`${lon}° on ${zone} min: ${at} ${gap}`)
      }
    }
    expect(LONGITUDES.length).toBeGreaterThan(25_000)
    expect(wrong.slice(0, 5)).toEqual([])
  })

  it('an offset reads as the chart header and the engine write it', () => {
    // The chart header's formatOffset (model/time), on every LMT offset a longitude gives and on whole-minute zones.
    const differ: string[] = []
    for (const lon of LONGITUDES) {
      if (Math.abs(lon * 240) < 0.5) continue // within half a second of Greenwich: formatOffset writes `UTC−00:00` for −0
      if (offsetLabel(lon * 4, true) !== formatOffset(lon * 4)) differ.push(`${lon}°: ${offsetLabel(lon * 4, true)} vs ${formatOffset(lon * 4)}`)
    }
    expect(differ.slice(0, 5)).toEqual([])
    for (const m of [0, 330, 345, -210, -570, 765, 840, 34.65, -25.35, 353 + 1 / 3]) expect(offsetLabel(m, true)).toBe(formatOffset(m))
    // The engine's message for the same chart (astro-core §4.4 LM-8 `F(m)`, `+00:30:59`; two-digit hours since 2026-12-09,
    // the header's form): Strasbourg 1900-06-01 12:00 on
    // German time (owner ruling 3), whose record offers the birthplace's mean time as a fixed offset. The Resolved panel's
    // LMT row reads that offset from the record's `birthplaceLmtMinutes`; it and the message give the same second.
    initEphemeris(resolve('resources/ephe'))
    const place = { name: 'Strasbourg', lat: 48.58392, lon: 7.74553, elevation: 0, tz: 'Europe/Paris' }
    const res = resolveTime({ name: 'Strasbourg 1900', timeMode: 'zone', dateTime: { year: 1900, month: 6, day: 1, hour: 12, minute: 0, second: 0 }, place }, DEFAULT_CALC_SETTINGS)
    const w = res.warnings.find((x) => x.code === 'TIME_TERRITORY_LEGAL_TIME')
    const lmt = w?.data?.['birthplaceLmtMinutes']
    expect(typeof lmt).toBe('number')
    const said = /enter the birthplace's ([+−])(\d+):(\d\d)(?::(\d\d))? as a fixed offset/.exec(w?.message ?? '')
    expect(said?.[0]).toBe("enter the birthplace's +00:30:59 as a fixed offset")
    expect(offsetLabel(lmt as number)).toBe('+00:30:59')
    expect(labelSec(offsetLabel(lmt as number))).toBe(Number(said?.[2]) * 3600 + Number(said?.[3]) * 60 + Number(said?.[4] ?? 0))
    expect(offsetGapText(lmt as number, res.offsetMinutes ?? NaN, 'CET')).toBe('29\u00a0min 1\u00a0s behind CET')
  })

  it('the civil date: the iṣṭakāla echo, else the entered date', () => {
    const input = { dateTime: { year: 1961, month: 5, day: 27, hour: 12, minute: 0, second: 0 } }
    expect(civilDateOf(input, {})).toEqual({ year: 1961, month: 5, day: 27 })
    const ishtakala = {
      input: { vedicDayDate: { year: 1961, month: 5, day: 27 }, ghati: 52, vighati: 11.25 },
      ghatiUnit: 'mean24min' as const,
      sunriseDefinition: 'hinduGeometric' as const,
      sunriseJdUt: 2437446.5,
      nextSunriseJdUt: 2437447.5,
      wall: { year: 1961, month: 5, day: 28, hour: 3, minute: 11, second: 48 },
    }
    expect(civilDateOf(input, { ishtakala })).toEqual({ year: 1961, month: 5, day: 28 })
  })
})

// SCOPE C164 (detail-QA r2-2): with the birth time unknown, the Resolved panel printed the noon resolution's offset, zone
// name and LMT gap as known, on a date whose clock changes. US daylight time in 2021 (15 U.S.C. §260a; tzdb
// northamerica, rule US 2007 onwards): it ended on Sunday 7 November at 02:00 EDT, the clocks going back to 01:00 EST,
// and began on Sunday 14 March at 02:00 EST, the clocks going on to 03:00 EDT. So New York's 2021-11-07 ran 25 h, from
// 00:00 EDT (UTC−04:00) to 24:00 EST (UTC−05:00), and 2021-03-14 ran 23 h, from 00:00 EST to 24:00 EDT; 2021-11-08 was
// 24 h on EST. Local mean time at the gazetteer's New York (74.00597° W) is −74.00597 × 4 min = −4:56:01.43 (derived),
// 56 min 1.43 s behind EDT and 3 min 58.57 s ahead of EST, written to the nearest second as `offsetLabel` writes both.
describe('an unknown birth time on a date the clocks change (SCOPE C164)', () => {
  initEphemeris(resolve('resources/ephe'))
  const NY: Place = { name: 'New York', lat: 40.71427, lon: -74.00597, elevation: 10, tz: 'America/New_York', countryCode: 'US' }
  const at = (place: Place, date: readonly [number, number, number], hour: number, minute: number, second: number): ChartInput => ({
    name: 'C164',
    timeMode: 'zone',
    offsetChoice: null,
    place,
    dateTime: { year: date[0], month: date[1], day: date[2], hour, minute, second },
  })
  /**
   * The Resolved panel's reading of a date with the time unknown, asked as the sheet's preview asks it (BirthForm
   * `useLive`): the working record, the date's 00:00:00 and 23:59:59 as clock times, local mean time; each end named by
   * `zoneAbbr` at its instant, in the chart's zone, as the time echo names its clock.
   */
  const read = (place: Place, date: readonly [number, number, number]) => {
    const noon = resolveChartTime({ ...at(place, date, 12, 0, 0), timeKnown: false }, DEFAULT_CALC_SETTINGS)
    const first = dayEnd(resolveChartTime(at(place, date, 0, 0, 0), DEFAULT_CALC_SETTINGS), 'first')
    const last = dayEnd(resolveChartTime(at(place, date, 23, 59, 59), DEFAULT_CALC_SETTINGS), 'last')
    const lmt = resolveChartTime({ ...at(place, date, 12, 0, 0), timeMode: 'lmt', timeKnown: false }, DEFAULT_CALC_SETTINGS).offsetMinutes
    const change = dayClockChange(noon, first, last)
    const zone = chartZone(at(place, date, 12, 0, 0), noon)
    const name = (e: DayEnd | null): string | null => (e === null ? null : zoneAbbr(e.jdUt, zone, place.countryCode, e.offsetMinutes))
    return { noon, first, last, lmt, change, texts: change && dayClockTexts(change, [name(change.first), name(change.last)], lmt) }
  }

  it('New York 2021-11-07 (25 h): EDT then EST, titled with the engine’s sentence; the LMT gap against each', () => {
    const r = read(NY, [2021, 11, 7])
    expect(r.noon.offsetMinutes).toBe(-300) // the working moment's offset, the one the rows printed as known
    expect([r.first?.offsetMinutes, r.last?.offsetMinutes]).toEqual([-240, -300])
    expect(r.change?.sentence).toBe('The civil day 2021-11-07 lasted 25 h 0 min at this place (clock change).')
    expect(dayClockTitle(r.change!)).toBe('The birth time is unknown: the clock’s offset changes over the birth date. The civil day 2021-11-07 lasted 25 h 0 min at this place (clock change).')
    expect(offsetLabel(r.lmt!)).toBe('−04:56:01')
    expect(r.texts).toEqual({ clocks: ['UTC−04:00 EDT', 'UTC−05:00 EST'], gaps: ['56\u00a0min 1\u00a0s behind EDT', '3\u00a0min 59\u00a0s ahead of EST'] })
  })

  it('New York 2021-03-14 (23 h): EST then EDT', () => {
    const r = read(NY, [2021, 3, 14])
    expect(r.noon.offsetMinutes).toBe(-240)
    expect([r.first?.offsetMinutes, r.last?.offsetMinutes]).toEqual([-300, -240])
    expect(r.change?.sentence).toBe('The civil day 2021-03-14 lasted 23 h 0 min at this place (clock change).')
    expect(r.texts).toEqual({ clocks: ['UTC−05:00 EST', 'UTC−04:00 EDT'], gaps: ['3\u00a0min 59\u00a0s ahead of EST', '56\u00a0min 1\u00a0s behind EDT'] })
  })

  it('a date on one offset is plain: New York 2021-11-08, and a known time on a changing date', () => {
    const r = read(NY, [2021, 11, 8])
    expect([r.first?.offsetMinutes, r.last?.offsetMinutes, r.noon.offsetMinutes]).toEqual([-300, -300, -300])
    expect(r.change).toBeNull()
    // a known time has no TIME_UNKNOWN record: its offset is the birth's
    const known = resolveChartTime(at(NY, [2021, 11, 7], 9, 0, 0), DEFAULT_CALC_SETTINGS)
    const fall = read(NY, [2021, 11, 7])
    expect(dayClockChange(known, fall.first, fall.last)).toBeNull()
  })

  // tzdb southamerica, Brazil 2018 (Decree 9.242/2017): daylight time began on Sunday 4 November at 00:00, the clocks
  // going on to 01:00. São Paulo's 2018-11-04 ran from 01:00 to 24:00, 23 h, all on UTC−02:00: one offset, plain,
  // though the engine says the day lasted 23 h.
  it('a jump at midnight leaves a 23 h date on one offset: São Paulo 2018-11-04 is plain', () => {
    const SP: Place = { name: 'São Paulo', lat: -23.5475, lon: -46.63611, elevation: 760, tz: 'America/Sao_Paulo', countryCode: 'BR' }
    const r = read(SP, [2018, 11, 4])
    const w = r.noon.warnings.find((x) => x.code === 'TIME_UNKNOWN')
    expect(w?.data?.['windowSeconds']).toBe(23 * 3600)
    expect([r.first?.offsetMinutes, r.last?.offsetMinutes]).toEqual([-120, -120])
    expect(r.change).toBeNull()
  })

  it('the ends: one reading, the earlier or the later of two, the side of a jump; the day’s length without them', () => {
    const one = { status: 'ok' as const, offsetMinutes: -300, jdUt: 2459525.5, candidates: [], gap: null }
    expect(dayEnd(one, 'first')).toEqual({ offsetMinutes: -300, jdUt: 2459525.5 })
    const two = [
      { offsetMinutes: -240, utcIso: '2021-11-07T05:30:00.000Z', jdUt: 2459525.72917, jdTt: 2459525.72997 },
      { offsetMinutes: -300, utcIso: '2021-11-07T06:30:00.000Z', jdUt: 2459525.77083, jdTt: 2459525.77163 },
    ]
    const fold = { status: 'ambiguous' as const, offsetMinutes: null, jdUt: null, candidates: two, gap: null }
    expect(dayEnd(fold, 'first')).toEqual({ offsetMinutes: -240, jdUt: 2459525.72917 })
    expect(dayEnd(fold, 'last')).toEqual({ offsetMinutes: -300, jdUt: 2459525.77083 })
    const gap = { offsetBefore: -180, offsetAfter: -120, transitionUtcIso: '2018-11-04T03:00:00.000Z', wallBefore: '2018-11-04T00:00:00', wallAfter: '2018-11-04T01:00:00' }
    const jump = { status: 'nonexistent' as const, offsetMinutes: null, jdUt: null, candidates: [], gap }
    expect(dayEnd(jump, 'first')).toEqual({ offsetMinutes: -120, jdUt: msToJd(Date.parse('2018-11-04T03:00:00.000Z')) })
    expect(dayEnd(jump, 'last')).toEqual({ offsetMinutes: -180, jdUt: msToJd(Date.parse('2018-11-04T02:59:59.000Z')) })
    expect(dayEnd({ ...fold, candidates: [] }, 'first')).toBeNull()
    // without the ends the day's length decides, and the rows name no offset (`dayClockTexts` null)
    const rec = { warnings: [{ code: 'TIME_UNKNOWN' as const, severity: 'warning' as const, message: 'The civil day 2021-11-07 lasted 25 h 0 min at this place (clock change).', source: 'unknown-time UT-9', data: { windowSeconds: 90000 } }] }
    const blind = dayClockChange(rec, null, null)
    expect(blind).toEqual({ first: null, last: null, sentence: 'The civil day 2021-11-07 lasted 25 h 0 min at this place (clock change).' })
    expect(dayClockTexts(blind!, [null, null], -296)).toBeNull()
    expect(dayClockChange({ warnings: [{ ...rec.warnings[0]!, data: { windowSeconds: 86400 } }] }, null, null)).toBeNull()
    // an end the zone gives no name is its offset alone, in the Zone row and in the LMT gap
    expect(dayClockTexts({ first: { offsetMinutes: -275.52, jdUt: 0 }, last: { offsetMinutes: -300, jdUt: 0 }, sentence: null }, [null, 'EST'], -300)).toEqual({
      clocks: ['UTC−04:35:31', 'UTC−05:00 EST'],
      gaps: ['24\u00a0min 29\u00a0s behind −04:35:31', 'same as EST'],
    })
  })
})
