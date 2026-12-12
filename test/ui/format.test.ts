/**
 * Shell formatting (src/renderer/src/model/format.ts; plan-redesign §2.1 "Raw enum strings are never shown", DESIGN §5):
 * human names for ayanāṃśa modes, themes, nodes, house systems and year lengths; the truncated angle formats of the
 * chart header; place, elevation and accuracy texts; the ISO grammar of the time bar; the zone's short name on the
 * Born line and the Now pill (model/time.ts zoneAbbr); the daśā system names of the inspector.
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import type { ChartInput } from '@shared/types'
import { computeChart, initEphemeris, mergeCalcSettings } from '@engine/index'
import { MIN_SLIVER, moonLitPath } from '../../src/renderer/src/components/moonPath'
import { birthWallParts, chartZone, civilDate, formatOffset, msToJd, wallParts, zoneAbbr } from '../../src/renderer/src/model/time'
import { yoginiLabel } from '../../src/renderer/src/model/names'
import { AYANAMSA_MODES } from '@shared/constants'
import { chartWallZone, formatPercent } from '@shared/format'
import {
  accuracyText,
  dashaSystemName,
  ayanamsaName,
  degMin,
  degMinSec,
  elapsedFraction,
  elevationText,
  hhmm,
  houseSystemsText,
  isoDate,
  isoMonth,
  latLonText,
  moonPhaseText,
  nodesName,
  placeText,
  spokenDeg,
  spokenLatLon,
  plural,
  themeName,
  THEME_NAMES,
  weekdayShort,
  yearDaysText,
  yearLengthName,
} from '../../src/renderer/src/model/format'

describe('names (no raw enum on screen)', () => {
  it('names every ayanāṃśa mode, never with an underscore or in capitals', () => {
    for (const m of AYANAMSA_MODES) {
      const n = ayanamsaName(m)
      expect(n, m).not.toMatch(/_/)
      expect(n, m).not.toBe(m)
      expect(n, m).not.toMatch(/^[A-Z0-9_ ]+$/)
    }
    expect(ayanamsaName('LAHIRI')).toBe('Lahiri')
    expect(ayanamsaName('TRUE_CITRA')).toBe('True Citrā')
    expect(ayanamsaName('SOME_NEW_MODE')).toBe('Some New Mode') // an unknown mode is title-cased, not raw
  })

  it('names the themes Light, Dark, High contrast light and dark; the stored ids stay as they are', () => {
    expect(THEME_NAMES).toEqual({ system: 'Follow system', 'parchment-light': 'Light', 'parchment-dark': 'Dark', 'hc-light': 'High contrast light', 'hc-dark': 'High contrast dark' })
    expect(themeName('parchment-dark')).toBe('Dark')
  })

  it('names nodes, house systems and year lengths', () => {
    expect(nodesName('mean')).toBe('Mean nodes')
    expect(nodesName('true')).toBe('True nodes')
    expect(houseSystemsText({ rasiChart: 'wholeSign', bhavaSystem: 'sripati' })).toBe('Whole-sign rāśi · Śrīpati bhāva')
    expect(houseSystemsText({ rasiChart: 'wholeSign', bhavaSystem: 'equalMadhya' })).toBe('Whole-sign rāśi · Equal from madhya bhāva')
    expect(yearLengthName('savana')).toBe('sāvana')
    expect(yearLengthName('trueSolarSidereal')).toBe('true solar return')
    // The Settings option's words, lower-cased (settingsMeta/dasha.ts YEAR_LENGTH_OPTIONS), never `civil calendar`.
    expect(yearLengthName('calendarYear')).toBe('calendar years (birth anniversaries)')
    const option = /\['calendarYear', '([^']+)'\]/.exec(readFileSync(resolve(__dirname, '../../src/renderer/src/model/settingsMeta/dasha.ts'), 'utf8'))?.[1]
    expect(option?.toLowerCase()).toBe(yearLengthName('calendarYear'))
    expect(yearDaysText(365.256363004)).toBe('365.256363')
    expect(yearDaysText(365.25)).toBe('365.25')
    expect(yearDaysText(360)).toBe('360')
  })
})

describe('angles (truncated, DESIGN chart header)', () => {
  it('degMin and degMinSec truncate, pad minutes and seconds, and keep a true minus', () => {
    expect(degMin(19 + 24.5 / 60)).toBe('19°24′')
    expect(degMin(19 + 24.999 / 60)).toBe('19°24′') // truncated, never rounded up to 25′
    expect(degMin(19.4)).toBe('19°23′') // 19.4 is 19°23′59.99…″ in binary: truncation, as in every table (display §4.1)
    expect(degMin(0.999999)).toBe('0°59′')
    expect(degMin(5 + 3.5 / 60)).toBe('5°03′')
    expect(degMinSec(23.684444)).toBe('23°41′03″')
    expect(degMinSec(23 + 41 / 60 + 4.2 / 3600)).toBe('23°41′04″')
    expect(degMinSec(-0.5)).toBe('−0°30′00″')
  })

  it('latLonText names the hemispheres', () => {
    expect(latLonText(28.6139, 77.209)).toBe('28°36′50″N 77°12′32″E')
    expect(latLonText(-33.8688, -151.2093)).toBe('33°52′07″S 151°12′33″W')
  })
})

describe('place, elevation, accuracy', () => {
  it('placeText adds the admin area and country only when the name lacks them', () => {
    expect(placeText({ name: 'New Delhi', admin1: 'Delhi', countryCode: 'IN' })).toBe('New Delhi, Delhi, IN')
    expect(placeText({ name: 'Delhi', admin1: 'Delhi', countryCode: 'IN' })).toBe('Delhi, IN')
    expect(placeText({ name: 'Ujjain', admin1: 'Madhya Pradesh', countryCode: 'IN' })).toBe('Ujjain, Madhya Pradesh, IN')
    expect(placeText({ name: 'Chennai, Tamil Nadu, IN', admin1: 'Tamil Nadu', countryCode: 'IN' })).toBe('Chennai, Tamil Nadu, IN')
    expect(placeText({ name: 'Somewhere' })).toBe('Somewhere')
  })

  it('elevationText rounds to metres', () => {
    expect(elevationText(216.4)).toBe('216 m')
    expect(elevationText(0)).toBe('0 m')
    // Added (INT-R w2a f2): an unknown elevation (Place.elevation null) is said, never "0 m" (Math.round(null) is 0).
    expect(elevationText(null)).toBe('elevation unknown')
    // Added (INT-R Wave 2A close): below sea level with the minus sign U+2212, as every other negative in the app (Baku,
    // −23 m in resources/geo/places.json, read "-23 m" with the ASCII hyphen); a depth that rounds to 0 is no "−0 m".
    expect(elevationText(-23)).toBe('\u221223 m')
    expect(elevationText(-28.4)).toBe('\u221228 m')
    expect(elevationText(-0.4)).toBe('0 m')
  })

  it('accuracyText is null for an exact time, ±N min otherwise, unknown when the time is not known', () => {
    expect(accuracyText({})).toBeNull()
    expect(accuracyText({ timeAccuracyMin: 0 })).toBeNull()
    // Updated (INT-R residue, ruling W11): the chips wrote `±15m` beside the banner's, the inspector's and the intake's
    // `±15 min`, and the header's `m` is metres in its elevation. One form everywhere, the figure bound to its unit by a
    // no-break space (U+00A0), as the intake's control writes it (model/birthInput UNCERTAINTY_OPTIONS).
    expect(accuracyText({ timeAccuracyMin: 15 })).toBe('±15\u00a0min')
    expect(accuracyText({ timeAccuracyMin: 5 })).toBe('±5\u00a0min')
    expect(accuracyText({ timeAccuracyMin: 60 })).toBe('±60\u00a0min')
    expect(accuracyText({ timeKnown: false, timeAccuracyMin: 15 })).toBe('unknown')
  })
})

describe('time-bar grammar', () => {
  it('ISO dates and months pad to four-digit years; clocks to two digits', () => {
    expect(isoDate({ year: 2027, month: 8, day: 7 })).toBe('2027-08-07')
    expect(isoDate({ year: 987, month: 1, day: 1 })).toBe('0987-01-01')
    expect(isoMonth({ year: 2026, month: 12 })).toBe('2026-12')
    expect(hhmm({ hour: 6, minute: 5 })).toBe('06:05')
  })

  it('elapsedFraction clamps to [0, 1] and treats an empty interval as not started', () => {
    expect(elapsedFraction(10, 20, 15)).toBe(0.5)
    expect(elapsedFraction(10, 20, 5)).toBe(0)
    expect(elapsedFraction(10, 20, 25)).toBe(1)
    expect(elapsedFraction(10, 10, 10)).toBe(0)
  })

  it('a share elapsed is written truncated, as the Daśā view writes it (the time bar used to round 33.99% up to 34%)', () => {
    // the time bar's levels write formatPercent(elapsedFraction(…)): never further on than the period is
    expect(formatPercent(elapsedFraction(0, 1000, 339.9))).toBe('33%')
    expect(formatPercent(elapsedFraction(0, 1000, 999.9))).toBe('99%')
    expect(formatPercent(elapsedFraction(0, 1000, 1200))).toBe('100%')
    expect(formatPercent(elapsedFraction(0, 1000, -5))).toBe('0%')
  })

  it('weekdayShort takes the engine weekday index (0 = Sunday), wrapping', () => {
    expect([0, 1, 2, 3, 4, 5, 6].map(weekdayShort)).toEqual(['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'])
    expect(weekdayShort(7)).toBe('Sun')
    expect(weekdayShort(-1)).toBe('Sat')
  })

  it('plural', () => {
    expect(plural(1, 'note')).toBe('1 note')
    expect(plural(3, 'note')).toBe('3 notes')
    expect(plural(2, 'chart', 'charts')).toBe('2 charts')
  })
})

describe('zone short names (time.ts zoneAbbr)', () => {
  const jd = (iso: string): number => msToJd(Date.parse(iso))
  const kolkata = { kind: 'iana', zone: 'Asia/Kolkata', label: 'Asia/Kolkata' } as const
  const ny = { kind: 'iana', zone: 'America/New_York', label: 'America/New_York' } as const
  it('names the clock in English for the place’s country (en-IN knows IST), checked against the offset used', () => {
    expect(zoneAbbr(jd('1980-03-15T01:15:00Z'), kolkata, 'IN', 330)).toBe('IST')
    expect(zoneAbbr(jd('2021-11-07T06:30:00Z'), ny, 'US', -300)).toBe('EST')
    expect(zoneAbbr(jd('2021-11-07T05:30:00Z'), ny, 'US', -240)).toBe('EDT')
    // No country code (a place typed without one, a system zone): the English locales that carry short names.
    expect(zoneAbbr(jd('1980-03-15T01:15:00Z'), kolkata, null, 330)).toBe('IST')
    expect(zoneAbbr(jd('2021-07-01T12:00:00Z'), { kind: 'iana', zone: 'Europe/London', label: 'Europe/London' }, null, 60)).toBe('BST')
  })
  it('gives null for a GMT±h form, a fixed or LMT clock, and an offset the zone did not use', () => {
    expect(zoneAbbr(jd('1942-09-01T00:00:00Z'), kolkata, 'IN', 390)).toBeNull() // ICU: GMT+6:30
    expect(zoneAbbr(jd('2021-11-07T06:30:00Z'), ny, 'US', -240)).toBeNull()
    expect(zoneAbbr(jd('1980-03-15T01:15:00Z'), { kind: 'fixed', offsetMinutes: 330, label: 'UTC+05:30' }, 'IN', 330)).toBeNull()
  })
})

describe('daśā system names (format.ts dashaSystemName)', () => {
  // Updated (INT-R): the anusvāra is written ṃ (SCOPE.md IAST rule), so Viṃśottarī, not Vimśottarī.
  it('names each system in IAST, never the id', () => {
    expect(['vimshottari', 'yogini', 'ashtottari', 'chara'].map((s) => dashaSystemName(s as Parameters<typeof dashaSystemName>[0]))).toEqual(['Viṃśottarī', 'Yoginī', 'Aṣṭottarī', 'Cara'])
  })
})

describe('yoginī names (names.ts yoginiLabel)', () => {
  const IDS = ['Mangala', 'Pingala', 'Dhanya', 'Bhramari', 'Bhadrika', 'Ulka', 'Siddha', 'Sankata'] as const
  it('IAST by default (the app’s default label mode), with every mark (Maṅgalā, Saṅkaṭā)', () => {
    expect(IDS.map((n) => yoginiLabel(n))).toEqual(['Maṅgalā', 'Piṅgalā', 'Dhānyā', 'Bhrāmarī', 'Bhadrikā', 'Ulkā', 'Siddhā', 'Saṅkaṭā'])
    expect(IDS.map((n) => yoginiLabel(n, 'iast'))).toEqual(IDS.map((n) => yoginiLabel(n)))
  })
  // Updated (INT-R): English mode writes every Sanskrit proper name in IAST (names.ts header; cohesion ruling: one
  // transliteration per word, never `Mangala` beside `Viṃśottarī`), so English mode reads as IAST mode here.
  it('follows the label mode: Devanagari letter for letter from the IAST, English mode the IAST', () => {
    expect(IDS.map((n) => yoginiLabel(n, 'hi'))).toEqual(['मङ्गला', 'पिङ्गला', 'धान्या', 'भ्रामरी', 'भद्रिका', 'उल्का', 'सिद्धा', 'सङ्कटा'])
    expect(IDS.map((n) => yoginiLabel(n, 'en'))).toEqual(IDS.map((n) => yoginiLabel(n, 'iast')))
  })
})

describe('spoken degrees (format.ts spokenDeg, DESIGN §6: never °′″ to a screen reader)', () => {
  it('reads what the eye sees: the same truncation as degMin and degMinSec', () => {
    for (const x of [16.3399999, 16.34, 0, 29.9999999, 23.8531, 1.0166667, 19.40000001]) {
      const [d, m] = degMin(x).match(/\d+/g)!.map(Number)
      expect(spokenDeg(x)).toBe(`${d} degree${d === 1 ? '' : 's'} ${m} minute${m === 1 ? '' : 's'}`)
      const [d2, m2, s2] = degMinSec(x).match(/\d+/g)!.map(Number)
      expect(spokenDeg(x, 'dms')).toBe(`${d2} degree${d2 === 1 ? '' : 's'} ${m2} minute${m2 === 1 ? '' : 's'} ${s2} second${s2 === 1 ? '' : 's'}`)
    }
    // 16°19′59.99…″ is 16°19′, never rounded up to 16°20′.
    expect(degMin(16.3333333)).toBe('16°19′')
    expect(spokenDeg(16.3333333)).toBe('16 degrees 19 minutes')
    expect(spokenDeg(23 + 51 / 60 + 11.9 / 3600, 'dms')).toBe('23 degrees 51 minutes 11 seconds')
    expect(spokenDeg(1 + 61.5 / 3600, 'dms')).toBe('1 degree 1 minute 1 second')
    expect(spokenDeg(-0.5)).toBe('minus 0 degrees 30 minutes')
    for (const x of [16.34, 23.86, 0.5]) expect(spokenDeg(x, 'dms')).not.toMatch(/[°′″]/)
  })
  it('reads coordinates with their hemispheres in words', () => {
    expect(latLonText(28.6139, 77.209)).toBe('28°36′50″N 77°12′32″E')
    expect(spokenLatLon(28.6139, 77.209)).toBe('28 degrees 36 minutes 50 seconds north, 77 degrees 12 minutes 32 seconds east')
    expect(spokenLatLon(-33.8688, -151.2093)).toBe('33 degrees 52 minutes 7 seconds south, 151 degrees 12 minutes 33 seconds west')
  })
})

describe('Moon porthole (MoonDisc, DESIGN §5 Inspector)', () => {
  const area = (k: number, waxing: boolean, size = 16): { rx: number; sweep: [number, number] } => {
    const d = moonLitPath({ illuminatedFraction: k, waxing }, size)
    const m = /A([\d.]+) [\d.]+ 0 0 (\d) [\d.]+ [\d.]+A([\d.]+) [\d.]+ 0 0 (\d)/.exec(d)!
    return { rx: Number(m[3]), sweep: [Number(m[2]), Number(m[4])] }
  }
  it('keeps exact new and full Moons exact (no sliver, no dark limb)', () => {
    // New: the terminator retraces the limb (zero area); full: the two half discs make the whole disc.
    expect(area(0, true)).toEqual({ rx: 7, sweep: [1, 0] })
    expect(area(1, false)).toEqual({ rx: 7, sweep: [0, 0] })
  })
  it('never draws a crescent or a gibbous dark limb thinner than MIN_SLIVER at 16 px', () => {
    const r = 7
    // A 2 % crescent: the sliver r − rx is raised to MIN_SLIVER.
    expect(r - area(0.02, false).rx).toBeCloseTo(MIN_SLIVER, 1)
    // A 99 % gibbous Moon keeps a visible dark limb.
    expect(r - area(0.99, true).rx).toBeCloseTo(MIN_SLIVER, 1)
    // A half Moon is a straight terminator.
    expect(area(0.5, true).rx).toBe(0)
    // The lit side follows the phase: waxing lit on the right (first arc sweeps clockwise), waning on the left.
    expect(area(0.3, true).sweep[0]).toBe(1)
    expect(area(0.3, false).sweep[0]).toBe(0)
  })
  it('states the true fraction in words, truncated', () => {
    expect(moonPhaseText({ illuminatedFraction: 0.02149, waxing: false })).toBe('waning, 2.1 percent lit')
    expect(moonPhaseText({ illuminatedFraction: 0.99999, waxing: true })).toBe('waxing, 99.9 percent lit')
    expect(moonPhaseText({ illuminatedFraction: 1, waxing: false })).toBe('waning, 100.0 percent lit')
  })
})


// Added (INT-R w2a, blocker): model/time.ts `chartZone` was a copy of the calendar-zone rule without its drift clause,
// so a reopened chart whose pinned offset today's zone rules no longer give showed every daśā date in the IANA zone, an
// hour off (Kolkata 1943-06-15 23:45 pinned at +05:30: the Chara MD 2 start shown 1944-06-16 00:45). It is now built
// on @shared/format `chartWallZone`. The external vector E14-ZONE-01 (TZDB war time and DST; dashas §1.2.2 "Renderer
// under drift") drives it through the engine.
describe('the chart zone of a drifted pin (time.ts chartZone on chartWallZone, E14-ZONE-01)', () => {
  type ZoneCase = { label: string; input: ChartInput; pinnedResolution: NonNullable<ChartInput['pinnedResolution']>; rulesOffsetMinutes: number }
  const FIX = JSON.parse(readFileSync(resolve('test/fixtures/external/E14.json'), 'utf8')) as { vectors: { id: string; input: { cases: ZoneCase[] } }[] }
  const cases = FIX.vectors.find((v) => v.id === 'E14-ZONE-01')!.input.cases
  const settings = mergeCalcSettings({ dasha: { chara: { yearLength: 'calendarYear' } } })
  beforeAll(() => initEphemeris(resolve('resources/ephe')))

  it.each(cases.map((c) => [c.label, c] as const))('%s: the pinned offset, so each Chara anniversary shows the entered wall time', (_label, c) => {
    const pinned = computeChart({ ...c.input, pinnedResolution: c.pinnedResolution }, settings)
    expect(pinned.time.unpinned?.drift).toBe(true)
    const z = chartZone(pinned.input, pinned.time)
    expect(z).toEqual({ kind: 'fixed', offsetMinutes: c.pinnedResolution.offsetMinutes, label: formatOffset(c.pinnedResolution.offsetMinutes) })
    expect(chartWallZone(pinned.input, pinned.time)).toEqual({ kind: 'fixed', offsetMinutes: c.pinnedResolution.offsetMinutes })
    const d = c.input.dateTime
    const later = pinned.dashas.chara.periods.filter((p) => p.startYearsFromBirth >= 1)
    expect(later.length).toBeGreaterThan(3)
    for (const p of later) {
      const w = wallParts(p.startJdUt, z)
      expect([w.month, w.day, w.hour, w.minute], `${c.label} MD at year ${p.startYearsFromBirth}`).toEqual([d.month, d.day, d.hour, d.minute])
      expect(w.year).toBe(d.year + p.startYearsFromBirth)
    }
    // the birth itself in the chart's zone is the entered wall time
    expect(birthWallParts(pinned.input, pinned.time, z)).toMatchObject({ year: d.year, month: d.month, day: d.day, hour: d.hour, minute: d.minute })
    // the first MD starts at the birth: on the birth date in the chart's zone, while the zone's own reading of the birth
    // instant is the other offset's, the next day (the premise: today's rules contradict the pin; anniversaries outside
    // the war time or DST read alike in both)
    const md1 = pinned.dashas.chara.periods[0]!
    expect(md1.startJdUt).toBe(pinned.dashas.chara.jdBirthUt)
    expect(civilDate(md1.startJdUt, z)).toBe(`${d.year}-${String(d.month).padStart(2, '0')}-${String(d.day).padStart(2, '0')}`)
    const birthJd = msToJd(Date.parse(pinned.time.utcIso!))
    const inZone = wallParts(birthJd, { kind: 'iana', zone: c.input.place.tz, label: c.input.place.tz })
    expect([inZone.day === d.day ? 0 : 1, (inZone.hour * 60 + inZone.minute - (d.hour * 60 + d.minute) + 1440) % 1440]).toEqual([1, c.rulesOffsetMinutes - c.pinnedResolution.offsetMinutes])
    // without the pin the chart keeps its IANA zone
    const plain = computeChart(c.input, settings)
    expect(chartZone(plain.input, plain.time)).toEqual({ kind: 'iana', zone: c.input.place.tz, label: c.input.place.tz })
  })

  it('a pin that today’s rules agree with keeps the IANA zone, and an unresolved zone-mode time shows it too', () => {
    const c = cases[0]!
    const agreed = computeChart({ ...c.input, dateTime: { ...c.input.dateTime, year: 1990 }, pinnedResolution: c.pinnedResolution }, settings)
    expect(agreed.time.unpinned?.drift).toBe(false)
    expect(chartZone(agreed.input, agreed.time).kind).toBe('iana')
    expect(chartZone(c.input, { offsetMinutes: null, offsetSource: null })).toEqual({ kind: 'iana', zone: c.input.place.tz, label: c.input.place.tz })
    expect(chartZone({ ...c.input, timeMode: 'fixedOffset', fixedOffsetMinutes: 345 }, { offsetMinutes: null, offsetSource: null })).toEqual({ kind: 'fixed', offsetMinutes: 345, label: 'UTC+05:45' })
  })
})
