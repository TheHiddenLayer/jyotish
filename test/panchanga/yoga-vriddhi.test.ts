/**
 * PA5: `DayPanchanga.yogaVriddhi` (docs/spec/redesign/IR-PA.md §4, §9): one yoga holds both sunrises of the day, the
 * udaya rule of panchanga §9.3 that `tithiVriddhi` and `nakshatraVriddhi` already follow.
 *
 * - X6, X7, X10, X11 (§6.2): Drik Panchang day pages (DRIK-DP3, accessed 2026-12-10), printed under its default
 *   upper-limb sunrise with Lahiri (R-J). Drik marks the yoga that holds both sunrises `upto Full Night` on the first
 *   day. The derived values of the rows (pyswisseph's built-in ΔT) are checked under both conventions to 1 s. The
 *   pages that fall in a §7 yoga set are transcribed in test/fixtures/panchanga-cycle/drik-2025-2027.json with the
 *   same printed rows (X6's and X7's read again on 2026-12-11), and are not listed there as not read.
 * - A polar day (no sunrise: false), and every day of 2025–2027 at New Delhi: `yogaVriddhi` ⇔ the yoga at sr0 is the
 *   yoga at sr1, with the derived day-level counts of §7.
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import type { CalcSettings, DayPanchanga, Place } from '@shared/types'
import { initEphemeris } from '@engine/ephemeris'
import { calendarSettings, dayPanchanga, elementIndexAt } from '@engine/panchanga'
import { panchangaCycle } from '@engine/panchangaCycle'
import { DELHI, dsec, EPHE, H, IST, jdAt, TROMSO, U } from './helpers'

beforeAll(() => initEphemeris(EPHE))

/** IR-PA §7: London, 51.50853 N 0.12574 W (GeoNames 2643743). */
const LONDON: Place = { name: 'London', lat: 51.50853, lon: -0.12574, elevation: 0, tz: 'Europe/London' }
const GMT = 0
const BST = 1

function within1s(actual: number | null | undefined, expected: number, what: string): void {
  expect(actual, `${what}: missing`).toBeTypeOf('number')
  const d = dsec(actual ?? NaN, expected)
  expect(Math.abs(d), `${what}: engine − derived = ${d.toFixed(3)} s`).toBeLessThanOrEqual(1)
}

/** |actual − printed minute| ≤ tol minutes (panchanga §17: yoga ±3 min, sunrise ±1 min). */
function nearMinutes(actual: number | null | undefined, printed: string, offsetHours: number, tolMin: number, what: string): void {
  expect(actual, `${what}: missing`).toBeTypeOf('number')
  const d = dsec(actual ?? NaN, jdAt(printed, offsetHours)) / 60
  expect(Math.abs(d), `${what}: engine − printed ${printed} = ${d.toFixed(2)} min (tolerance ±${tolMin})`).toBeLessThanOrEqual(tolMin)
}

interface Vector {
  id: string
  place: Place
  offset: number
  /** The first day: the yoga at its sunrise and the yoga's span (derived, civil time). */
  date: string
  next: string
  yoga: number
  span: [string, string]
  /** Derived sunrises of `date` and `next` under each convention. */
  sunrises: { upperLimbRefracted: [string, string]; hinduGeometric: [string, string] }
  /** Printed: the yoga's name, the two sunrises, and the yoga's end on the next day. */
  drik: { name: string; sunrise: [string, string]; end: string }
}

/** IR-PA §6.2 X6, X10, X11: one yoga holds both sunrises under both conventions. */
const VECTORS: Vector[] = [
  {
    id: 'X6 New Delhi 2025-08-02 (Śukla)',
    place: DELHI,
    offset: IST,
    date: '2025-08-02',
    next: '2025-08-03',
    yoga: 23,
    span: ['2025-08-02 05:30:14.67', '2025-08-03 06:24:21.80'],
    sunrises: { upperLimbRefracted: ['2025-08-02 05:43:10.96', '2025-08-03 05:43:44.80'], hinduGeometric: ['2025-08-02 05:47:10.55', '2025-08-03 05:47:43.94'] },
    // 08-02: "Sunrise 05:43", "Shukla upto Full Night"; 08-03: "Sunrise 05:44", "Shukla upto 06:24 AM"
    drik: { name: 'Shukla', sunrise: ['2025-08-02 05:43', '2025-08-03 05:44'], end: '2025-08-03 06:24' },
  },
  {
    id: 'X10 London 2025-12-16 (Sukarman)',
    place: LONDON,
    offset: GMT,
    date: '2025-12-16',
    next: '2025-12-17',
    yoga: 6,
    span: ['2025-12-16 07:53:05.02', '2025-12-17 08:46:42.28'],
    sunrises: { upperLimbRefracted: ['2025-12-16 08:00:40.18', '2025-12-17 08:01:25.10'], hinduGeometric: ['2025-12-16 08:07:30.44', '2025-12-17 08:08:15.77'] },
    // 12-16: "Sunrise 08:01", "Sukarma upto Full Night"; 12-17: "Sunrise 08:01", "Sukarma upto 08:47 AM"
    drik: { name: 'Sukarma', sunrise: ['2025-12-16 08:01', '2025-12-17 08:01'], end: '2025-12-17 08:47' },
  },
  {
    id: 'X11 London 2026-06-04, BST (Brahman)',
    place: LONDON,
    offset: BST,
    date: '2026-06-04',
    next: '2026-06-05',
    yoga: 24,
    span: ['2026-06-04 04:33:00.86', '2026-06-05 05:12:39.89'],
    sunrises: { upperLimbRefracted: ['2026-06-04 04:46:58.58', '2026-06-05 04:46:20.85'], hinduGeometric: ['2026-06-04 04:53:42.30', '2026-06-05 04:53:05.79'] },
    // 06-04: "Sunrise 04:47", "Brahma upto Full Night"; 06-05: "Sunrise 04:46", "Brahma upto 05:13 AM"
    drik: { name: 'Brahma', sunrise: ['2026-06-04 04:47', '2026-06-05 04:46'], end: '2026-06-05 05:13' },
  },
]

const CONVENTIONS = { upperLimbRefracted: U, hinduGeometric: H } as const

describe('X6, X10, X11: one yoga holds both sunrises (IR-PA §6.2)', () => {
  it.each(VECTORS)('$id: yogaVriddhi on the first day, under both conventions; the printed sunrises and end', (v) => {
    for (const conv of Object.keys(CONVENTIONS) as (keyof typeof CONVENTIONS)[]) {
      const rec = dayPanchanga(v.date, v.place, CONVENTIONS[conv])
      const what = `${v.id} ${conv}`
      within1s(rec.sun.sunrise, jdAt(v.sunrises[conv][0], v.offset), `${what} sunrise`)
      within1s(rec.sun.nextSunrise, jdAt(v.sunrises[conv][1], v.offset), `${what} next sunrise`)
      expect(rec.udayaYoga, what).toBe(v.yoga)
      within1s(rec.yoga[0]?.start, jdAt(v.span[0], v.offset), `${what} yoga start`)
      within1s(rec.yoga[0]?.end, jdAt(v.span[1], v.offset), `${what} yoga end`)
      expect(rec.yogaVriddhi, what).toBe(true)
      // the second day's record: the same yoga at its sunrise, and it ends before the third sunrise
      const next = dayPanchanga(v.next, v.place, CONVENTIONS[conv])
      expect(next.udayaYoga, `${what} next day`).toBe(v.yoga)
      expect(next.yogaVriddhi, `${what} next day`).toBe(false)
      if (conv === 'upperLimbRefracted') {
        nearMinutes(rec.sun.sunrise, v.drik.sunrise[0], v.offset, 1, `${what} printed sunrise`)
        nearMinutes(next.sun.sunrise, v.drik.sunrise[1], v.offset, 1, `${what} printed next sunrise`)
        nearMinutes(rec.yoga[0]?.end, v.drik.end, v.offset, 3, `${what} printed yoga end`)
      }
    }
  })

  it('X11: the cycle labels the BST sunrise of 2026-06-04 with its own date (k = 0) and counts both sunrises for Brahman', () => {
    for (const conv of Object.keys(CONVENTIONS) as (keyof typeof CONVENTIONS)[]) {
      const c = panchangaCycle({ place: LONDON, settings: CONVENTIONS[conv], jdUt: jdAt('2026-06-04 12:00', BST) })
      const v = VECTORS[2] as Vector
      const brahman = c.yoga.elements[24]
      expect(brahman?.vriddhi, conv).toBe(true)
      expect(brahman?.sunrises.length).toBe(2)
      within1s(brahman?.sunrises[0], jdAt(v.sunrises[conv][0], BST), `${conv} first sunrise`)
      within1s(brahman?.sunrises[1], jdAt(v.sunrises[conv][1], BST), `${conv} second sunrise`)
      expect(c.sunrises.find((s) => s.jdUt === brahman?.sunrises[0])?.date).toBe('2026-06-04')
      expect(c.sunrises.find((s) => s.jdUt === brahman?.sunrises[1])?.date).toBe('2026-06-05')
    }
  })
})

describe('X7: New Delhi 2025-11-15, -16: the convention divergence (IR-PA §6.2, R-J)', () => {
  it('upperLimbRefracted: Viṣkambha holds both sunrises (Drik: "Vishkambha upto Full Night"); margin 1.8 min', () => {
    const d15 = dayPanchanga('2025-11-15', DELHI, U)
    const d16 = dayPanchanga('2025-11-16', DELHI, U)
    within1s(d15.sun.sunrise, jdAt('2025-11-15 06:43:43.68', IST), 'sunrise 11-15')
    within1s(d15.sun.nextSunrise, jdAt('2025-11-16 06:44:31.13', IST), 'sunrise 11-16')
    expect(d15.udayaYoga).toBe(0)
    within1s(d15.yoga[0]?.start, jdAt('2025-11-15 06:25:42.10', IST), 'Viṣkambha start')
    within1s(d15.yoga[0]?.end, jdAt('2025-11-16 06:46:21.39', IST), 'Viṣkambha end')
    expect(d15.yogaVriddhi).toBe(true)
    expect(dsec(d15.yoga[0]?.end ?? NaN, d15.sun.nextSunrise ?? NaN) / 60).toBeCloseTo(1.8, 1)
    expect(d16.udayaYoga).toBe(0)
    expect(d16.yogaVriddhi).toBe(false)
    // 11-15: "Sunrise 06:44"; 11-16: "Sunrise 06:45", "Vishkambha upto 06:47 AM", then "Priti"
    nearMinutes(d15.sun.sunrise, '2025-11-15 06:44', IST, 1, 'printed sunrise 11-15')
    nearMinutes(d16.sun.sunrise, '2025-11-16 06:45', IST, 1, 'printed sunrise 11-16')
    nearMinutes(d16.yoga[0]?.end, '2025-11-16 06:47', IST, 3, 'printed Viṣkambha end')
    expect(d16.yoga[1]?.index).toBe(1)
  })

  it('hinduGeometric: Viṣkambha holds one sunrise and Prīti holds two (derived); margin 2.2 min', () => {
    const d15 = dayPanchanga('2025-11-15', DELHI, H)
    const d16 = dayPanchanga('2025-11-16', DELHI, H)
    within1s(d15.sun.sunrise, jdAt('2025-11-15 06:47:45.94', IST), 'sunrise 11-15')
    within1s(d16.sun.sunrise, jdAt('2025-11-16 06:48:33.88', IST), 'sunrise 11-16')
    within1s(d16.sun.nextSunrise, jdAt('2025-11-17 06:49:21.99', IST), 'sunrise 11-17')
    expect(d15.udayaYoga).toBe(0)
    expect(d15.yogaVriddhi).toBe(false)
    expect(d16.udayaYoga).toBe(1)
    within1s(d16.yoga[0]?.start, jdAt('2025-11-16 06:46:21.39', IST), 'Prīti start')
    within1s(d16.yoga[0]?.end, jdAt('2025-11-17 07:22:48.87', IST), 'Prīti end')
    expect(d16.yogaVriddhi).toBe(true)
    expect(dsec(d16.sun.sunrise ?? NaN, d16.yoga[0]?.start ?? NaN) / 60).toBeCloseTo(2.2, 1)
  })
})

describe('§6.2’s PA5 pages in the §7 transcription (IR-PA §6.2, §9)', () => {
  interface Transcription {
    dayPages: { place: string; date: string; sunrise: string; yoga?: string }[]
    notRead: { dayPages: Record<string, string[]> }
  }
  const DRIK = JSON.parse(readFileSync(resolve('test/fixtures/panchanga-cycle/drik-2025-2027.json'), 'utf8')) as Transcription
  /** The fixture's page of a place and date: its printed sunrise and Yoga row; and whether it is listed as not read. */
  const transcribed = (place: string, date: string): { rows: [string, string | undefined][]; notRead: boolean } => ({
    rows: DRIK.dayPages.filter((p) => p.place === place && p.date === date).map((p) => [p.sunrise, p.yoga]),
    notRead: (DRIK.notRead.dayPages[place] ?? []).includes(date),
  })

  it.each(VECTORS)('$id: the first day’s page, with the printed sunrise and `upto Full Night`', (v) => {
    const t = transcribed(v.place.name, v.date)
    expect(t.rows).toEqual([[v.drik.sunrise[0].slice(11), `${v.drik.name} FN`]])
    expect(t.notRead).toBe(false)
  })

  it('X7: the pages of 2025-11-15 and 11-16 (Viṣkambha upto Full Night; upto 06:47, then Prīti)', () => {
    expect(transcribed('New Delhi', '2025-11-15')).toEqual({ rows: [['06:44', 'Vishkambha FN']], notRead: false })
    expect(transcribed('New Delhi', '2025-11-16')).toEqual({ rows: [['06:45', 'Vishkambha 06:47; Priti']], notRead: false })
  })
})

describe('a polar day (IR-PA §9)', () => {
  it('Tromsø 2026-12-01 under the defaults: no sunrise, so no yoga vṛddhi', () => {
    const rec = dayPanchanga('2026-12-01', TROMSO, H)
    expect(rec.sun.sunrise).toBeNull()
    expect(rec.yogaVriddhi).toBe(false)
    expect([rec.tithiVriddhi, rec.nakshatraVriddhi]).toEqual([false, false])
  })
})

describe('every day of 2025–2027 at New Delhi (IR-PA §4, §7)', () => {
  /** IR-PA §7 (derived): days whose list holds a kṣaya entry / days that begin a vṛddhi, 2025–2027. */
  const COUNTS: Record<keyof typeof CONVENTIONS, Record<'tithi' | 'nakshatra' | 'yoga', [number, number]>> = {
    upperLimbRefracted: { tithi: [50, 33], nakshatra: [31, 44], yoga: [77, 9] },
    hinduGeometric: { tithi: [50, 33], nakshatra: [31, 44], yoga: [77, 9] },
  }

  it.each(Object.keys(CONVENTIONS) as (keyof typeof CONVENTIONS)[])(
    '%s: yogaVriddhi ⇔ the yoga at sr0 is the yoga at sr1; the day-level kṣaya and vṛddhi counts',
    (conv) => {
      const s: CalcSettings = CONVENTIONS[conv]
      const C = calendarSettings(s)
      const counts: Record<'tithi' | 'nakshatra' | 'yoga', [number, number]> = { tithi: [0, 0], nakshatra: [0, 0], yoga: [0, 0] }
      const vriddhi = (rec: DayPanchanga, l: 'tithi' | 'nakshatra' | 'yoga'): boolean | undefined =>
        l === 'tithi' ? rec.tithiVriddhi : l === 'nakshatra' ? rec.nakshatraVriddhi : rec.yogaVriddhi
      for (let i = 0; i < 1095; i++) {
        const date = new Date(Date.UTC(2025, 0, 1 + i)).toISOString().slice(0, 10)
        const rec = dayPanchanga(date, DELHI, s)
        const { sunrise: sr0, nextSunrise: sr1 } = rec.sun
        if (sr0 === null || sr1 === null) throw new Error(`${date}: New Delhi has both sunrises`)
        const same = elementIndexAt('yoga', sr0, C) === elementIndexAt('yoga', sr1, C)
        // equivalent up to the 10 ms root tolerance: a disagreement must show a yoga boundary that close to sr1
        if (rec.yogaVriddhi !== same) expect(Math.abs(dsec(rec.yoga[0]?.end ?? NaN, sr1)), date).toBeLessThan(0.01)
        expect(rec.yogaVriddhi, date).toBe(rec.yoga[0] !== undefined && rec.yoga[0].end > sr1)
        for (const l of ['tithi', 'nakshatra', 'yoga'] as const) {
          if (rec[l].some((e) => e.kshaya)) counts[l][0] += 1
          if (vriddhi(rec, l) === true) counts[l][1] += 1
        }
      }
      expect(new Date(Date.UTC(2025, 0, 1 + 1094)).toISOString().slice(0, 10)).toBe('2027-12-31')
      expect(counts).toEqual(COUNTS[conv])
    },
    300_000, // 1095 day records: 30 s or more alone, beyond the 60 s default beside the gate's other lanes
  )
})
