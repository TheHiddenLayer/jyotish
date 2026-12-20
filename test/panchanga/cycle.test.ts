/**
 * PA2 + PA4: the pañcāṅga cycle (docs/spec/redesign/IR-PA.md §2, §3, §9).
 *
 * - D1 (derived, §6.1): R-J at Chennai under the three sunrise definitions; instants to 1 s, flags, udaya,
 *   nearBoundary and date labels exact.
 * - X1–X5, X8, X9 (§6.2): Drik Panchang day and month pages (DRIK-DP3, DRIK-MP), at panchanga §17's tolerances,
 *   under `upperLimbRefracted` with Lahiri, Drik's convention (R-J); the flags are also checked under the default
 *   `hinduGeometric` against the derived values the rows give. panchanga §17.2's New Delhi 2026-06-15 (yoga Gaṇḍa and
 *   Pratipadā kṣaya) and 2026-06-05 (Śravaṇa vṛddhi), read again through the cycle record (§6.2).
 * - D2, D3 (derived): Tromsø's polar night (with §2.6's divergence from the day record and the labels across the gap)
 *   and the poles (with their equinox sunrise); D4: the karaṇa table (with X12) and the refusal; the nearBoundary
 *   shortcut's rate bound.
 * - A boundary instant, the date label of a sunrise before civil midnight (Vorkuta), a sunrise before local mean
 *   midnight (Norilsk, E5-VD-15), cancellation, and the identities I1–I7 (§2.8) on weekly cycles of 2025–2027 at
 *   Chennai, New Delhi, London, Tromsø and both poles under `hinduGeometric` and `upperLimbRefracted`.
 * - §7: the almanac comparison against the Drik Panchang transcription of 2025–2027 at New Delhi and London
 *   (test/fixtures/panchanga-cycle/drik-2025-2027.json): the coverage of the three yoga sets, the pages compared and
 *   not read per place, and the boundary cases with their recomputed margins and printed minutes. The acceptance needs
 *   every page read and every boundary case's printed end (§7 Status): a page or an end listed as not read fails.
 *
 * Expected values are the spec's (published, or derived with the oracle's helpers and pyswisseph's built-in ΔT, which
 * differs from the app's by up to 0.33 s in an instant here and 0.54 s in a §7 boundary margin: hence 1 s, IR-PA §7);
 * none is computed with this repository's TypeScript.
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import type { CalcSettings, CycleElement, CycleRecord, DayPanchanga, PanchangaCycle, Place } from '@shared/types'
import { JD_UT_MAX, JD_UT_MIN } from '@shared/constants'
import { canonicalSunrise, initEphemeris, siderealPosition } from '@engine/ephemeris'
import { calendarSettings, dayPanchanga, newMoonAtOrBefore, nextNewMoon } from '@engine/panchanga'
import { CYCLE_LIMBS, panchangaCycle, type CycleLimb } from '@engine/panchangaCycle'
import { mergeCalcSettings } from '@engine/settings'
import { TimeError } from '@engine/time'
import { TransitError } from '@engine/transits'
import { DELHI, dsec, EPHE, geoOf, H, hhmmFloor, IST, jdAt, localDate, TROMSO, U } from './helpers'

beforeAll(() => initEphemeris(EPHE))

/** discCentreRefracted (the third sunrise definition of R-J). */
const D: CalcSettings = mergeCalcSettings({ core: { sunrise: { definition: 'discCentreRefracted' } } })
const DEFS = { hinduGeometric: H, discCentreRefracted: D, upperLimbRefracted: U } as const
type Def = keyof typeof DEFS

/** IR-PA §6.1: Chennai, 13.0878 N 80.2785 E, IST; `useElevation` is off, so the 6 m elevation is not used. */
const CHENNAI: Place = { name: 'Chennai', lat: 13.0878, lon: 80.2785, elevation: 6, tz: 'Asia/Kolkata' }
/** IR-PA §7: London, 51.50853 N 0.12574 W (GeoNames 2643743). */
const LONDON: Place = { name: 'London', lat: 51.50853, lon: -0.12574, elevation: 0, tz: 'Europe/London' }
const NORTH_POLE: Place = { name: 'North Pole', lat: 90, lon: 0, elevation: 0, tz: 'UTC' }
const SOUTH_POLE: Place = { name: 'South Pole', lat: -90, lon: 0, elevation: 0, tz: 'UTC' }
const CET = 1
const GMT = 0

/** IR-PA §6.1: R-J, 2026-12-08 12:00 IST. */
const RJ = 2461382.7708333

const cycleAt = (place: Place, settings: CalcSettings, jdUt: number): PanchangaCycle => panchangaCycle({ place, settings, jdUt })

/** |a − b| ≤ 1 s, with the instants named. */
function within1s(actual: number | undefined, expected: number, what: string): void {
  expect(actual, `${what}: missing`).toBeTypeOf('number')
  const d = dsec(actual ?? NaN, expected)
  expect(Math.abs(d), `${what}: engine − derived = ${d.toFixed(3)} s`).toBeLessThanOrEqual(1)
}

/** |actual − printed minute| ≤ tol minutes (panchanga §17 tolerances; Drik prints civil time to the minute). */
function nearMinutes(actual: number | undefined, printed: string, offsetHours: number, tolMin: number, what: string): void {
  expect(actual, `${what}: missing`).toBeTypeOf('number')
  const d = dsec(actual ?? NaN, jdAt(printed, offsetHours)) / 60
  expect(Math.abs(d), `${what}: engine − printed ${printed} = ${d.toFixed(2)} min (tolerance ±${tolMin})`).toBeLessThanOrEqual(tolMin)
}

/** panchanga §17 tolerances against Drik Panchang (minutes). */
const TOL = { tithi: 2, karana: 2, nakshatra: 2, yoga: 3, sunrise: 1 } as const

function element(c: PanchangaCycle, limb: CycleLimb, index: number): CycleElement {
  const e = c[limb].elements[index]
  if (e === undefined) throw new Error(`no ${limb} element ${index}`)
  return e
}

/** Each record's own `classified` (IR-PA §2.6), by limb. */
const classifiedOf = (c: PanchangaCycle): Record<CycleLimb, boolean> => ({
  tithi: c.tithi.classified,
  nakshatra: c.nakshatra.classified,
  yoga: c.yoga.classified,
})

const flagged = (c: PanchangaCycle): string[] =>
  CYCLE_LIMBS.flatMap((l) => c[l].elements.filter((e) => e.kshaya || e.vriddhi).map((e) => `${l} ${e.index} ${e.kshaya ? 'kshaya' : 'vriddhi'}`))

/** The listed sunrise of a civil date (its `date` label). */
function sunriseOn(c: PanchangaCycle, date: string): PanchangaCycle['sunrises'][number] {
  const s = c.sunrises.find((x) => x.date === date)
  if (s === undefined) throw new Error(`no listed sunrise dated ${date}`)
  return s
}

// ---------------------------------------------------------------------------------------------------
// D1 (derived, IR-PA §6.1): R-J at Chennai
// ---------------------------------------------------------------------------------------------------

describe('D1: R-J at Chennai, 2026-12-08 12:00 IST, under the three sunrise definitions (IR-PA §6.1)', () => {
  const at = (s: string): number => jdAt(`2026-${s}`, IST)
  const cycles = {} as Record<Def, PanchangaCycle>
  beforeAll(() => {
    for (const def of Object.keys(DEFS) as Def[]) cycles[def] = cycleAt(CHENNAI, DEFS[def], RJ)
  })

  it('the three records, the new moons and the echoes; the records are the same under every definition (I7)', () => {
    const records: Record<CycleLimb, [number, number]> = {
      tithi: [2461353.793139981, 2461383.536012636],
      nakshatra: [2461366.517457412, 2461393.936277555],
      yoga: [2461375.781417774, 2461401.286522017],
    }
    for (const def of Object.keys(DEFS) as Def[]) {
      const c = cycles[def]
      expect(c.jdUt).toBe(RJ)
      expect(c.sunriseDefinition).toBe(def)
      expect(c.calendarAyanamsa).toBe('LAHIRI')
      expect(c.polarUndefined, def).toBe(false)
      expect(classifiedOf(c), def).toEqual({ tithi: true, nakshatra: true, yoga: true })
      for (const l of CYCLE_LIMBS) {
        within1s(c[l].start, records[l][0], `${def} ${l} start`)
        within1s(c[l].end, records[l][1], `${def} ${l} end`)
        expect([c[l].start, c[l].end], `${def} ${l} (I7)`).toEqual([cycles.hinduGeometric[l].start, cycles.hinduGeometric[l].end])
        const spans = (x: PanchangaCycle): number[][] => x[l].elements.map(({ index, start, end }) => [index, start, end])
        expect(spans(c), `${def} ${l} elements (I7)`).toEqual(spans(cycles.hinduGeometric))
      }
      expect(c.newMoons).toEqual([c.tithi.start, c.tithi.end])
      // INSTRUMENTS-PORT §5.3 R-J: the new moon is JD 2461383.536008808 (06:21:51.16 IST) at the app's ΔT; PAC-PH 06:22.
      within1s(c.newMoons[1], 2461383.536008808, `${def} R-J new moon`)
    }
  })

  it('47 sunrises, 2026-11-10 … 12-26, under each definition', () => {
    const ends: Record<Def, [string, string]> = {
      hinduGeometric: ['11-10 06:09:08.85', '12-26 06:32:15.66'],
      discCentreRefracted: ['11-10 06:06:44.80', '12-26 06:29:45.31'],
      upperLimbRefracted: ['11-10 06:05:35.29', '12-26 06:28:32.26'],
    }
    for (const def of Object.keys(DEFS) as Def[]) {
      const list = cycles[def].sunrises
      expect(list.length, def).toBe(47)
      expect(list[0]?.date).toBe('2026-11-10')
      expect(list[46]?.date).toBe('2026-12-26')
      within1s(list[0]?.jdUt, at(ends[def][0]), `${def} first sunrise`)
      within1s(list[46]?.jdUt, at(ends[def][1]), `${def} last sunrise`)
      // consecutive labels increase by one day (IST has no date-line jump)
      list.forEach((s, i) => expect(s.date).toBe(new Date(Date.UTC(2026, 10, 10 + i)).toISOString().slice(0, 10)))
    }
  })

  /** IR-PA §6.1 step 4: every flagged element, with its span and counted sunrises (IST). */
  const FLAGGED: { limb: CycleLimb; index: number; span: [string, string]; by: Record<Def, { kind: 'kshaya' | 'vriddhi' | 'neither'; sunrises: string[] }> }[] = [
    {
      limb: 'tithi',
      index: 8,
      span: ['11-18 06:05:40.33', '11-19 07:06:43.35'],
      by: {
        hinduGeometric: { kind: 'vriddhi', sunrises: ['11-18 06:12:30.46', '11-19 06:12:58.04'] },
        discCentreRefracted: { kind: 'vriddhi', sunrises: ['11-18 06:10:04.58', '11-19 06:10:31.94'] },
        upperLimbRefracted: { kind: 'vriddhi', sunrises: ['11-18 06:08:54.06', '11-19 06:09:21.30'] },
      },
    },
    ...([
      ['tithi', 11, ['11-21 06:32:01.90', '11-22 04:57:00.79']],
      ['tithi', 19, ['11-28 06:40:21.93', '11-29 03:57:41.64']],
      ['yoga', 19, ['12-20 08:10:13.05', '12-21 05:07:27.70']],
      ['yoga', 25, ['12-25 08:28:50.10', '12-26 04:16:33.37']],
    ] as const).map(([limb, index, span]) => ({
      limb,
      index,
      span: [span[0], span[1]] as [string, string],
      by: {
        hinduGeometric: { kind: 'kshaya' as const, sunrises: [] },
        discCentreRefracted: { kind: 'kshaya' as const, sunrises: [] },
        upperLimbRefracted: { kind: 'kshaya' as const, sunrises: [] },
      },
    })),
    {
      limb: 'tithi',
      index: 29,
      span: ['12-08 04:13:04.10', '12-09 06:21:51.49'],
      by: {
        hinduGeometric: { kind: 'neither', sunrises: ['12-08 06:22:52.50'] },
        discCentreRefracted: { kind: 'vriddhi', sunrises: ['12-08 06:20:22.95', '12-09 06:20:56.10'] },
        upperLimbRefracted: { kind: 'vriddhi', sunrises: ['12-08 06:19:10.41', '12-09 06:19:43.49'] },
      },
    },
    {
      limb: 'nakshatra',
      index: 21,
      span: ['12-13 06:12:28.36', '12-14 09:12:28.43'],
      by: {
        hinduGeometric: { kind: 'vriddhi', sunrises: ['12-13 06:25:38.13', '12-14 06:26:10.85'] },
        discCentreRefracted: { kind: 'vriddhi', sunrises: ['12-13 06:23:08.06', '12-14 06:23:40.70'] },
        upperLimbRefracted: { kind: 'vriddhi', sunrises: ['12-13 06:21:55.22', '12-14 06:22:27.82'] },
      },
    },
  ]

  it.each(Object.keys(DEFS) as Def[])('%s: the kṣaya and vṛddhi elements, their spans and their sunrises; nothing else is flagged', (def) => {
    const c = cycles[def]
    const expected = FLAGGED.filter((f) => f.by[def].kind !== 'neither').map((f) => `${f.limb} ${f.index} ${f.by[def].kind}`)
    expect(flagged(c).sort()).toEqual(expected.sort())
    for (const f of FLAGGED) {
      const e = element(c, f.limb, f.index)
      const what = `${def} ${f.limb} ${f.index}`
      within1s(e.start, at(f.span[0]), `${what} start`)
      within1s(e.end, at(f.span[1]), `${what} end`)
      expect(e.kshaya, `${what} kshaya`).toBe(f.by[def].kind === 'kshaya')
      expect(e.vriddhi, `${what} vriddhi`).toBe(f.by[def].kind === 'vriddhi')
      expect(e.sunrises.length, `${what} sunrises`).toBe(f.by[def].sunrises.length)
      e.sunrises.forEach((t, i) => within1s(t, at(f.by[def].sunrises[i] ?? ''), `${what} sunrise ${i}`))
    }
  })

  /** IR-PA §6.1 step 5: the sunrise fields of 2026-12-08 and 12-09. */
  const FIELDS: { def: Def; date: string; jd: number; elong: number; moonLon: number; yogaSum: number; udaya: [number, number, number]; near: string[] }[] = [
    { def: 'hinduGeometric', date: '2026-12-08', jd: 2461382.536718799, elong: 348.998037, moonLon: 220.693475, yogaSum: 92.388913, udaya: [29, 16, 6], near: [] },
    { def: 'hinduGeometric', date: '2026-12-09', jd: 2461383.537103829, elong: 0.011956, moonLon: 232.723697, yogaSum: 105.435438, udaya: [0, 17, 7], near: [] },
    { def: 'discCentreRefracted', date: '2026-12-08', jd: 2461382.534987833, elong: 348.978881, moonLon: 220.672561, yogaSum: 92.366241, udaya: [29, 16, 6], near: [] },
    {
      def: 'discCentreRefracted',
      date: '2026-12-09',
      jd: 2461383.535371481,
      elong: 359.992976,
      moonLon: 232.702957,
      yogaSum: 105.412938,
      udaya: [29, 17, 7],
      near: ['tithi:sunrise', 'karana:sunrise'],
    },
    { def: 'upperLimbRefracted', date: '2026-12-08', jd: 2461382.534148214, elong: 348.969589, moonLon: 220.662417, yogaSum: 92.355244, udaya: [29, 16, 6], near: [] },
    { def: 'upperLimbRefracted', date: '2026-12-09', jd: 2461383.534531085, elong: 359.983769, moonLon: 232.692896, yogaSum: 105.402023, udaya: [29, 17, 7], near: [] },
  ]

  it.each(FIELDS)('$def $date: the sunrise, its three angles, its udaya indices and its near-boundary entries', (f) => {
    const s = sunriseOn(cycles[f.def], f.date)
    within1s(s.jdUt, f.jd, 'sunrise')
    // 1 s of motion is under 2e-4° for each angle (λM at most 15.41°/d, Y under 16.5°/d)
    const angle = (a: number, b: number): number => Math.abs(((a - b + 540) % 360) - 180)
    expect(angle(s.elong, f.elong)).toBeLessThanOrEqual(2e-4)
    expect(angle(s.moonLon, f.moonLon)).toBeLessThanOrEqual(2e-4)
    expect(angle(s.yogaSum, f.yogaSum)).toBeLessThanOrEqual(2e-4)
    expect([s.udaya.tithi, s.udaya.nakshatra, s.udaya.yoga]).toEqual(f.udaya)
    expect(s.nearBoundary).toEqual(f.near)
  })

  it('INSTRUMENTS T1-01’s readout example, 2026-12-07 10:48 IST, is the hinduGeometric reading (sunrise 06:22): still to come, yoga Śiva and Indra kṣaya and Śravaṇa vṛddhi; the refracted definitions add Amāvāsyā vṛddhi (§6.1 step 4)', () => {
    const t = jdAt('2026-12-07 10:48', IST)
    const later = ['nakshatra 21 vriddhi', 'yoga 19 kshaya', 'yoga 25 kshaya']
    const expected: Record<Def, { sunrise: string; toCome: string[] }> = {
      hinduGeometric: { sunrise: '2026-12-07 06:22:19.24', toCome: later },
      discCentreRefracted: { sunrise: '2026-12-07 06:19:49.82', toCome: ['tithi 29 vriddhi', ...later] },
      upperLimbRefracted: { sunrise: '2026-12-07 06:18:37.34', toCome: ['tithi 29 vriddhi', ...later] },
    }
    for (const def of Object.keys(DEFS) as Def[]) {
      const c = cycleAt(CHENNAI, DEFS[def], t)
      expect(sunriseOn(c, '2026-12-07').udaya.tithi, def).toBe(28)
      within1s(sunriseOn(c, '2026-12-07').jdUt, jdAt(expected[def].sunrise, IST), `${def} sunrise of 12-07`)
      // the flagged elements still to come, or now (end after the instant), in cycle order
      const toCome = CYCLE_LIMBS.flatMap((l) => c[l].elements.filter((e) => e.end > t && (e.kshaya || e.vriddhi)).map((e) => `${l} ${e.index} ${e.kshaya ? 'kshaya' : 'vriddhi'}`))
      expect(toCome, def).toEqual(expected[def].toCome)
    }
    // the example's "today's sunrise 06:22" is the hinduGeometric sunrise to the minute; the refracted ones are 06:19 and 06:18
    expect(hhmmFloor(sunriseOn(cycleAt(CHENNAI, H, t), '2026-12-07').jdUt, IST)).toBe('06:22')
  })

  it('the 12-09 sunrise and the new moon: R-J at the app’s ΔT, 94.6 s after it (hinduGeometric), 55.1 s and 127.7 s before it (the refracted definitions), to 0.05 s; the derived gaps 94.3, 55.4 and 128.0 s to 1 s', () => {
    const nm = cycles.hinduGeometric.newMoons[1]
    const gap = (def: Def): number => dsec(sunriseOn(cycles[def], '2026-12-09').jdUt, nm)
    // INSTRUMENTS-PORT §5.3 R-J, printed to 0.1 s: the engine's ΔT is the app's, so only R-J's rounding (0.05 s) separates them
    const RJ_GAPS: Record<Def, number> = { hinduGeometric: 94.6, discCentreRefracted: -55.1, upperLimbRefracted: -127.7 }
    // IR-PA §6.1 step 5, derived with pyswisseph's built-in ΔT: 1 s, as every derived instant here
    const DERIVED_GAPS: Record<Def, number> = { hinduGeometric: 94.3, discCentreRefracted: -55.4, upperLimbRefracted: -128.0 }
    for (const def of Object.keys(DEFS) as Def[]) {
      const g = gap(def)
      expect(Math.abs(g - RJ_GAPS[def]), `${def}: gap ${g.toFixed(3)} s, R-J ${RJ_GAPS[def]} s`).toBeLessThanOrEqual(0.05)
      expect(Math.abs(g - DERIVED_GAPS[def]), `${def}: gap ${g.toFixed(3)} s, derived ${DERIVED_GAPS[def]} s`).toBeLessThanOrEqual(1)
    }
  })
})

describe('the nearBoundary shortcut (IR-PA §2.4)', () => {
  it('its rate bound: at 2257-01-01 13:17 UT, the derived fastest instant of 1800–2400, the Moon’s sidereal speed is a local maximum, above 15.4°/d and at most 15.41°/d, under ρ = 17°/d', () => {
    // derived: pyswisseph FLG_SPEED, sampled every 0.25 d over JD 2378500–2597600, refined to the minute: 15.401047°/d.
    // The scan is the spec's (§2.4); here the engine's speed must peak at that instant, 1 min and 0.25 d either side.
    const T = 2545413.0534722
    const speed = (t: number): number => siderealPosition(t, 'Mo', calendarSettings(H)).speedLon
    const v = speed(T)
    expect(v).toBeGreaterThan(15.4)
    expect(v).toBeLessThanOrEqual(15.41)
    expect(Math.abs(v - 15.401047)).toBeLessThanOrEqual(1e-5)
    for (const dt of [-0.25, -1 / 1440, 1 / 1440, 0.25]) expect(speed(T + dt), `speed at ${dt} d`).toBeLessThan(v)
  })
})

// ---------------------------------------------------------------------------------------------------
// External vectors (IR-PA §6.2): Drik Panchang under upperLimbRefracted with Lahiri (R-J)
// ---------------------------------------------------------------------------------------------------

describe('X1–X5: Drik Panchang, Chennai (geoname-id 1264527), 2026-11 and 2026-12, upperLimbRefracted (IR-PA §6.2)', () => {
  let c: PanchangaCycle
  let h: PanchangaCycle
  beforeAll(() => {
    c = cycleAt(CHENNAI, U, RJ)
    h = cycleAt(CHENNAI, H, RJ)
  })

  it('X1 (DRIK-DP3 2026-12-08, -09): sunrises 06:19 and 06:20; Amāvāsyā holds both (vṛddhi); the udaya limbs; the ends of Anurādhā, Jyeṣṭhā, Sukarmā, Dhṛti and of karaṇa Nāga', () => {
    const d8 = sunriseOn(c, '2026-12-08')
    const d9 = sunriseOn(c, '2026-12-09')
    nearMinutes(d8.jdUt, '2026-12-08 06:19', IST, TOL.sunrise, '12-08 sunrise')
    nearMinutes(d9.jdUt, '2026-12-09 06:20', IST, TOL.sunrise, '12-09 sunrise')
    // 12-08: "Amavasya upto Full Night", "Anuradha upto 06:16 PM", "Sukarma upto 08:07 AM"
    expect(d8.udaya).toEqual({ tithi: 29, nakshatra: 16, yoga: 6 })
    // 12-09: "Amavasya upto 06:21 AM", "Jyeshtha upto 09:00 PM", "Dhriti upto 08:40 AM", "Nagava upto 06:21 AM"
    expect(d9.udaya).toEqual({ tithi: 29, nakshatra: 17, yoga: 7 })
    expect(element(c, 'tithi', 29).vriddhi).toBe(true)
    nearMinutes(element(c, 'tithi', 29).end, '2026-12-09 06:21', IST, TOL.tithi, 'Amāvāsyā end')
    nearMinutes(element(c, 'nakshatra', 16).end, '2026-12-08 18:16', IST, TOL.nakshatra, 'Anurādhā end')
    nearMinutes(element(c, 'nakshatra', 17).end, '2026-12-09 21:00', IST, TOL.nakshatra, 'Jyeṣṭhā end')
    nearMinutes(element(c, 'yoga', 6).end, '2026-12-08 08:07', IST, TOL.yoga, 'Sukarmā end')
    nearMinutes(element(c, 'yoga', 7).end, '2026-12-09 08:40', IST, TOL.yoga, 'Dhṛti end')
    // PA4: karaṇa 59 is Nāga under the default order and ends with the tithi cycle (the new moon)
    expect(c.karana.names[59]).toBe('Naga')
    nearMinutes(c.tithi.end, '2026-12-09 06:21', IST, TOL.karana, 'Nāga end')
    // the convention divergence of R-J: under hinduGeometric Amāvāsyā holds one sunrise
    expect(element(h, 'tithi', 29).sunrises.length).toBe(1)
    expect(element(h, 'tithi', 29).vriddhi).toBe(false)
  })

  /**
   * X2 (DRIK-MP Chennai 2026-11, 2026-12): the tithi at each sunrise from Nov 10 to Dec 9, as printed: Pratipada …
   * Navami on Nov 18 and Nov 19, Nov 21 Ekadashi, Nov 22 Trayodashi, Nov 28 Chaturthi, Nov 29 Shashthi, Amavasya on
   * Dec 8 and Dec 9, otherwise one step a day (tithi indices 0 … 29).
   */
  const X2: [string, number][] = (() => {
    const out: [string, number][] = []
    let t = 0
    for (let i = 0; i < 30; i++) {
      const date = new Date(Date.UTC(2026, 10, 10 + i)).toISOString().slice(0, 10)
      out.push([date, t])
      if (date === '2026-11-18' || date === '2026-12-08') continue // repeated the next day
      t += date === '2026-11-21' || date === '2026-11-28' ? 2 : 1 // Dvādaśī and Pañcamī are skipped
    }
    return out
  })()

  it('X2 (DRIK-MP): the sunrise tithi of every day from Nov 10 to Dec 9; the tithi record has vṛddhi {8, 29} and kṣaya {11, 19}, nothing else', () => {
    expect(X2[0]).toEqual(['2026-11-10', 0])
    expect(X2[29]).toEqual(['2026-12-09', 29])
    for (const [date, tithi] of X2) expect(sunriseOn(c, date).udaya.tithi, date).toBe(tithi)
    const tithiFlags = flagged(c).filter((f) => f.startsWith('tithi '))
    expect(tithiFlags.sort()).toEqual(['tithi 11 kshaya', 'tithi 19 kshaya', 'tithi 29 vriddhi', 'tithi 8 vriddhi'])
  })

  it('X3 (DRIK-DP3 2026-11-18, -21, -28): Navamī vṛddhi; Dvādaśī and Pañcamī kṣaya with their printed ends', () => {
    nearMinutes(sunriseOn(c, '2026-11-18').jdUt, '2026-11-18 06:09', IST, TOL.sunrise, '11-18 sunrise')
    expect(sunriseOn(c, '2026-11-18').udaya.tithi).toBe(8) // "Navami upto Full Night"
    expect(element(c, 'tithi', 8).vriddhi).toBe(true)
    nearMinutes(sunriseOn(c, '2026-11-21').jdUt, '2026-11-21 06:10', IST, TOL.sunrise, '11-21 sunrise')
    nearMinutes(element(c, 'tithi', 10).end, '2026-11-21 06:31', IST, TOL.tithi, 'Ekādaśī end')
    nearMinutes(element(c, 'tithi', 11).end, '2026-11-22 04:56', IST, TOL.tithi, 'Dvādaśī end')
    expect(element(c, 'tithi', 11).kshaya).toBe(true)
    nearMinutes(sunriseOn(c, '2026-11-28').jdUt, '2026-11-28 06:14', IST, TOL.sunrise, '11-28 sunrise')
    nearMinutes(element(c, 'tithi', 18).end, '2026-11-28 06:39', IST, TOL.tithi, 'Caturthī end')
    nearMinutes(element(c, 'tithi', 19).end, '2026-11-29 03:56', IST, TOL.tithi, 'Pañcamī end')
    expect(element(c, 'tithi', 19).kshaya).toBe(true)
  })

  it('X4 (DRIK-MP; DRIK-DP3 2026-12-13): the sunrise nakṣatra of every day from Nov 22 to Dec 19, Śravaṇa vṛddhi, no kṣaya', () => {
    // Ashwini (0) on Nov 22 … one step a day, Shravana (21) on Dec 13 and Dec 14, … Revati (26) on Dec 19
    for (let i = 0; i < 28; i++) {
      const date = new Date(Date.UTC(2026, 10, 22 + i)).toISOString().slice(0, 10)
      expect(sunriseOn(c, date).udaya.nakshatra, date).toBe(i <= 21 ? i : i - 1)
    }
    nearMinutes(element(c, 'nakshatra', 20).end, '2026-12-13 06:12', IST, TOL.nakshatra, 'Uttarāṣāḍhā end (30:12+ on Dec 12)')
    nearMinutes(sunriseOn(c, '2026-12-13').jdUt, '2026-12-13 06:22', IST, TOL.sunrise, '12-13 sunrise')
    nearMinutes(element(c, 'nakshatra', 21).end, '2026-12-14 09:12', IST, TOL.nakshatra, 'Śravaṇa end')
    nearMinutes(c.nakshatra.end, '2026-12-19 15:58', IST, TOL.nakshatra, 'Revatī end (the cycle end)')
    expect(flagged(c).filter((f) => f.startsWith('nakshatra '))).toEqual(['nakshatra 21 vriddhi'])
  })

  it('X5 (DRIK-DP3 2026-12-20, -25): yoga Śiva and Indra kṣaya with their printed ends', () => {
    nearMinutes(sunriseOn(c, '2026-12-20').jdUt, '2026-12-20 06:26', IST, TOL.sunrise, '12-20 sunrise')
    nearMinutes(element(c, 'yoga', 18).end, '2026-12-20 08:10', IST, TOL.yoga, 'Parigha end')
    nearMinutes(element(c, 'yoga', 19).end, '2026-12-21 05:07', IST, TOL.yoga, 'Śiva end')
    nearMinutes(sunriseOn(c, '2026-12-25').jdUt, '2026-12-25 06:28', IST, TOL.sunrise, '12-25 sunrise')
    nearMinutes(element(c, 'yoga', 24).end, '2026-12-25 08:28', IST, TOL.yoga, 'Brahmā end')
    nearMinutes(element(c, 'yoga', 25).end, '2026-12-26 04:16', IST, TOL.yoga, 'Indra end')
    expect(element(c, 'yoga', 19).kshaya).toBe(true)
    expect(element(c, 'yoga', 25).kshaya).toBe(true)
  })
})

describe('X8, X9: Drik Panchang, New Delhi (geoname-id 1261481): a tithi and a nakṣatra kṣaya under both conventions (IR-PA §6.2)', () => {
  it('X8 (2026-04-20): Caturthī [07:28:00.83, 04-21 04:15:21.46) holds no sunrise', () => {
    const u = cycleAt(DELHI, U, jdAt('2026-04-20 12:00', IST))
    const h = cycleAt(DELHI, H, jdAt('2026-04-20 12:00', IST))
    nearMinutes(sunriseOn(u, '2026-04-20').jdUt, '2026-04-20 05:51', IST, TOL.sunrise, '04-20 sunrise') // "Sunrise 05:51"
    nearMinutes(element(u, 'tithi', 2).end, '2026-04-20 07:27', IST, TOL.tithi, 'Tṛtīyā end')
    nearMinutes(element(u, 'tithi', 3).end, '2026-04-21 04:14', IST, TOL.tithi, 'Caturthī end')
    for (const [c, sr] of [
      [u, ['2026-04-20 05:50:50.11', '2026-04-21 05:49:50.41']],
      [h, ['2026-04-20 05:54:41.19', '2026-04-21 05:53:41.84']],
    ] as const) {
      within1s(element(c, 'tithi', 3).start, jdAt('2026-04-20 07:28:00.83', IST), 'Caturthī start')
      within1s(element(c, 'tithi', 3).end, jdAt('2026-04-21 04:15:21.46', IST), 'Caturthī end')
      within1s(sunriseOn(c, '2026-04-20').jdUt, jdAt(sr[0], IST), 'sunrise 04-20')
      within1s(sunriseOn(c, '2026-04-21').jdUt, jdAt(sr[1], IST), 'sunrise 04-21')
      expect(element(c, 'tithi', 3).kshaya, c.sunriseDefinition).toBe(true)
    }
  })

  it('X9 (2025-12-06, -07): Ārdrā [08:48:47.67, 12-07 06:13:35.04) holds no sunrise', () => {
    const u = cycleAt(DELHI, U, jdAt('2025-12-06 12:00', IST))
    const h = cycleAt(DELHI, H, jdAt('2025-12-06 12:00', IST))
    nearMinutes(sunriseOn(u, '2025-12-06').jdUt, '2025-12-06 07:00', IST, TOL.sunrise, '12-06 sunrise')
    nearMinutes(sunriseOn(u, '2025-12-07').jdUt, '2025-12-07 07:01', IST, TOL.sunrise, '12-07 sunrise')
    nearMinutes(element(u, 'nakshatra', 4).end, '2025-12-06 08:48', IST, TOL.nakshatra, 'Mṛgaśiras end')
    nearMinutes(element(u, 'nakshatra', 5).end, '2025-12-07 06:13', IST, TOL.nakshatra, 'Ārdrā end')
    for (const [c, sr] of [
      [u, ['2025-12-06 07:00:08.13', '2025-12-07 07:00:51.52']],
      [h, ['2025-12-06 07:04:19.32', '2025-12-07 07:05:03.00']],
    ] as const) {
      within1s(element(c, 'nakshatra', 5).start, jdAt('2025-12-06 08:48:47.67', IST), 'Ārdrā start')
      within1s(element(c, 'nakshatra', 5).end, jdAt('2025-12-07 06:13:35.04', IST), 'Ārdrā end')
      within1s(sunriseOn(c, '2025-12-06').jdUt, jdAt(sr[0], IST), 'sunrise 12-06')
      within1s(sunriseOn(c, '2025-12-07').jdUt, jdAt(sr[1], IST), 'sunrise 12-07')
      expect(element(c, 'nakshatra', 5).kshaya, c.sunriseDefinition).toBe(true)
    }
  })
})

describe('panchanga §17.2 through the cycle record: New Delhi 2026-06-15 and 2026-06-05, under both conventions (IR-PA §6.2)', () => {
  it('2026-06-15: yoga Gaṇḍa [08:55:46, 06-16 04:39:12) and Pratipadā [08:24:10, 06-16 04:31:22) hold no sunrise (DRIK-DP: Gaṇḍa 08:56 → 04:39; Amāvāsyā → 08:23, Pratipadā → 04:30)', () => {
    for (const s of [U, H]) {
      const c = cycleAt(DELHI, s, jdAt('2026-06-15 12:00', IST))
      const what = c.sunriseDefinition
      const ganda = element(c, 'yoga', 9)
      within1s(ganda.start, jdAt('2026-06-15 08:55:46', IST), `${what} Gaṇḍa start`)
      within1s(ganda.end, jdAt('2026-06-16 04:39:12', IST), `${what} Gaṇḍa end`)
      nearMinutes(ganda.start, '2026-06-15 08:56', IST, TOL.yoga, `${what} Śūla end`)
      nearMinutes(ganda.end, '2026-06-16 04:39', IST, TOL.yoga, `${what} Gaṇḍa end`)
      expect(ganda.kshaya, `${what} Gaṇḍa kṣaya`).toBe(true)
      const pratipada = element(c, 'tithi', 0)
      within1s(pratipada.start, jdAt('2026-06-15 08:24:10', IST), `${what} Pratipadā start`)
      within1s(pratipada.end, jdAt('2026-06-16 04:31:22', IST), `${what} Pratipadā end`)
      nearMinutes(pratipada.start, '2026-06-15 08:23', IST, TOL.tithi, `${what} Amāvāsyā end`)
      nearMinutes(pratipada.end, '2026-06-16 04:30', IST, TOL.tithi, `${what} Pratipadā end`)
      expect(pratipada.kshaya, `${what} Pratipadā kṣaya`).toBe(true)
      expect([sunriseOn(c, '2026-06-15').udaya.yoga, sunriseOn(c, '2026-06-16').udaya.yoga], what).toEqual([8, 10])
    }
    nearMinutes(sunriseOn(cycleAt(DELHI, U, jdAt('2026-06-15 12:00', IST)), '2026-06-15').jdUt, '2026-06-15 05:23', IST, TOL.sunrise, 'sunrise 06-15')
  })

  it('2026-06-05: Śravaṇa `upto Full Night`, holding the sunrises of 06-05 and 06-06, ends 06-06 06:03:34', () => {
    for (const s of [U, H]) {
      const c = cycleAt(DELHI, s, jdAt('2026-06-05 12:00', IST))
      const what = c.sunriseDefinition
      const sravana = element(c, 'nakshatra', 21)
      within1s(sravana.end, jdAt('2026-06-06 06:03:34', IST), `${what} Śravaṇa end`)
      expect(sravana.vriddhi, `${what} Śravaṇa vṛddhi`).toBe(true)
      expect(sravana.sunrises, what).toEqual([sunriseOn(c, '2026-06-05').jdUt, sunriseOn(c, '2026-06-06').jdUt])
    }
    nearMinutes(sunriseOn(cycleAt(DELHI, U, jdAt('2026-06-05 12:00', IST)), '2026-06-05').jdUt, '2026-06-05 05:23', IST, TOL.sunrise, 'sunrise 06-05')
  })
})

// ---------------------------------------------------------------------------------------------------
// D2, D3 (derived): polar night and the poles
// ---------------------------------------------------------------------------------------------------

describe('D2: Tromsø, polar night, hinduGeometric (IR-PA §6.3)', () => {
  it('at 2026-11-12 13:00 CET: tithi and yoga unclassified, nakṣatra classified; 28 sunrises, the last without a next sunrise', () => {
    const c = cycleAt(TROMSO, H, 2461357.0)
    const cet = (s: string): number => jdAt(s, CET)
    within1s(c.tithi.start, cet('2026-11-09 08:02:07.29'), 'tithi start')
    within1s(c.tithi.end, cet('2026-12-09 01:51:51.49'), 'tithi end')
    within1s(c.nakshatra.start, cet('2026-10-25 14:52:19.29'), 'nakshatra start')
    within1s(c.nakshatra.end, cet('2026-11-22 01:25:08.32'), 'nakshatra end')
    within1s(c.yoga.start, cet('2026-11-06 00:39:45.57'), 'yoga start')
    within1s(c.yoga.end, cet('2026-12-01 07:45:14.50'), 'yoga end')
    expect(classifiedOf(c)).toEqual({ tithi: false, nakshatra: true, yoga: false })
    expect(c.polarUndefined).toBe(true)
    // tithi: unclassified, so no flag; Pratipadā counts two sunrises, indices 13–29 none
    const t0 = element(c, 'tithi', 0)
    expect(t0.sunrises.length).toBe(2)
    within1s(t0.sunrises[0], cet('2026-11-09 09:07:49.82'), 'tithi 0 sunrise 0')
    within1s(t0.sunrises[1], cet('2026-11-10 09:13:51.99'), 'tithi 0 sunrise 1')
    for (let i = 13; i <= 29; i++) expect(element(c, 'tithi', i).sunrises, `tithi ${i}`).toEqual([])
    expect(flagged(c)).toEqual(['nakshatra 3 kshaya', 'nakshatra 17 vriddhi'])
    within1s(element(c, 'nakshatra', 3).start, cet('2026-10-28 08:56:16.78'), 'Rohiṇī start')
    within1s(element(c, 'nakshatra', 3).end, cet('2026-10-29 06:41:45.46'), 'Rohiṇī end')
    const j = element(c, 'nakshatra', 17)
    within1s(j.start, cet('2026-11-11 07:08:23.90'), 'Jyeṣṭhā start')
    within1s(j.end, cet('2026-11-12 09:49:16.34'), 'Jyeṣṭhā end')
    within1s(j.sunrises[0], cet('2026-11-11 09:20:04.12'), 'Jyeṣṭhā sunrise 0')
    within1s(j.sunrises[1], cet('2026-11-12 09:26:27.52'), 'Jyeṣṭhā sunrise 1')
    expect(c.sunrises.length).toBe(28)
    within1s(c.sunrises[0]?.jdUt, cet('2026-10-26 07:54:32.41'), 'first sunrise')
    const last = c.sunrises[27]
    within1s(last?.jdUt, 2461366.915657298, 'last sunrise before the polar night (11-22 10:58:32.79 CET)')
    expect(last?.date).toBe('2026-11-22')
    expect(last?.nearBoundary).toEqual([])
  })

  it('§2.6: the unclassified tithi record withholds a flag the day record makes; Pratipadā holds the sunrises of 11-09 and 11-10, and the day record of 2026-11-09 has tithiVriddhi (R10)', () => {
    const c = cycleAt(TROMSO, H, 2461357.0)
    const t0 = element(c, 'tithi', 0)
    expect(c.tithi.classified).toBe(false)
    expect(t0.sunrises.length).toBe(2)
    expect(t0.vriddhi).toBe(false)
    // the day record of the element's first sunrise: an ordinary day, with both sunrises and the flag
    const rec = dayPanchanga('2026-11-09', TROMSO, H)
    expect(rec.flags.polarUndefined).toBe(false)
    expect([rec.sun.sunrise, rec.sun.nextSunrise]).toEqual(t0.sunrises)
    expect(rec.udayaTithi).toBe(0)
    expect(rec.tithiVriddhi).toBe(true)
  })

  it('the labels across the polar gap (§2.4): consecutive listed sunrises are one day apart, except 2026-11-22 → 2027-01-19, the windows without a sunrise', () => {
    const labels = new Map<number, string>()
    let jd = 2461357.0
    // every record from 2026-11-12 to past 2027-01-25, each call at the earliest end of the previous call's records
    while (jd < 2461431) {
      const c = cycleAt(TROMSO, H, jd)
      for (const s of c.sunrises) labels.set(s.jdUt, s.date)
      jd = Math.min(c.tithi.end, c.nakshatra.end, c.yoga.end)
    }
    const dates = [...labels.entries()].sort((x, y) => x[0] - y[0]).map(([, d]) => d)
    expect(dates).toContain('2027-01-25')
    const jumps = dates.flatMap((d, i) => (i > 0 && d !== nextDate(dates[i - 1] ?? '') ? [`${dates[i - 1] ?? ''} → ${d}`] : []))
    expect(jumps).toEqual(['2026-11-22 → 2027-01-19'])
  })

  it('at 2026-12-20 12:00 CET: all three records unclassified and no sunrise', () => {
    const c = cycleAt(TROMSO, H, 2461394.9583333)
    const cet = (s: string): number => jdAt(s, CET)
    within1s(c.tithi.start, cet('2026-12-09 01:51:51.49'), 'tithi start')
    within1s(c.tithi.end, cet('2027-01-07 21:24:23.61'), 'tithi end')
    within1s(c.nakshatra.start, cet('2026-12-19 11:28:14.38'), 'nakshatra start')
    within1s(c.nakshatra.end, cet('2027-01-15 19:21:18.21'), 'nakshatra end')
    within1s(c.yoga.start, cet('2026-12-01 07:45:14.50'), 'yoga start')
    within1s(c.yoga.end, cet('2026-12-26 19:52:35.50'), 'yoga end')
    expect(classifiedOf(c)).toEqual({ tithi: false, nakshatra: false, yoga: false })
    expect(c.sunrises).toEqual([])
    expect(c.polarUndefined).toBe(true)
    expect(flagged(c)).toEqual([])
    for (const l of CYCLE_LIMBS) for (const e of c[l].elements) expect(e.sunrises).toEqual([])
  })
})

describe('D3: the poles (IR-PA §6.4)', () => {
  it.each([NORTH_POLE, SOUTH_POLE])('$name: no sunrise; the records are D1’s in UT; all unclassified', (pole) => {
    const c = cycleAt(pole, H, RJ)
    const ut = (s: string): number => jdAt(s, GMT)
    within1s(c.tithi.start, ut('2026-11-09 07:02:07.29'), 'tithi start')
    within1s(c.tithi.end, ut('2026-12-09 00:51:51.49'), 'tithi end')
    within1s(c.nakshatra.start, ut('2026-11-22 00:25:08.32'), 'nakshatra start')
    within1s(c.nakshatra.end, ut('2026-12-19 10:28:14.38'), 'nakshatra end')
    within1s(c.yoga.start, ut('2026-12-01 06:45:14.50'), 'yoga start')
    within1s(c.yoga.end, ut('2026-12-26 18:52:35.50'), 'yoga end')
    expect(classifiedOf(c)).toEqual({ tithi: false, nakshatra: false, yoga: false })
    expect(c.sunrises).toEqual([])
    expect(c.polarUndefined).toBe(true)
    // the records do not depend on the place (I7)
    const chennai = cycleAt(CHENNAI, H, RJ)
    for (const l of CYCLE_LIMBS) {
      expect([c[l].start, c[l].end]).toEqual([chennai[l].start, chennai[l].end])
      expect(c[l].elements.map(({ start, end }) => [start, end])).toEqual(chennai[l].elements.map(({ start, end }) => [start, end]))
    }
  })

  /** IR-PA §5 (derived, hinduGeometric): each pole's one sunrise of the year, at its spring equinox (UT). */
  const EQUINOX = [
    { name: 'North Pole', pole: NORTH_POLE, jdUt: 2461120.0, date: '2026-03-20', at: '2026-03-20 14:45:57.75' },
    { name: 'South Pole', pole: SOUTH_POLE, jdUt: 2461306.5, date: '2026-09-23', at: '2026-09-23 00:05:13.53' },
  ]

  it.each(EQUINOX)('$name at its spring equinox: one sunrise, the only one of the 400 windows around it; all three records unclassified (§5)', (x) => {
    const n0 = Math.floor(jdAt(`${x.date} 12:00`, GMT) + 0.5) // k = 0 at longitude 0 on UTC: window n is the date of JDN n
    const windows = Array.from({ length: 400 }, (_, i) => n0 - 200 + i).filter((n) => canonicalSunrise(n, geoOf(x.pole), H) !== null)
    expect(windows).toEqual([n0])
    const c = cycleAt(x.pole, H, x.jdUt)
    expect(c.sunrises.map((s) => s.date)).toEqual([x.date])
    within1s(c.sunrises[0]?.jdUt, jdAt(x.at, GMT), `${x.name} sunrise`)
    expect(classifiedOf(c)).toEqual({ tithi: false, nakshatra: false, yoga: false })
    expect(c.polarUndefined).toBe(true)
    expect(flagged(c)).toEqual([])
  })
})

// ---------------------------------------------------------------------------------------------------
// D4 and X12: the karaṇa table (PA4); the refusal
// ---------------------------------------------------------------------------------------------------

describe('D4: the karaṇa table under both fixed orders (IR-PA §3, §6.5; X12)', () => {
  const SS: CalcSettings = mergeCalcSettings({ panchanga: { karana: { fixedOrder: 'suryaSiddhanta' } } })
  it('names, Viṣṭi and the fixed karaṇas', () => {
    const def = cycleAt(CHENNAI, H, RJ).karana
    const ss = cycleAt(CHENNAI, SS, RJ).karana
    expect(def.fixedOrder).toBe('shakuniChatushpadaNaga')
    expect(ss.fixedOrder).toBe('suryaSiddhanta')
    for (const k of [def, ss]) {
      expect(k.names.length).toBe(60)
      expect([k.names[0], k.names[1], k.names[7], k.names[8], k.names[56]]).toEqual(['Kimstughna', 'Bava', 'Vishti', 'Bava', 'Vishti'])
      expect(k.names.slice(1, 8)).toEqual(['Bava', 'Balava', 'Kaulava', 'Taitila', 'Gara', 'Vanija', 'Vishti'])
      expect(k.vishti.flatMap((v, i) => (v ? [i] : []))).toEqual([7, 14, 21, 28, 35, 42, 49, 56])
      expect(k.fixed.flatMap((v, i) => (v ? [i] : []))).toEqual([0, 57, 58, 59])
      for (let i = 1; i <= 56; i++) expect(k.names[i]).toBe(k.names[((i - 1) % 7) + 1]) // SS 2.68: eight times a month
    }
    // X12 (DRIK-DP 2024-10-31, 2024-11-01; panchanga §6): "Shakuni" → 15:52, "Chatushpada" → 05:06, "Nagava" → 18:16
    expect(def.names.slice(57)).toEqual(['Shakuni', 'Chatushpada', 'Naga'])
    // SS 2.67 (Burgess: Shakuni, Naga, Chatushpada, Kimstughna)
    expect(ss.names.slice(57)).toEqual(['Shakuni', 'Naga', 'Chatushpada'])
    expect(ss.names.slice(0, 57)).toEqual(def.names.slice(0, 57))
  })
})

describe('the refusal (IR-PA §1, §6.5)', () => {
  const refuse = (jdUt: number): void => {
    let err: unknown
    try {
      cycleAt(CHENNAI, H, jdUt)
    } catch (e) {
      err = e
    }
    expect(err).toBeInstanceOf(TimeError)
    expect((err as TimeError).code).toBe('INVALID_INPUT')
    expect((err as TimeError).message).toBe('request.jdUt: the pañcāṅga cycle needs 70 days of ephemeris on each side of the instant')
  }
  it('70 days of ephemeris on each side: JD_UT_MIN + 69.9 and JD_UT_MAX − 69.9 refused, ± 70 accepted', () => {
    refuse(JD_UT_MIN + 69.9)
    refuse(JD_UT_MAX - 69.9)
    for (const jd of [JD_UT_MIN + 70, JD_UT_MAX - 70]) {
      const c = cycleAt(CHENNAI, H, jd)
      for (const l of CYCLE_LIMBS) expect(c[l].start <= jd && jd < c[l].end, `${jd} ${l}`).toBe(true)
    }
  })
})

// ---------------------------------------------------------------------------------------------------
// A boundary instant; cancellation
// ---------------------------------------------------------------------------------------------------

describe('a boundary instant (IR-PA §2.1, §5)', () => {
  it('the computed end of a record asks for the next cycle, which starts within 10 ms of it', () => {
    const c = cycleAt(CHENNAI, H, RJ)
    for (const l of CYCLE_LIMBS) {
      const next = cycleAt(CHENNAI, H, c[l].end)[l]
      expect(Math.abs(dsec(next.start, c[l].end)), l).toBeLessThanOrEqual(0.01)
      expect(next.start <= c[l].end && c[l].end < next.end, `${l} I1`).toBe(true)
      expect(next.elements[0]?.index).toBe(0)
    }
  })

  it('an element boundary inside the cycle belongs to the later element, and the cycle is unchanged within 10 ms', () => {
    const c = cycleAt(CHENNAI, H, RJ)
    const e = element(c, 'tithi', 8)
    const at = cycleAt(CHENNAI, H, e.start)
    expect(Math.abs(dsec(at.tithi.start, c.tithi.start))).toBeLessThanOrEqual(0.01)
    expect(Math.abs(dsec(element(at, 'tithi', 8).start, e.start))).toBeLessThanOrEqual(0.01)
  })
})

describe('the date label (IR-PA §2.4; astro-core §6.4.1 G1)', () => {
  /**
   * Vorkuta, 67.4974 N 64.0611 E, on Moscow time (UTC+3 all year since 2014), 1 h 16 min behind its local mean time
   * (UTC+4:16): δ = 180 − 4·64.0611 = −76.2 min (astro-core §6.4.1).
   */
  const VORKUTA: Place = { name: 'Vorkuta', lat: 67.4974, lon: 64.0611, elevation: 0, tz: 'Europe/Moscow' }
  const MSK = 3

  it('Vorkuta, July 2020, hinduGeometric: a sunrise before civil midnight is labelled with the next civil date, the Vedic day it starts, whose day record has it', () => {
    const c = cycleAt(VORKUTA, H, jdAt('2020-07-08 12:00', MSK))
    const early = c.sunrises.filter((s) => localDate(s.jdUt, MSK) !== s.date)
    // derived (IR-PA §2.4): the labels 2020-07-08 … 07-14, from 07-07 23:03:34.60 to 07-13 23:55:54.52 MSK
    expect(early.map((s) => s.date)).toEqual(['2020-07-08', '2020-07-09', '2020-07-10', '2020-07-11', '2020-07-12', '2020-07-13', '2020-07-14'])
    within1s(early[0]?.jdUt, jdAt('2020-07-07 23:03:34.60', MSK), 'the sunrise labelled 2020-07-08')
    within1s(early.at(-1)?.jdUt, jdAt('2020-07-13 23:55:54.52', MSK), 'the sunrise labelled 2020-07-14')
    for (const s of early) {
      const civil = localDate(s.jdUt, MSK)
      expect(s.date, `the sunrise at ${civil} ${hhmmFloor(s.jdUt, MSK)} MSK`).toBe(nextDate(civil))
      expect(dayPanchanga(s.date, VORKUTA, H).sun.sunrise, s.date).toBe(s.jdUt)
    }
  })
})

describe('a sunrise before local mean midnight (IR-PA §5, §6.6; astro-core §6.4.1 kind (b))', () => {
  /** Norilsk, 69.3558 N 88.1893 E, on Krasnoyarsk time (UTC+7), 67 min ahead of its local mean time (E5-VD-15). */
  const NORILSK: Place = { name: 'Norilsk', lat: 69.3558, lon: 88.1893, elevation: 0, tz: 'Asia/Krasnoyarsk' }
  const KRAT = 7

  it('Norilsk, 2031-05-24, hinduGeometric: listed and labelled with the day it starts; that day’s record has no sunrise, and the day before has it as its next sunrise', () => {
    const c = cycleAt(NORILSK, H, jdAt('2031-05-24 12:00', KRAT))
    // E5-VD-15 (JPL Horizons, geocentric): 2031-05-23 18:07:09.9 UT, 4.7 s before the local mean midnight of 05-24
    const R = 2463010.2549757
    const i = c.sunrises.findIndex((s) => Math.abs(dsec(s.jdUt, R)) <= 10)
    const s = c.sunrises[i]
    if (s === undefined) throw new Error('the 2031-05-24 sunrise is not listed')
    expect(hhmmFloor(s.jdUt, KRAT)).toBe('01:07')
    expect(localDate(s.jdUt, KRAT)).toBe('2031-05-24')
    expect(s.date).toBe('2031-05-24')
    // the midnight sun follows: no next sunrise, so no near check (§2.4)
    expect(c.sunrises[i + 1]).toBeUndefined()
    expect(s.nearBoundary).toEqual([])
    expect(c.polarUndefined).toBe(true)
    const day = dayPanchanga('2031-05-24', NORILSK, H)
    expect([day.sun.sunrise, day.flags.polarUndefined]).toEqual([null, true])
    const before = dayPanchanga('2031-05-23', NORILSK, H)
    expect(before.sun.sunrise).toBe(c.sunrises[i - 1]?.jdUt)
    expect(c.sunrises[i - 1]?.date).toBe('2031-05-23')
    expect(before.sun.nextSunrise).toBe(s.jdUt)
  })
})

describe('cancellation (IR-PA §1)', () => {
  it('a signal already aborted throws CANCELLED', () => {
    let err: unknown
    try {
      panchangaCycle({ place: CHENNAI, settings: H, jdUt: RJ }, { signal: { aborted: true } })
    } catch (e) {
      err = e
    }
    expect(err).toBeInstanceOf(TransitError)
    expect((err as TransitError).code).toBe('CANCELLED')
    expect((err as TransitError).message).toBe('The pañcāṅga cycle was cancelled')
  })

  it('a signal aborted during the sunrise searches stops the entry', () => {
    let polls = 0
    const signal = {
      get aborted(): boolean {
        polls += 1
        return polls > 5 // after the three root chains and two sunrise searches
      },
    }
    expect(() => panchangaCycle({ place: CHENNAI, settings: H, jdUt: RJ }, { signal })).toThrow('The pañcāṅga cycle was cancelled')
    // three root-chain polls, then the third sunrise search's
    expect(polls).toBe(6)
  })
})

// ---------------------------------------------------------------------------------------------------
// I1–I7 (IR-PA §2.8) on weekly cycles of 2025–2027
// ---------------------------------------------------------------------------------------------------

/** Every 7th day of 2025–2027, at 12:00 UT. */
const WEEKS: number[] = Array.from({ length: 157 }, (_, k) => 2460677 + 7 * k)

/** One weekly cycle. */
interface Sweep {
  jdUt: number
  cycle: PanchangaCycle
}

/** The limb's vṛddhi flag of a day record. */
const dayVriddhi = (rec: DayPanchanga, limb: CycleLimb): boolean =>
  limb === 'tithi' ? rec.tithiVriddhi : limb === 'nakshatra' ? rec.nakshatraVriddhi : rec.yogaVriddhi

/** The smallest |end − sunrise| over the element's two ends and the listed sunrises, in seconds (I3's exception). */
function boundaryMargin(c: PanchangaCycle, e: CycleElement): number {
  return Math.min(...c.sunrises.flatMap((s) => [Math.abs(dsec(e.start, s.jdUt)), Math.abs(dsec(e.end, s.jdUt))]))
}

describe('I1–I7 on weekly cycles of 2025–2027 (IR-PA §2.8)', () => {
  const PLACES: Place[] = [CHENNAI, DELHI, LONDON, TROMSO, NORTH_POLE, SOUTH_POLE]
  const CONVENTIONS = { hinduGeometric: H, upperLimbRefracted: U } as const

  it('WEEKS is every 7th day from 2025-01-01 to 2027-12-29', () => {
    expect(WEEKS[0]).toBe(2460677) // 2025-01-01 12:00 UT
    expect(WEEKS[156]).toBe(2461769) // 2027-12-29 12:00 UT
  })

  describe.each(PLACES)('$name', (place) => {
    const sweeps = new Map<string, Sweep[]>()
    const sweep = (conv: keyof typeof CONVENTIONS): Sweep[] => {
      let s = sweeps.get(conv)
      if (s === undefined) {
        s = WEEKS.map((jdUt) => ({ jdUt, cycle: cycleAt(place, CONVENTIONS[conv], jdUt) }))
        sweeps.set(conv, s)
      }
      return s
    }

    it.each(Object.keys(CONVENTIONS) as (keyof typeof CONVENTIONS)[])('%s: I1 tiling, I5 new moons, I6 sunrise order', (conv) => {
      const C = calendarSettings(CONVENTIONS[conv])
      for (const { jdUt, cycle: c } of sweep(conv)) {
        for (const l of CYCLE_LIMBS) {
          const r = c[l]
          expect(r.elements.map((e) => e.index)).toEqual(Array.from({ length: l === 'tithi' ? 30 : 27 }, (_, i) => i))
          expect(r.elements[0]?.start).toBe(r.start)
          expect(r.elements.at(-1)?.end).toBe(r.end)
          r.elements.forEach((e, i) => {
            expect(e.start < e.end).toBe(true)
            if (i > 0) expect(e.start).toBe(r.elements[i - 1]?.end)
          })
          expect(r.start <= jdUt && jdUt < r.end, `${jdUt} ${l}`).toBe(true)
          // I6: each element's sunrises are a sublist of the list
          const listed = new Set(c.sunrises.map((s) => s.jdUt))
          for (const e of r.elements) for (const t of e.sunrises) expect(listed.has(t)).toBe(true)
        }
        expect(c.newMoons).toEqual([c.tithi.start, c.tithi.end])
        expect(Math.abs(dsec(c.newMoons[0], newMoonAtOrBefore(jdUt, C)))).toBeLessThanOrEqual(0.01)
        expect(Math.abs(dsec(c.newMoons[1], nextNewMoon(jdUt, C)))).toBeLessThanOrEqual(0.01)
        c.sunrises.forEach((s, i) => {
          if (i > 0) expect(s.jdUt > (c.sunrises[i - 1]?.jdUt ?? Infinity)).toBe(true)
        })
      }
    })

    it('I7: the records are the same under both conventions, bit for bit; so are they with P, T and useElevation changed', () => {
      const h = sweep('hinduGeometric')
      const u = sweep('upperLimbRefracted')
      const spans = (c: PanchangaCycle): number[][] => CYCLE_LIMBS.flatMap((l) => [[c[l].start, c[l].end], ...c[l].elements.map((e) => [e.start, e.end])])
      h.forEach((x, i) => expect(spans(x.cycle)).toEqual(spans(u[i]?.cycle as PanchangaCycle)))
      const other = mergeCalcSettings({ core: { sunrise: { definition: 'discCentreRefracted', pressureHPa: 900, temperatureC: -20, useElevation: true } } })
      const first = h[0]
      if (first === undefined) throw new Error('unreachable')
      expect(spans(cycleAt({ ...place, elevation: 2000 }, other, first.jdUt))).toEqual(spans(first.cycle))
    })

    it.each(Object.keys(CONVENTIONS) as (keyof typeof CONVENTIONS)[])(
      '%s: I2–I4 against the day records (the sunrise of each weekly instant’s date, and every flagged element)',
      (conv) => {
        const s = CONVENTIONS[conv]
        const days = new Map<string, DayPanchanga>()
        const dayOf = (date: string): DayPanchanga => {
          let d = days.get(date)
          if (d === undefined) {
            d = dayPanchanga(date, place, s)
            days.set(date, d)
          }
          return d
        }
        /** The day record whose sunrise is R (I2–I4 apply only where it exists). */
        const recordOf = (sr: PanchangaCycle['sunrises'][number]): DayPanchanga | null => {
          const rec = dayOf(sr.date)
          return rec.sun.sunrise === sr.jdUt ? rec : null
        }
        type ListEntry = { index: number; start: number; end: number; kshaya: boolean }
        /**
         * I2 and I4 at the day record of a listed sunrise, and I3 for the elements that record reads: the element at the
         * sunrise when the sunrise is its first, and every kṣaya entry of the record's lists.
         */
        const checkSunrise = (x: Sweep, sr: PanchangaCycle['sunrises'][number]): void => {
          const rec = recordOf(sr)
          if (rec === null) return
          const c = x.cycle
          const what = `${place.name} ${conv} ${sr.date}`
          // I4: udaya and the `:sunrise` near-boundary entries
          expect([rec.udayaTithi, rec.udayaNakshatra, rec.udayaYoga], what).toEqual([sr.udaya.tithi, sr.udaya.nakshatra, sr.udaya.yoga])
          expect(sr.nearBoundary, what).toEqual(rec.flags.nearBoundary.filter((f) => f.endsWith(':sunrise')))
          for (const l of CYCLE_LIMBS) {
            const r = c[l]
            const list = rec[l] as ListEntry[]
            const first = list[0]
            if (first === undefined) throw new Error(`${what}: empty ${l} list`)
            // I2: inside the record, the list entry at the udaya index is the cycle element within 1 s
            if (sr.jdUt >= r.start && sr.jdUt < r.end) {
              const e = element(c, l, sr.udaya[l])
              expect(first.index, `${what} ${l} udaya`).toBe(e.index)
              expect(Math.abs(dsec(first.start, e.start)), `${what} ${l} ${e.index} start`).toBeLessThanOrEqual(1)
              expect(Math.abs(dsec(first.end, e.end)), `${what} ${l} ${e.index} end`).toBeLessThanOrEqual(1)
              // I3 (vṛddhi): the day record of the element's first sunrise
              if (r.classified && e.sunrises[0] === sr.jdUt && dayVriddhi(rec, l) !== e.vriddhi) {
                expect(boundaryMargin(c, e), `${what} ${l} ${e.index} vṛddhi`).toBeLessThan(0.01)
              }
            }
            // I2 and I3 (kṣaya): every kṣaya entry inside the record matches a cycle element, which is kṣaya
            for (const k of list.filter((y) => y.kshaya && y.start >= r.start && y.end <= r.end)) {
              const e = element(c, l, k.index)
              expect(Math.abs(dsec(k.start, e.start)), `${what} ${l} ${k.index} kṣaya start`).toBeLessThanOrEqual(1)
              expect(Math.abs(dsec(k.end, e.end)), `${what} ${l} ${k.index} kṣaya end`).toBeLessThanOrEqual(1)
              if (r.classified && !e.kshaya) expect(boundaryMargin(c, e), `${what} ${l} ${e.index} kṣaya`).toBeLessThan(0.01)
            }
          }
          checked++
        }
        let checked = 0
        for (const x of sweep(conv)) {
          const c = x.cycle
          // the sunrise of the weekly instant's Vedic day
          const own = c.sunrises.filter((y) => y.jdUt <= x.jdUt).at(-1)
          if (own !== undefined) checkSunrise(x, own)
          // I3 for every flagged element of a classified record, from the day record it reads
          for (const l of CYCLE_LIMBS) {
            if (!c[l].classified) continue
            for (const e of c[l].elements) {
              if (e.vriddhi) {
                // checkSunrise compares the flag at the element's first sunrise
                const sr = c.sunrises.find((y) => y.jdUt === e.sunrises[0])
                if (sr === undefined) throw new Error(`${place.name} ${l} ${e.index}: first sunrise not listed`)
                checkSunrise(x, sr)
              }
              if (e.kshaya) {
                const before = c.sunrises.filter((y) => y.jdUt < e.start).at(-1)
                if (before === undefined) continue // the record's first element, before every listed sunrise
                const rec = recordOf(before)
                if (rec === null) continue
                const entry = (rec[l] as ListEntry[]).find((y) => y.index === e.index && Math.abs(dsec(y.start, e.start)) <= 1)
                if (entry?.kshaya !== true) expect(boundaryMargin(c, e), `${place.name} ${before.date} ${l} ${e.index} kṣaya`).toBeLessThan(0.01)
                checkSunrise(x, before)
              }
            }
          }
        }
        if (place.lat !== 90 && place.lat !== -90) expect(checked).toBeGreaterThan(150)
      },
    )
  })
})

// ---------------------------------------------------------------------------------------------------
// §7: the almanac comparison (DRIK-MP, DRIK-DP3) at New Delhi and London, 2025–2027
// ---------------------------------------------------------------------------------------------------

interface DrikConvention {
  sunrise: string
  ayanamsa: string
}
interface DrikPage {
  place: string
  url: string
  accessed: string
  convention: DrikConvention
}
interface DrikFixture {
  convention: DrikConvention
  places: { name: string; geonameId: number; lat: number; lon: number; tz: string }[]
  monthPages: (DrikPage & { month: string; days: string[] })[]
  dayPages: (DrikPage & { date: string; sunrise: string; yoga?: string; tithi?: string; nakshatra?: string })[]
  notRead: { reason: string; dayPages: Record<string, string[]>; boundaryEnds: { place: string; date: string; limb: CycleLimb; page: string }[] }
  boundaryCases: {
    place: string
    date: string
    limb: CycleLimb
    /** The element whose end is the boundary in dispute, in Drik's spelling (a tithi with its pakṣa). */
    element: string
    drik: string
    engine: string
    /** Minutes from the element's end to the nearer of the date's sunrise and next sunrise (derived: the oracle's day_panchanga). */
    margin: number
    printed: { sunrise: PrintedTime | null; end: PrintedTime | null; note?: string }
  }[]
}
/** A printed time `HH:MM` on the 24-hour clock of the date `on` ('30:04+' is 06:04 the next day), and where it is printed. */
interface PrintedTime {
  on: string
  time: string
  source: 'DRIK-MP' | 'DRIK-DP3'
}

const DRIK = JSON.parse(readFileSync(resolve('test/fixtures/panchanga-cycle/drik-2025-2027.json'), 'utf8')) as DrikFixture
const DRIK_PLACES: Record<string, Place> = { 'New Delhi': DELHI, London: LONDON }

/** Drik's spellings, in index order (tithi: the 14 names of a pakṣa before Pūrṇimā and Amāvāsyā). */
const DRIK_TITHI = ['Pratipada', 'Dwitiya', 'Tritiya', 'Chaturthi', 'Panchami', 'Shashthi', 'Saptami', 'Ashtami', 'Navami', 'Dashami', 'Ekadashi', 'Dwadashi', 'Trayodashi', 'Chaturdashi']
const DRIK_NAKSHATRA = [
  'Ashwini', 'Bharani', 'Krittika', 'Rohini', 'Mrigashira', 'Ardra', 'Punarvasu', 'Pushya', 'Ashlesha', 'Magha', 'P Phalguni', 'U Phalguni', 'Hasta', 'Chitra',
  'Swati', 'Vishakha', 'Anuradha', 'Jyeshtha', 'Mula', 'P Ashadha', 'U Ashadha', 'Shravana', 'Dhanishtha', 'Shatabhisha', 'P Bhadrapada', 'U Bhadrapada', 'Revati',
]
const DRIK_YOGA = [
  'Vishkambha', 'Priti', 'Ayushman', 'Saubhagya', 'Shobhana', 'Atiganda', 'Sukarma', 'Dhriti', 'Shula', 'Ganda', 'Vriddhi', 'Dhruva', 'Vyaghata', 'Harshana',
  'Vajra', 'Siddhi', 'Vyatipata', 'Variyana', 'Parigha', 'Shiva', 'Siddha', 'Sadhya', 'Shubha', 'Shukla', 'Brahma', 'Indra', 'Vaidhriti',
]

function nameIndex(names: readonly string[], name: string, what: string): number {
  const i = names.indexOf(name)
  if (i < 0) throw new Error(`unknown ${what} ${name}`)
  return i
}

/** "Dwitiya Shukla" → 1, "Purnima Shukla" → 14, "Pratipada Krishna" → 15, "Amavasya Krishna" → 29. */
function drikTithi(s: string): number {
  const m = /^(\S+) (Shukla|Krishna)$/.exec(s)
  if (m === null) throw new Error(`bad tithi ${s}`)
  if (m[1] === 'Purnima') return 14
  if (m[1] === 'Amavasya') return 29
  return nameIndex(DRIK_TITHI, m[1] ?? '', 'tithi') + (m[2] === 'Shukla' ? 0 : 15)
}

/** The zone's UTC offset in minutes at an instant (ms since the epoch), from the platform's time-zone data. */
function zoneOffsetMinutes(tz: string, ms: number): number {
  const name = new Intl.DateTimeFormat('en-US', { timeZone: tz, timeZoneName: 'longOffset' }).formatToParts(ms).find((p) => p.type === 'timeZoneName')?.value ?? ''
  const m = /^GMT(?:([+-])(\d{2}):(\d{2}))?$/.exec(name)
  if (m === null) throw new Error(`offset of ${tz}: ${name}`)
  return m[1] === undefined ? 0 : (m[1] === '-' ? -1 : 1) * (Number(m[2]) * 60 + Number(m[3]))
}

/**
 * A printed civil time `HH:MM` of `date` in zone `tz` as JD UT. HH runs past 23 on DRIK-MP's 24-hour clock ('27:04+'
 * is 03:04 the next day). The offset is the one in force at the instant (London's BST ends inside some such times).
 */
function printedJd(date: string, hhmm: string, tz: string): number {
  const d = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date)
  const t = /^(\d{2}):(\d{2})\+?$/.exec(hhmm)
  if (d === null || t === null) throw new Error(`bad printed time ${date} ${hhmm}`)
  const wall = Date.UTC(Number(d[1]), Number(d[2]) - 1, Number(d[3])) + (Number(t[1]) * 60 + Number(t[2])) * 60_000
  const utc = wall - zoneOffsetMinutes(tz, wall - zoneOffsetMinutes(tz, wall) * 60_000) * 60_000
  return utc / 86_400_000 + 2440587.5
}

/** The date after `date` (YYYY-MM-DD). */
function nextDate(date: string): string {
  const t = new Date(`${date}T00:00:00Z`)
  t.setUTCDate(t.getUTCDate() + 1)
  return t.toISOString().slice(0, 10)
}

interface DrikDay {
  tithi: number
  nakshatra: number
  /** The printed end of the sunrise nakṣatra; null when it lasts past the next sunrise. */
  nakshatraEnd: string | null
}

/** The sunrise tithi and nakṣatra of every transcribed date of a place: the month cells, and a day page that fills a missing cell. */
function drikDays(place: string): Map<string, DrikDay> {
  const out = new Map<string, DrikDay>()
  const add = (date: string, tithi: string, nakshatra: string): void => {
    const m = /^(.+?)(?: (\d{2}:\d{2}\+?))?$/.exec(nakshatra)
    if (m === null) throw new Error(`bad nakṣatra ${nakshatra}`)
    expect(out.has(date), `${place} ${date} transcribed twice`).toBe(false)
    out.set(date, { tithi: drikTithi(tithi), nakshatra: nameIndex(DRIK_NAKSHATRA, m[1] ?? '', 'nakṣatra'), nakshatraEnd: m[2] ?? null })
  }
  for (const p of DRIK.monthPages.filter((x) => x.place === place)) {
    for (const line of p.days) {
      const m = /^(\d{2}) (\S+ \S+) \| (.+)$/.exec(line)
      if (m === null) throw new Error(`bad cell ${p.month}: ${line}`)
      add(`${p.month}-${m[1]}`, m[2] ?? '', m[3] ?? '')
    }
  }
  for (const p of DRIK.dayPages.filter((x) => x.place === place && x.tithi !== undefined)) add(p.date, p.tithi ?? '', p.nakshatra ?? '')
  return out
}

/** The records of a place walked across 2025–2027, and every listed sunrise by its date label. */
interface CycleWalk {
  sunrises: Map<string, PanchangaCycle['sunrises'][number]>
  records: Record<CycleLimb, CycleRecord[]>
}

/**
 * Each call is made at the earliest end of the previous call's three records, so every record of every limb is
 * visited, and every sunrise of [first start, last end) is listed by some call (§2.3: the list holds every sunrise of
 * [T0, T1)).
 */
function walkCycles(place: Place): CycleWalk {
  const sunrises = new Map<string, PanchangaCycle['sunrises'][number]>()
  const records: CycleWalk['records'] = { tithi: [], nakshatra: [], yoga: [] }
  const until = 2461771 // 2027-12-31 12:00 UT
  let jd = 2460676 // 2024-12-31 12:00 UT
  while (jd <= until) {
    const c = cycleAt(place, U, jd)
    expect(classifiedOf(c), `${place.name} ${jd}`).toEqual({ tithi: true, nakshatra: true, yoga: true })
    for (const s of c.sunrises) {
      const seen = sunrises.get(s.date)
      if (seen === undefined) sunrises.set(s.date, s)
      else expect(s.jdUt, `${place.name} ${s.date}: R(n) is the same in every call`).toBe(seen.jdUt)
    }
    for (const l of CYCLE_LIMBS) {
      const r = c[l]
      const last = records[l].at(-1)
      if (last !== undefined && Math.abs(dsec(r.start, last.start)) <= 1) continue
      // consecutive records meet within the 10 ms root tolerance: the walk leaves no gap
      if (last !== undefined) expect(Math.abs(dsec(r.start, last.end)), `${place.name} ${l} records meet`).toBeLessThanOrEqual(0.01)
      records[l].push(r)
    }
    jd = Math.min(c.tithi.end, c.nakshatra.end, c.yoga.end)
  }
  return { sunrises, records }
}

/** The civil dates of 2025–2027 (§7's range). */
const inRange = (date: string): boolean => date >= '2025-01-01' && date <= '2027-12-31'

/** The date before `date` (YYYY-MM-DD). */
function previousDate(date: string): string {
  const t = new Date(`${date}T00:00:00Z`)
  t.setUTCDate(t.getUTCDate() - 1)
  return t.toISOString().slice(0, 10)
}

/**
 * IR-PA §7's yoga sets of a place under `upperLimbRefracted`, from the walk's yoga records. By I3 their flags are the
 * day records' (a day lists a kṣaya yoga when its sunrise is the last before the yoga's start; a vṛddhi begins on the
 * day of the yoga's first sunrise).
 * - `kshaya`, `vriddhi`: the days whose list holds a yoga kṣaya, and the days that begin a yoga vṛddhi;
 * - `near`: the days with a yoga boundary within 4 min of either sunrise (sr0, or sr1 = the next day's sunrise);
 * - `control`: per month, the 15th, or the next day in none of the sets above.
 */
function yogaSets(walk: CycleWalk): Record<'kshaya' | 'vriddhi' | 'near' | 'control', Set<string>> {
  const sorted = [...walk.sunrises.values()].sort((a, b) => a.jdUt - b.jdUt)
  const kshaya = new Set<string>()
  const vriddhi = new Set<string>()
  const near = new Set<string>()
  for (const e of walk.records.yoga.flatMap((r) => r.elements)) {
    if (e.vriddhi) vriddhi.add(sorted.find((s) => s.jdUt === e.sunrises[0])?.date ?? '')
    if (e.kshaya) kshaya.add(sorted.filter((s) => s.jdUt < e.start).at(-1)?.date ?? '')
    sorted.forEach((s, i) => {
      if (Math.min(Math.abs(e.start - s.jdUt), Math.abs(e.end - s.jdUt)) * 1440 >= 4) return
      near.add(s.date)
      if (i > 0) near.add(sorted[i - 1]?.date ?? '')
    })
  }
  const only = (xs: Set<string>): Set<string> => new Set([...xs].filter(inRange))
  const flagged = new Set([...only(kshaya), ...only(vriddhi), ...only(near)])
  const control = new Set<string>()
  for (const y of [2025, 2026, 2027]) {
    for (let m = 1; m <= 12; m++) {
      let date = `${y}-${String(m).padStart(2, '0')}-15`
      while (flagged.has(date)) date = nextDate(date)
      control.add(date)
    }
  }
  return { kshaya: only(kshaya), vriddhi: only(vriddhi), near: only(near), control }
}

/**
 * IR-PA §7's coverage table (derived with the oracle's `day_panchanga` on every civil date): the days whose list holds
 * a yoga kṣaya, and the days that begin a yoga vṛddhi, under `upperLimbRefracted`.
 */
const YOGA_DAY_COUNTS: Record<string, { kshaya: number; vriddhi: number }> = {
  'New Delhi': { kshaya: 77, vriddhi: 9 },
  London: { kshaya: 76, vriddhi: 7 },
}

/** The named boundary case of a disagreement, if any. */
const boundaryCase = (place: string, date: string, limb: CycleLimb): DrikFixture['boundaryCases'][number] | undefined =>
  DRIK.boundaryCases.find((b) => b.place === place && b.date === date && b.limb === limb)

/** The DRIK-DP3 day pages of a place whose Yoga row was transcribed. */
const yogaPages = (place: string): DrikFixture['dayPages'] => DRIK.dayPages.filter((p) => p.place === place && p.yoga !== undefined)

describe('§7: the almanac comparison against Drik Panchang, New Delhi and London, 2025–2027 (IR-PA §7)', () => {
  it('the record: 36 month pages per place and every date once; each page under Drik’s convention, with its URL and access date', () => {
    const conv = { sunrise: 'upperLimbRefracted', ayanamsa: 'LAHIRI' }
    expect(DRIK.convention).toEqual(conv)
    for (const p of DRIK.places) {
      const place = DRIK_PLACES[p.name]
      if (place === undefined) throw new Error(`unknown place ${p.name}`)
      expect([p.lat, p.lon, p.tz]).toEqual([place.lat, place.lon, place.tz])
      const months = DRIK.monthPages.filter((x) => x.place === p.name)
      expect(months.map((x) => x.month)).toEqual([2025, 2026, 2027].flatMap((y) => Array.from({ length: 12 }, (_, i) => `${y}-${String(i + 1).padStart(2, '0')}`)))
      for (const x of months) {
        const [y, m] = x.month.split('-')
        expect(x.url).toBe(`https://www.drikpanchang.com/panchang/month-panchang.html?geoname-id=${p.geonameId}&date=01/${m}/${y}`)
      }
      for (const x of DRIK.dayPages.filter((d) => d.place === p.name)) {
        const [y, m, d] = x.date.split('-')
        expect(x.url).toBe(`https://www.drikpanchang.com/panchang/day-panchang.html?geoname-id=${p.geonameId}&date=${d}/${m}/${y}`)
      }
      const dates = [...drikDays(p.name).keys()].sort()
      expect(dates.length, p.name).toBe(1095)
      expect([dates[0], dates.at(-1)]).toEqual(['2025-01-01', '2027-12-31'])
      dates.forEach((d, i) => {
        if (i > 0) expect(d, `${p.name}: consecutive dates`).toBe(nextDate(dates[i - 1] ?? ''))
      })
    }
    for (const x of [...DRIK.monthPages, ...DRIK.dayPages]) {
      expect(x.convention, x.url).toEqual(conv)
      expect(x.accessed, x.url).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    }
  })

  describe.each(DRIK.places.map((p) => p.name))('%s', (name) => {
    const place = DRIK_PLACES[name] as Place
    const tz = place.tz
    const drik = drikDays(name)
    let walk: CycleWalk
    // about 120 cycles: under 10 s alone, more beside the gate's other lanes
    beforeAll(() => {
      walk = walkCycles(place)
    }, 300_000)

    /** The engine's margin |boundary − sunrise| of a limb at the sunrise of a date, in minutes. */
    const margin = (limb: 'tithi' | 'nakshatra', sr: number): number =>
      Math.min(...walk.records[limb].flatMap((r) => r.elements.flatMap((e) => [Math.abs(e.start - sr), Math.abs(e.end - sr)]))) * 1440

    it('tithi and nakṣatra at every sunrise (DRIK-MP): 0 mismatches; each disagreement a named boundary case within 3 min', () => {
      const mismatches: string[] = []
      for (const [date, d] of drik) {
        const s = walk.sunrises.get(date)
        if (s === undefined) throw new Error(`${name} ${date}: no listed sunrise`)
        for (const [limb, engine, want] of [['tithi', s.udaya.tithi, d.tithi], ['nakshatra', s.udaya.nakshatra, d.nakshatra]] as const) {
          if (engine === want) continue
          const m = margin(limb, s.jdUt)
          if (m >= 3 || boundaryCase(name, date, limb) === undefined) mismatches.push(`${date} ${limb}: engine ${engine}, Drik ${want}, margin ${m.toFixed(2)} min`)
        }
      }
      expect(mismatches).toEqual([])
    })

    it('the kṣaya and vṛddhi flags (I3) against the sequence: a disagreement only on a boundary case’s day or the day before', () => {
      const sorted = [...walk.sunrises.values()].sort((a, b) => a.jdUt - b.jdUt)
      const dateOf = new Map(sorted.map((s) => [s.jdUt, s.date]))
      const unexplained: string[] = []
      for (const [limb, n] of [['tithi', 30], ['nakshatra', 27]] as const) {
        const kshaya = new Set<string>()
        const vriddhi = new Set<string>()
        for (const e of walk.records[limb].flatMap((r) => r.elements)) {
          if (e.vriddhi) vriddhi.add(dateOf.get(e.sunrises[0] ?? NaN) ?? '')
          if (e.kshaya) kshaya.add(sorted.filter((s) => s.jdUt < e.start).at(-1)?.date ?? '')
        }
        const at = (d: DrikDay): number => (limb === 'tithi' ? d.tithi : d.nakshatra)
        for (const [date, d] of drik) {
          const next = drik.get(nextDate(date))
          if (next === undefined) continue
          const drikFlags = [(at(next) - at(d) + n) % n >= 2, at(next) === at(d)]
          const engineFlags = [kshaya.has(date), vriddhi.has(date)]
          if (drikFlags[0] === engineFlags[0] && drikFlags[1] === engineFlags[1]) continue
          if (boundaryCase(name, date, limb) !== undefined || boundaryCase(name, nextDate(date), limb) !== undefined) continue
          unexplained.push(`${date} ${limb}: Drik kṣaya/vṛddhi ${drikFlags.join('/')}, engine ${engineFlags.join('/')}`)
        }
      }
      expect(unexplained).toEqual([])
    })

    it('every printed nakṣatra end (DRIK-MP) within 2 min of the engine’s (panchanga §17)', () => {
      let checked = 0
      for (const [date, d] of drik) {
        if (d.nakshatraEnd === null) continue
        const sr = walk.sunrises.get(date)?.jdUt ?? NaN
        // Drik's nakṣatra at sunrise: the element of that index nearest the sunrise (the one holding it, off a boundary case)
        const gap = (e: CycleElement): number => (sr < e.start ? e.start - sr : sr >= e.end ? sr - e.end : 0)
        const e = walk.records.nakshatra
          .flatMap((r) => r.elements)
          .filter((x) => x.index === d.nakshatra)
          .reduce<CycleElement | undefined>((best, x) => (best === undefined || gap(x) < gap(best) ? x : best), undefined)
        if (e === undefined) throw new Error(`${name} ${date}: no ${DRIK_NAKSHATRA[d.nakshatra]} element`)
        const dm = dsec(e.end, printedJd(date, d.nakshatraEnd, tz)) / 60
        expect(Math.abs(dm), `${name} ${date} ${DRIK_NAKSHATRA[d.nakshatra]} end: engine − printed ${d.nakshatraEnd} = ${dm.toFixed(2)} min`).toBeLessThanOrEqual(TOL.nakshatra)
        checked++
      }
      expect(checked).toBeGreaterThan(1000)
    })

    const pages = yogaPages(name)
    const notRead = DRIK.notRead.dayPages[name] ?? []
    const sunrisePages = DRIK.dayPages.filter((p) => p.place === name)

    it(`every printed DRIK-DP3 sunrise (${sunrisePages.length} pages) within 1 min`, () => {
      for (const p of sunrisePages) {
        const sr0 = dayPanchanga(p.date, place, U).sun.sunrise ?? NaN
        const ds = dsec(sr0, printedJd(p.date, p.sunrise, tz)) / 60
        expect(Math.abs(ds), `${name} ${p.date} sunrise: engine − printed ${p.sunrise} = ${ds.toFixed(2)} min`).toBeLessThanOrEqual(TOL.sunrise)
      }
    })

    it('the DRIK-DP3 yoga pages: read and not read are exactly §7’s three sets with the boundary cases’ pages; the day-level yoga counts are §7’s', () => {
      const sets = yogaSets(walk)
      expect({ kshaya: sets.kshaya.size, vriddhi: sets.vriddhi.size }).toEqual(YOGA_DAY_COUNTS[name])
      // a tithi or nakṣatra boundary case's minutes are printed on its own page and the one before (§7); a yoga case's
      // pages are in the near set
      const boundaryPages = DRIK.boundaryCases.filter((b) => b.place === name && b.limb !== 'yoga').flatMap((b) => [previousDate(b.date), b.date])
      const want = new Set([...sets.kshaya, ...sets.vriddhi, ...sets.near, ...sets.control, ...boundaryPages])
      const read = pages.map((p) => p.date)
      expect(read.filter((d) => notRead.includes(d)), 'read and not read').toEqual([])
      expect([...read, ...notRead].sort()).toEqual([...want].sort())
    })

    it(`yoga on the DRIK-DP3 day pages (PA5): ${pages.length} pages compared, ${notRead.length} not read; udaya yoga, yogaVriddhi and the kṣaya yogas: 0 mismatches; every printed yoga end within 3 min`, () => {
      const mismatches: string[] = []
      for (const p of pages) {
        const rec = dayPanchanga(p.date, place, U)
        const what = `${name} ${p.date}`
        const sr0 = rec.sun.sunrise ?? NaN
        const sr1 = rec.sun.nextSunrise ?? NaN
        const entries = (p.yoga ?? '').split('; ').map((s) => {
          const m = /^(\S+)(?: (FN|\d{2}:\d{2}\+?))?$/.exec(s)
          if (m === null) throw new Error(`${what}: bad yoga entry ${s}`)
          return { index: nameIndex(DRIK_YOGA, m[1] ?? '', 'yoga'), end: m[2] }
        })
        const first = entries[0]
        if (first === undefined) throw new Error(`${what}: empty yoga row`)
        const drik = { udaya: first.index, vriddhi: first.end === 'FN', kshaya: entries.slice(1).filter((e) => e.end !== undefined).map((e) => e.index) }
        const engine = { udaya: rec.udayaYoga, vriddhi: rec.yogaVriddhi, kshaya: rec.yoga.filter((e) => e.kshaya).map((e) => e.index) }
        for (const e of entries) {
          if (e.end === undefined || e.end === 'FN') continue
          const span = rec.yoga.find((y) => y.index === e.index)
          const dm = dsec(span?.end ?? NaN, printedJd(p.date, e.end, tz)) / 60
          expect(Math.abs(dm), `${what} ${DRIK_YOGA[e.index]} end: engine − printed ${e.end} = ${dm.toFixed(2)} min`).toBeLessThanOrEqual(TOL.yoga)
        }
        if (JSON.stringify(engine) === JSON.stringify(drik)) continue
        const m = Math.min(...rec.yoga.flatMap((y) => [y.start, y.end]).flatMap((b) => [Math.abs(b - sr0), Math.abs(b - sr1)])) * 1440
        if (m >= 4 || boundaryCase(name, p.date, 'yoga') === undefined) {
          mismatches.push(`${what}: Drik ${JSON.stringify(drik)}, engine ${JSON.stringify(engine)}, margin ${m.toFixed(2)} min`)
        }
      }
      expect(mismatches).toEqual([])
    })

    // §7 acceptance: a day page not read leaves its day open
    it('every DRIK-DP3 page of the three yoga sets and of the boundary cases is read: none is listed as not read', () => {
      expect(notRead).toEqual([])
    })
  })

  describe('the boundary cases (§7: each disagreement inside its limb’s margin, with Drik’s printed minutes)', () => {
    const LIMIT = { tithi: 3, nakshatra: 3, yoga: 4 } as const
    const N = { tithi: 30, nakshatra: 27, yoga: 27 } as const

    /** An element in Drik's spelling: a tithi with its pakṣa ('Purnima Shukla'), a nakṣatra or a yoga name. */
    const elementIndex = (limb: CycleLimb, name: string): number =>
      limb === 'tithi' ? drikTithi(name) : nameIndex(limb === 'nakshatra' ? DRIK_NAKSHATRA : DRIK_YOGA, name, limb)

    it.each(DRIK.boundaryCases.map((b) => [`${b.place} ${b.date} ${b.limb} (${b.element})`, b] as const))(
      '%s: the engine’s margin within 1 s of the derived one and under the limit; the printed sunrise of a read page; every printed minute within panchanga §17’s tolerance',
      (_, b) => {
        const place = DRIK_PLACES[b.place] as Place
        const rec = dayPanchanga(b.date, place, U)
        const sr0 = rec.sun.sunrise ?? NaN
        const sr1 = rec.sun.nextSunrise ?? NaN
        const index = elementIndex(b.limb, b.element)
        const e = rec[b.limb].find((x) => x.index === index)
        if (e === undefined) throw new Error(`${b.place} ${b.date}: no ${b.limb} ${b.element} in the day record`)
        const margin = Math.min(Math.abs(e.end - sr0), Math.abs(e.end - sr1)) * 1440
        // the recorded margin is derived (the oracle's day_panchanga), so it is compared as a derived instant: 1 s
        expect(Math.abs(margin - b.margin) * 60, `margin ${margin.toFixed(4)} min, derived ${b.margin}`).toBeLessThanOrEqual(1)
        expect(margin).toBeLessThan(LIMIT[b.limb])
        // the sunrise in dispute is the one nearer the end; when its date's page is read, its printed sunrise is recorded
        const on = Math.abs(e.end - sr0) <= Math.abs(e.end - sr1) ? b.date : nextDate(b.date)
        const page = DRIK.dayPages.find((p) => p.place === b.place && p.date === on)
        if (page !== undefined) expect(b.printed.sunrise, `the ${on} page is read`).toEqual({ on, time: page.sunrise, source: 'DRIK-DP3' })
        if (b.limb !== 'yoga') {
          // the engine holds the element at the date's sunrise; Drik, the next one: its end is before Drik's sunrise
          const d = drikDays(b.place).get(b.date)
          expect(elementIndex(b.limb, b.engine)).toBe(index)
          expect(b.limb === 'tithi' ? rec.udayaTithi : rec.udayaNakshatra).toBe(index)
          expect(elementIndex(b.limb, b.drik)).toBe((index + 1) % N[b.limb])
          expect(b.limb === 'tithi' ? d?.tithi : d?.nakshatra).toBe((index + 1) % N[b.limb])
        }
        const { sunrise, end } = b.printed
        if (sunrise !== null) {
          const at = dayPanchanga(sunrise.on, place, U).sun.sunrise ?? NaN
          const dm = dsec(at, printedJd(sunrise.on, sunrise.time, place.tz)) / 60
          expect(Math.abs(dm), `sunrise of ${sunrise.on}: engine − printed ${sunrise.time} = ${dm.toFixed(2)} min`).toBeLessThanOrEqual(TOL.sunrise)
        }
        if (end !== null) {
          const dm = dsec(e.end, printedJd(end.on, end.time, place.tz)) / 60
          expect(Math.abs(dm), `${b.element} end: engine − printed ${end.time} = ${dm.toFixed(2)} min`).toBeLessThanOrEqual(TOL[b.limb])
        }
      },
    )

    it('every boundary case has Drik’s printed end (§7 acceptance), and none is listed as not read', () => {
      expect(DRIK.boundaryCases.filter((b) => b.printed.end === null).map((b) => `${b.place} ${b.date} ${b.limb}`)).toEqual([])
      expect(DRIK.notRead.boundaryEnds).toEqual([])
    })
  })
})
