/**
 * The polar notes in a practitioner's words (engine cohesion pass, 2026-12-09):
 * - panchanga §7: the birth chart's SUNRISE_POLAR says what is not computed and then the cause, in the form and with the
 *   `data.missing` of the chart's other polar notes (jaimini-misc §8.7, §9.4, strength §B3.0), so the banner that states
 *   the shared cause once can drop it from each note; its list uses the names of §15.0.2's table (Wave 2A engine pass);
 * - panchanga §7, §16.2 (Wave 2A engine pass, 2026-12-09): the day record of a day that is not ordinary, the record the
 *   `dayPanchanga` channel serves, is the §16.1 record from the divisions: each item is null exactly when its events are
 *   missing (astro-core §6.4.3: the vāra needs only the sunrise, the day parts the sunrise and the sunset), and its one
 *   SUNRISE_POLAR is §15.0.2's, which names only what is missing. Before, it nulled every sunrise-dependent item and
 *   said all of them were not computed;
 * - no engine message says "undefined", a developer's word (the e2e developer-string check), over a sweep of charts at
 *   polar and ordinary places under the settings that reach the polar and fallback messages.
 *
 * External vectors: timeanddate.com, Tromsø: polar night 2026-11-27 … 2027-01-15 (no sunrise on 2026-12-07), and the
 * POL-TRO-2025-11-26 / -11-27 vectors of panchanga §15.0.2 (the last sunrise before the polar night, then none, under
 * `upperLimbRefracted`). New Delhi has a sunrise on every date. Hand-worked: 2025-11-22 is a Saturday (the civil
 * calendar), so its vāra is 6 and its kālas, horās and choghaḍiyā follow Saturday's rows of §15.1, §15.4, §15.5.
 */
import { beforeAll, describe, expect, it } from 'vitest'
import type { CalcSettings, ChartInput, ChartWarning, Place } from '@shared/types'
import { initEphemeris } from '@engine/ephemeris'
import { computeChart } from '@engine/index'
import { dayPanchanga } from '@engine/panchanga'
import { dayPanchangaFull } from '@engine/panchangaPeriods'
import { mergeCalcSettings } from '@engine/settings'
import { CHANNEL_HANDLERS, NEVER_ABORTED } from '../../src/engine-host/channels'
import { DELHI, EPHE, H, TROMSO, U } from './helpers'

beforeAll(() => initEphemeris(EPHE))

const birth = (place: Place, y: number, mo: number, d: number, h: number, mi = 0): ChartInput => ({
  name: place.name,
  dateTime: { year: y, month: mo, day: d, hour: h, minute: mi, second: 0 },
  place,
  timeMode: 'zone',
})
const polar = (ws: readonly ChartWarning[]): ChartWarning[] => ws.filter((w) => w.code === 'SUNRISE_POLAR')

describe('panchanga §7: the polar note', () => {
  it('Tromsø 2026-12-07 12:00 (polar night): what is not computed, then the cause, as the sibling notes say it', () => {
    const c = computeChart(birth(TROMSO, 2026, 12, 7, 12), H)
    const notes = polar(c.warnings)
    const p = notes.find((w) => w.source === 'panchanga §7; astro-core §6.2')
    expect(p).toEqual({
      code: 'SUNRISE_POLAR',
      severity: 'warning',
      message: 'The vāra, the values at sunrise, the kṣaya/vṛddhi tags, the kālas, horās, Choghaḍiyā and Abhijit are not computed: this Vedic day has no sunrise at this place.',
      source: 'panchanga §7; astro-core §6.2',
      data: { missing: 'sunrise' },
    })
    // every polar note of the chart states the same cause in the same words, and names the same missing event
    expect(notes.length).toBe(4)
    for (const w of notes) {
      expect(w.message, w.source).toMatch(/^\S.* (is|are) not computed: this Vedic day has no sunrise at this place( \(.*\))?\.$/)
      expect(w.data?.['missing'], w.source).toBe('sunrise')
    }
  })

  it('New Delhi on the same date has a sunrise: no polar note', () => {
    expect(polar(computeChart(birth(DELHI, 2026, 12, 7, 12), H).warnings)).toEqual([])
  })

  // §15.0.2's names table, in table order (the IAST of the display labels).
  const ALL =
    "the vāra, Rāhu kāla, Yamagaṇḍa, Gulika kāla, Abhijit, the day muhūrtas, the night muhūrtas, the day horās, the night horās, the day Choghaḍiyā, the night Choghaḍiyā, Durmuhūrta, Niśītha, Brāhma muhūrta, the day length, the night length, the next day's first horā, the next day's first Choghaḍiyā, the values at sunrise and the kṣaya/vṛddhi tags"
  const ALL_KEYS =
    'vara,rahuKalam,yamaganda,gulikaKalam,abhijit,dayMuhurtas,nightMuhurtas,dayHoras,nightHoras,dayChoghadiya,nightChoghadiya,durmuhurta,nishita,brahmaMuhurta,dinamana,ratrimana,horaFollowing,choghadiyaFollowing,udaya,kshayaVriddhi'
  const NIGHT_KEYS = 'nightMuhurtas,nightHoras,nightChoghadiya,nishita,ratrimana,horaFollowing,choghadiyaFollowing,kshayaVriddhi'
  const NIGHT =
    "the night muhūrtas, the night horās, the night Choghaḍiyā, Niśītha, the night length, the next day's first horā, the next day's first Choghaḍiyā and the kṣaya/vṛddhi tags"

  it('the day record (POL-TRO-2025-11-27, no sunrise; -11-26, no next sunrise): the §15.0.2 note, which names only what is missing', () => {
    expect(polar(dayPanchanga('2025-11-27', TROMSO, U).warnings)).toEqual([
      {
        code: 'SUNRISE_POLAR',
        severity: 'warning',
        message: `No sunrise at this place for 2025-11-27: ${ALL} are not computed.`,
        source: 'panchanga §15.0.2; astro-core §6.4',
        data: { missing: 'sunrise', unavailable: ALL_KEYS },
      },
    ])
    const last = dayPanchanga('2025-11-26', TROMSO, U)
    expect(last.sun.sunrise).not.toBeNull()
    expect(polar(last.warnings).map((w) => [w.message, w.data])).toEqual([
      [`No next sunrise at this place for 2025-11-26: ${NIGHT} are not computed.`, { missing: 'nextSunrise', unavailable: NIGHT_KEYS }],
    ])
    expect(last.vara).toEqual({ index: 3, lord: 'Me' }) // a Wednesday (civil calendar)
    expect(polar(dayPanchanga('2025-11-26', DELHI, U).warnings)).toEqual([])
    // the oracle's twin vector (oracle/tests/test_panchanga_cal.py test_polar_note): the same date under the defaults
    expect(polar(dayPanchanga('2026-12-07', TROMSO, H).warnings).map((w) => [w.message, w.data])).toEqual([
      [`No sunrise at this place for 2026-12-07: ${ALL} are not computed.`, { missing: 'sunrise', unavailable: ALL_KEYS }],
    ])
  })

  it('Tromsø 2025-11-22 under the defaults (the last hinduGeometric sunrise, no next sunrise): the channel keeps the vāra and the day parts', () => {
    const rec = CHANNEL_HANDLERS.dayPanchanga({ date: '2025-11-22', place: TROMSO, settings: H }, { appVersion: 'test', signal: NEVER_ABORTED })
    const sr0 = rec.sun.sunrise
    const ss0 = rec.sun.sunset
    if (sr0 === null || ss0 === null) throw new Error('Tromsø 2025-11-22 has its sunrise and sunset')
    expect(rec.sun.nextSunrise).toBeNull()
    expect(rec.flags.polarUndefined).toBe(true)
    // the vāra needs only the sunrise (astro-core §6.4.3): 2025-11-22 is a Saturday
    expect(rec.vara).toEqual({ index: 6, lord: 'Sa' })
    // Rāhu kāla on a Saturday is the third eighth of the day (§15.1): sr0 + 2·D/8, by hand 2461001.9283365
    const D = ss0 - sr0
    expect(rec.rahuKalam).toEqual({ start: sr0 + (2 * D) / 8, end: sr0 + (3 * D) / 8 })
    expect(Math.abs((rec.rahuKalam?.start ?? NaN) - 2461001.9283365) * 86400).toBeLessThan(0.01)
    // Abhijit is the 8th day muhūrta (§15.3; not a Wednesday)
    expect(rec.abhijit).toEqual({ start: sr0 + (7 * D) / 15, end: sr0 + (8 * D) / 15 })
    // 12 day horās from Saturn in the descending (Chaldean) order (§15.4, SS 12.78–79); the night's are not computed
    expect(rec.horas.map((h) => h.lord)).toEqual(['Sa', 'Ju', 'Ma', 'Su', 'Ve', 'Me', 'Mo', 'Sa', 'Ju', 'Ma', 'Su', 'Ve'])
    expect(rec.choghadiya?.day.length).toBe(8)
    expect(rec.choghadiya?.night).toEqual([])
    expect(rec.muhurtas?.day.length).toBe(15)
    expect(rec.muhurtas?.night).toEqual([])
    expect(rec.masa).not.toBeNull() // a value at sunrise (§15.0.2 `udaya`)
    expect(polar(rec.warnings).map((w) => [w.message, w.data])).toEqual([
      [`No next sunrise at this place for 2025-11-22: ${NIGHT} are not computed.`, { missing: 'nextSunrise', unavailable: NIGHT_KEYS }],
    ])
    // the record the channel serves is the §16.1 record of the date
    expect(rec).toEqual(dayPanchangaFull('2025-11-22', TROMSO, H))
  })
})

describe('no engine message says "undefined"', () => {
  // The settings that reach the polar and fallback messages: Placidus (HOUSES_POLAR_FALLBACK), kālāṃśa combustion
  // (COMBUSTION_KALAMSHA_FALLBACK), Aṣṭottarī by pakṣa and day or night (its UNVERIFIED_RULE), both sunrise definitions.
  const variants: [string, CalcSettings][] = [
    ['defaults', H],
    ['upperLimbRefracted', U],
    [
      'placidus, kālāṃśa, pakṣa/day-night',
      mergeCalcSettings({ core: { houses: { bhavaSystem: 'placidus' }, combustion: { measure: 'kalamsha' } }, dasha: { ashtottari: { applicability: 'pakshaDayNight' } } }),
    ],
  ]
  const SVALBARD: Place = { name: 'Longyearbyen', lat: 78.22334, lon: 15.64689, elevation: 0, tz: 'Arctic/Longyearbyen' }
  const places = [TROMSO, SVALBARD, DELHI]
  // the polar night, the midnight sun and the days between, at three hours of the day
  const days: [number, number, number][] = [
    [2026, 12, 7],
    [2026, 6, 21],
    [2026, 11, 26],
    [2026, 5, 18],
    [2026, 3, 20],
  ]
  it('over every warning of 135 charts (3 places × 5 dates × 3 hours × 3 settings) and their day records', () => {
    const seen = new Set<string>()
    const bad: string[] = []
    for (const [label, s] of variants)
      for (const place of places)
        for (const [y, mo, d] of days) {
          for (const h of [1, 12, 22]) {
            const c = computeChart(birth(place, y, mo, d, h), s)
            for (const w of c.warnings) {
              seen.add(w.code)
              if (/\bundefined\b/.test(w.message)) bad.push(`${label} ${place.name} ${y}-${mo}-${d} ${h}h ${w.code}: ${w.message}`)
            }
          }
          const date = `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`
          for (const w of dayPanchanga(date, place, s).warnings) if (/\bundefined\b/.test(w.message)) bad.push(`${label} ${place.name} ${date} day: ${w.message}`)
        }
    expect(bad).toEqual([])
    // the sweep reaches the messages it is about
    for (const code of ['SUNRISE_POLAR', 'HOUSES_POLAR_FALLBACK', 'COMBUSTION_KALAMSHA_FALLBACK', 'UNVERIFIED_RULE']) expect(seen.has(code), code).toBe(true)
  }, 240_000)
})
