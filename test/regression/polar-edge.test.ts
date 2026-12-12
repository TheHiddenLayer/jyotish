/**
 * The polar predicate at the polar edge (astro-core §6.4; PF E5 items 1–3). Regressions of Review log change 7:
 * - a civil date whose window had no sunrise took the NEXT date's sunrise (two dates shared one sunrise, and the vara
 *   was the next date's; Tromsø 2026-01-18 and 2025-07-21);
 * - `sunriseBefore` looked back two windows, so a "day" could last up to 2 d with no sunrise in it;
 * - vara and dayNight were tied to the sunset, and `dayNight` said "night" on a polar day with no next sunrise.
 *
 * Property tests over |φ| 64–72°, all three sunrise definitions, every civil date of 2025 (guarantees G1–G6 of
 * §6.4.1 and §6.4.3, G6 being NORTH-STAR INV-055 with its polar-edge exception), and the PF Tromsø cases through
 * `vedicDayAt`. The published instants of those cases are the external vectors E5-VD-01..11
 * (test/core/e5-external.test.ts). The clock frame (zone clocks off local mean time: G6, the dating of the day view and
 * `civilDaySunrise`) is checked at Vorkuta and Norilsk (vectors E5-VD-12..16).
 */
import { resolve } from 'node:path'
import { DateTime } from 'luxon'
import { beforeAll, describe, expect, it } from 'vitest'
import type { CalcSettings, GeoPosition, SunriseDefinition, VedicDay } from '@shared/types'
import {
  canonicalSunrise,
  initEphemeris,
  nextSunEvent,
  sunriseBefore,
  sunriseOnCivilDate,
  sunriseWindowOf,
  sweJulday,
  vedicDayIndex,
} from '@engine/ephemeris'
import { mergeCalcSettings } from '@engine/settings'
import { civilDaySunrise, varaCivilShift, vedicDayAt } from '@engine/vedicDay'

beforeAll(() => initEphemeris(resolve('resources/ephe')))

const DEFINITIONS: readonly SunriseDefinition[] = ['hinduGeometric', 'discCentreRefracted', 'upperLimbRefracted']
const withDef = (definition: SunriseDefinition): CalcSettings => mergeCalcSettings({ core: { sunrise: { definition } } })
/**
 * |φ| 64–72°, both hemispheres, longitudes spread round the globe; the last place is across the date line (k = 1).
 * High-latitude SE rise searches are slow (~0.25 ms each), so the instant sweep uses every other place.
 */
const PLACES: GeoPosition[] = [
  { lat: 64.3, lon: -150, elevation: 0, dateLineShift: 0 },
  { lat: -65.4, lon: 100, elevation: 0, dateLineShift: 0 },
  { lat: 66.6, lon: 0, elevation: 0, dateLineShift: 0 },
  { lat: -67, lon: 0, elevation: 0, dateLineShift: 0 },
  { lat: 68.7, lon: 60, elevation: 0, dateLineShift: 0 },
  { lat: 69.6489, lon: 18.95508, elevation: 0, dateLineShift: 0 },
  { lat: -70.9, lon: -60, elevation: 0, dateLineShift: 0 },
  { lat: 71.95, lon: 129.5, elevation: 0, dateLineShift: 0 },
  { lat: -66.2, lon: -171.76, elevation: 0, dateLineShift: 1 }, // a zone of UTC+13 at 171.76° W
]
const SWEEP_PLACES = PLACES.filter((_, i) => i % 2 === 0)
const DATES: [number, number, number][] = []
for (let t = Date.UTC(2025, 0, 1); t < Date.UTC(2026, 0, 1); t += 86400000) {
  const d = new Date(t)
  DATES.push([d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate()])
}
/** The civil weekday of (Y, M, D), 0 = Sunday, from the JS calendar (independent of the engine). */
const civilWeekday = (y: number, m: number, d: number): number => new Date(Date.UTC(y, m - 1, d)).getUTCDay()
const end = (v: VedicDay): number => v.nextSunrise ?? (v.sunrise as number) + 1
/** The weekday (0 = Sunday) of the civil date whose 0h is JD N − 0.5, shifted by k days, from the JS calendar. */
const weekdayOfDateIndex = (N: number, k: number): number =>
  new Date(Math.round((N - 0.5 - 2440587.5) * 86400) * 1000 + k * 86400000).getUTCDay()
/**
 * astro-core §6.4.3 G6 (NORTH-STAR INV-055): with N = floor(t + 0.5 + λ/360) and wd the civil weekday of LMT date N + k,
 * the vara is wd + 1 when the next date's sunrise R(N + 1) came before local mean midnight and t is after it, wd − 1
 * when the day began on the previous date (R(N) is NONE or t < R(N)), and wd otherwise.
 */
function expectG6(t: number, v: VedicDay, g: GeoPosition, s: CalcSettings, what: string): '+1' | '-1' | '0' {
  const N = Math.floor(t + 0.5 + g.lon / 360)
  const wd = weekdayOfDateIndex(N, g.dateLineShift ?? 0)
  const rN = canonicalSunrise(N, g, s)
  const rN1 = canonicalSunrise(N + 1, g, s)
  const c = rN1 !== null && rN1 <= t ? '+1' : rN === null || t < rN ? '-1' : '0'
  expect(v.vara?.index, `${what} G6 ${c}`).toBe((wd + Number(c) + 7) % 7)
  return c
}

describe('astro-core §6.4.1 sunriseOnCivilDate at |φ| 64–72° (G1, G2, G4)', () => {
  for (const def of DEFINITIONS) {
    it(`${def}: a sunrise keeps its civil date and weekday; no two dates share one`, () => {
      const s = withDef(def)
      let sunrises = 0
      let polar = 0
      let preMidnight = 0
      for (const g of PLACES) {
        const k = g.dateLineShift ?? 0
        const list = DATES.map(([y, m, d]) => sunriseOnCivilDate(y, m, d, g, s))
        let prev: number | null = null
        list.forEach((sr, i) => {
          if (sr === null) {
            polar++
            // §6.4.1: a window sunrise before local mean midnight is not the date's sunrise, but it still starts Vedic
            // day n, whose weekday is the date's: one more than the civil weekday of its instants before midnight (G6)
            const [y, m, d] = DATES[i] as [number, number, number]
            const J = sweJulday(y, m, d, 0) - k
            const jd0 = J - g.lon / 360
            const r = canonicalSunrise(J + 0.5, g, s)
            if (r === null) return
            preMidnight++
            const what = `${g.lat} ${g.lon} ${y}-${m}-${d} sunrise ${r} before midnight ${jd0}`
            expect(r < jd0 && r >= jd0 - 0.25, what).toBe(true)
            for (const t of [r, (r + jd0) / 2, jd0 - 1e-7]) {
              const v = vedicDayAt(t, g, s)
              expect(v.sunrise, what).toBe(r)
              expect(v.vara?.index, what).toBe(civilWeekday(y, m, d))
              expect(expectG6(t, v, g, s, what), what).toBe('+1')
            }
            return
          }
          sunrises++
          const [y, m, d] = DATES[i] as [number, number, number]
          const what = `${g.lat} ${g.lon} ${y}-${m}-${d}`
          // the sunrise lies in the civil date's own LMT day (shifted by k), jd0 ≤ sr < jd0 + 1, and in its window n
          const J = sweJulday(y, m, d, 0) - k
          const jd0 = J - g.lon / 360
          expect(sr >= jd0 && sr < jd0 + 1, what).toBe(true)
          expect(sunriseWindowOf(sr, g.lon), what).toBe(J + 0.5)
          // G2: strictly later than the previous date's sunrise (so never shared)
          if (prev !== null) expect(sr, what).toBeGreaterThan(prev)
          prev = sr
          // G4 and G1 through vedicDayAt: on every date next to a polar date, and on every 7th date
          if (list[i - 1] === null || list[i + 1] === null || i % 7 === 0) {
            const v = vedicDayAt(sr, g, s)
            expect(v.sunrise, what).toBe(sr)
            expect(v.vara?.index, what).toBe(civilWeekday(y, m, d))
            expect(v.flags.ishta, what).toBe(true)
          }
        })
      }
      expect(sunrises).toBeGreaterThan(2500)
      expect(polar).toBeGreaterThan(100) // the polar edge was exercised
      // 67° S 0° on 2025-12-10 (hinduGeometric) has a sunrise 3.4 min before local mean midnight (§6.4.3 example)
      if (def === 'hinduGeometric') expect(preMidnight).toBeGreaterThanOrEqual(1)
    })
  }
})

describe('astro-core §6.4.2–§6.4.3 vedicDayAt at |φ| 64–72° (G3, G5, the flags)', () => {
  for (const def of DEFINITIONS) {
    it(`${def}: one day gives the same events everywhere in it; the flags follow the events`, () => {
      const s = withDef(def)
      const combos = new Set<string>()
      const g6 = new Set<string>()
      for (const g of SWEEP_PLACES) {
        for (let t = 2460676.5 + 0.113; t < 2461041.5; t += 2.71) {
          const v = vedicDayAt(t, g, s)
          const what = `${g.lat} ${g.lon} ${t}`
          combos.add(JSON.stringify([v.missing, v.flags, v.dayNight]))
          if (v.sunrise === null) {
            expect(v, what).toEqual({
              sunrise: null,
              sunset: null,
              nextSunrise: null,
              vara: null,
              dayNight: null,
              flags: { dayParts: false, ishta: false, night: false },
              missing: ['sunrise'],
            })
            expect(sunriseBefore(t, g, s), what).toBeNull()
            expect(vedicDayIndex(t, g, s), what).toBeNull()
            continue
          }
          const e = end(v)
          // G5: the instant lies in its day, which is at most 1 d long unless a next sunrise ends it
          expect(v.flags.ishta, what).toBe(true)
          expect(t - v.sunrise >= 0 && t - v.sunrise < e - v.sunrise, what).toBe(true)
          expect(((t - v.sunrise) / (e - v.sunrise)) * 60, what).toBeLessThan(60) // iṣṭakāla < 60 ghaṭī (dayFraction)
          // the events: the sunset lies inside the day; R(n + 1) is the next window's sunrise
          if (v.sunset !== null) expect(v.sunrise < v.sunset && v.sunset < e, what).toBe(true)
          if (v.nextSunrise !== null) expect(sunriseWindowOf(v.nextSunrise, g.lon), what).toBe(sunriseWindowOf(v.sunrise, g.lon) + 1)
          expect(v.flags, what).toEqual({ dayParts: v.sunset !== null, ishta: true, night: v.sunset !== null && v.nextSunrise !== null })
          expect(v.missing, what).toEqual([...(v.sunset === null ? ['sunset'] : []), ...(v.nextSunrise === null ? ['nextSunrise'] : [])])
          expect(v.dayNight, what).toBe(v.sunset === null ? null : t < v.sunset ? 'day' : v.nextSunrise !== null ? 'night' : null)
          expect(v.vara, what).not.toBeNull()
          g6.add(expectG6(t, v, g, s, what))
          // G3: any other instant of the same day gives the same sunrise, sunset, next sunrise and vara
          const u = v.sunrise + ((t * 7919) % 1) * (e - v.sunrise)
          const w = vedicDayAt(u, g, s)
          expect([w.sunrise, w.sunset, w.nextSunrise, w.vara], `${what} vs ${u}`).toEqual([v.sunrise, v.sunset, v.nextSunrise, v.vara])
          // ... and the next day starts exactly at the next sunrise (sampled: two more queries)
          if (v.nextSunrise !== null && v.sunset === null) {
            expect(vedicDayAt(v.nextSunrise, g, s).sunrise, what).toBe(v.nextSunrise)
            expect(vedicDayAt(v.nextSunrise - 1e-7, g, s).sunrise, what).toBe(v.sunrise)
          }
        }
      }
      // ordinary days (by day and by night), polar instants and at least one polar-edge day occur in the sweep
      const ordinaryDay = JSON.stringify([[], { dayParts: true, ishta: true, night: true }, 'day'])
      const ordinaryNight = JSON.stringify([[], { dayParts: true, ishta: true, night: true }, 'night'])
      const none = JSON.stringify([['sunrise'], { dayParts: false, ishta: false, night: false }, null])
      expect([...combos], [...combos].join('\n')).toEqual(expect.arrayContaining([ordinaryDay, ordinaryNight, none]))
      expect(combos.size, [...combos].join('\n')).toBeGreaterThanOrEqual(4)
      // G6: instants after their date's sunrise (vara = civil weekday) and before it (the previous weekday) both occur
      expect([...g6].sort()).toEqual(expect.arrayContaining(['-1', '0']))
    })
  }

  it('no w − 2 look-back: more than 1 d after the last sunrise with none since, there is no Vedic day', () => {
    // Tromsø midnight sun: the last sunrise before it is 2025-05-20 23:11 UT (vector E5-VD-05)
    const g: GeoPosition = { lat: 69.6489, lon: 18.95508, elevation: 0, dateLineShift: 0 }
    const s = withDef('hinduGeometric')
    const sr = sunriseBefore(2460816.6, g, s) as number
    expect(sr).not.toBeNull()
    expect(vedicDayAt(sr + 1 - 1e-6, g, s).sunrise).toBe(sr)
    expect(vedicDayAt(sr + 1, g, s).sunrise).toBeNull()
    expect(vedicDayAt(sr + 1.9, g, s).sunrise).toBeNull()
  })
})

describe('PF E5 Tromsø cases through vedicDayAt (local times CET = UTC+1, CEST = UTC+2)', () => {
  const g: GeoPosition = { lat: 69.6489, lon: 18.95508, elevation: 0, dateLineShift: 0 }
  const S = withDef('hinduGeometric')
  const at = (y: number, m: number, d: number, h: number, offset: number): VedicDay => vedicDayAt(sweJulday(y, m, d, h - offset), g, S)

  it('2026-01-18 and 2025-07-21 are polar; 2026-01-19 and 2025-07-22 keep their sunrises', () => {
    expect(sunriseOnCivilDate(2026, 1, 18, g, S)).toBeNull()
    expect(sunriseOnCivilDate(2025, 7, 21, g, S)).toBeNull()
    const jan19 = sunriseOnCivilDate(2026, 1, 19, g, S) as number
    const jul22 = sunriseOnCivilDate(2025, 7, 22, g, S) as number
    // sr0 11:35 CET and 01:12 CEST (PF)
    expect(Math.floor(((jan19 + 0.5 + 1 / 24) % 1) * 1440)).toBe(11 * 60 + 35)
    expect(Math.floor(((jul22 + 0.5 + 2 / 24) % 1) * 1440)).toBe(60 + 12)
  })
  it('2025-05-21 12:00 local: vara Wednesday, no dayNight; 2025-05-22 23:00: vara null', () => {
    const a = at(2025, 5, 21, 12, 2)
    expect([a.vara?.index, a.dayNight, a.flags.dayParts, a.flags.ishta]).toEqual([3, null, false, true])
    expect(at(2025, 5, 22, 23, 2).vara).toBeNull()
  })
  it('2025-11-22 day view: vara Saturday with the day parts (Rāhu kāla); 2025-11-23 23:00: vara null', () => {
    const a = at(2025, 11, 22, 11.5, 1)
    expect([a.vara?.index, a.flags.dayParts, a.flags.night, a.dayNight]).toEqual([6, true, false, 'day'])
    expect(at(2025, 11, 23, 23, 1).vara).toBeNull()
  })
  it('−67° / 0° on 2026-01-01 is polar; 2026-01-02 is a Friday', () => {
    const p: GeoPosition = { lat: -67, lon: 0, elevation: 0, dateLineShift: 0 }
    expect(sunriseOnCivilDate(2026, 1, 1, p, S)).toBeNull()
    const sr = sunriseOnCivilDate(2026, 1, 2, p, S) as number
    expect(vedicDayAt(sr, p, S).vara?.index).toBe(5)
  })
})

describe('astro-core §6.4.3 G6: INV-055 at the polar edge (67° S 0°, hinduGeometric; λ = 0, so LMT = UT)', () => {
  // Instants from the independent oracle (oracle/py/sunwin.py SunDays under astro.py; 1e-5 d is the cross-check
  // tolerance of §6.6): Wednesday 2025-12-10 sunrise 00:13:46.4, sunset 23:49:19.0, and the Sun's centre rises again at
  // 23:56:35.6 UT, 3.4 min before local mean midnight. That sunrise starts Thursday's Vedic day (the vāra changes at
  // sunrise, NORTH-STAR CAN-040), which has no sunset and no next sunrise: the midnight sun begins.
  const p: GeoPosition = { lat: -67, lon: 0, elevation: 0, dateLineShift: 0 }
  const S = withDef('hinduGeometric')
  const WED_SUNRISE = 2461019.5095651154
  const WED_SUNSET = 2461020.492581366
  const THU_SUNRISE = 2461020.4976339936
  const close = (x: number | null | undefined, y: number): boolean => x !== null && x !== undefined && Math.abs(x - y) < 1e-5

  it('Wednesday has its own sunrise; Thursday 2025-12-11 has none (§6.4.1)', () => {
    expect(civilWeekday(2025, 12, 10)).toBe(3)
    expect(close(sunriseOnCivilDate(2025, 12, 10, p, S), WED_SUNRISE)).toBe(true)
    expect(sunriseOnCivilDate(2025, 12, 11, p, S)).toBeNull()
  })
  it('Wednesday noon: vara Wednesday, the day ends at the pre-midnight sunrise', () => {
    const v = vedicDayAt(sweJulday(2025, 12, 10, 12), p, S)
    expect([v.vara?.index, v.dayNight, v.missing]).toEqual([3, 'day', []])
    expect([close(v.sunrise, WED_SUNRISE), close(v.sunset, WED_SUNSET), close(v.nextSunrise, THU_SUNRISE)]).toEqual([true, true, true])
  })
  it('Wednesday 23:58 UT: vara Thursday, one more than the civil weekday (the INV-055 exception)', () => {
    const t = sweJulday(2025, 12, 10, 23 + 58 / 60)
    const v = vedicDayAt(t, p, S)
    expect(close(v.sunrise, THU_SUNRISE)).toBe(true)
    expect([v.vara?.index, v.vara?.lord, v.sunset, v.nextSunrise, v.missing, v.dayNight]).toEqual([4, 'Ju', null, null, ['sunset', 'nextSunrise'], null])
    expect(expectG6(t, v, p, S, 'Wed 23:58')).toBe('+1')
  })
  it('Thursday noon: vara Thursday (= civil weekday); Thursday 23:58 UT, more than 1 d after that sunrise: no Vedic day', () => {
    const noon = vedicDayAt(sweJulday(2025, 12, 11, 12), p, S)
    expect(close(noon.sunrise, THU_SUNRISE)).toBe(true)
    expect(noon.vara?.index).toBe(civilWeekday(2025, 12, 11))
    expect(vedicDayAt(sweJulday(2025, 12, 11, 23 + 58 / 60), p, S).vara).toBeNull()
  })
})

describe('astro-core §6.4.1 and §6.4.3 G6 in the clock frame (zone clocks off local mean time)', () => {
  // Vorkuta on Moscow time (UTC+3, 76 min behind local mean time) and Norilsk on Krasnoyarsk time (UTC+7, 67 min
  // ahead). The clock date of an instant comes from luxon (independent of the engine); k = 0 at both places.
  const PLACES_CLOCK: { name: string; geo: GeoPosition; tz: string; from: [number, number, number]; days: number }[] = [
    { name: 'Vorkuta', geo: { lat: 67.4974, lon: 64.0611, elevation: 0, dateLineShift: 0 }, tz: 'Europe/Moscow', from: [2020, 5, 20], days: 70 },
    { name: 'Norilsk', geo: { lat: 69.3558, lon: 88.1893, elevation: 0, dateLineShift: 0 }, tz: 'Asia/Krasnoyarsk', from: [2031, 5, 10], days: 30 },
  ]
  const clock = (jd: number, tz: string): DateTime => DateTime.fromMillis(Math.round((jd - 2440587.5) * 86400000), { zone: tz })
  const ymdOf = (d: DateTime): { year: number; month: number; day: number } => ({ year: d.year, month: d.month, day: d.day })
  /** JD of 0h of a clock date (an integer + 0.5) and its weekday, Sunday = 0. */
  const dateJd = (d: DateTime): number => sweJulday(d.year, d.month, d.day, 0)

  for (const def of ['hinduGeometric', 'upperLimbRefracted'] as const) {
    for (const P of PLACES_CLOCK) {
      it(`${def}, ${P.name}: G6 with the clock date; varaCivilShift is its class; the day view's clock dating`, () => {
        const s = withDef(def)
        const classes = new Set<number>()
        const kinds = new Set<string>()
        let prevDate = 0
        for (let i = 0; i < P.days; i++) {
          const day0 = DateTime.fromObject({ year: P.from[0], month: P.from[1], day: P.from[2] }, { zone: P.tz }).plus({ days: i })
          // the day view of this clock date (§6.4.1): G1 in both frames, and how it falls on the clock
          const sr0 = sunriseOnCivilDate(day0.year, day0.month, day0.day, P.geo, s)
          const start = day0.startOf('day')
          const jdOf = (d: DateTime): number => d.toMillis() / 86400000 + 2440587.5
          const cd = civilDaySunrise(ymdOf(day0), { start: jdOf(start), end: jdOf(start.plus({ days: 1 })) }, P.geo, s)
          expect(cd.sunrise).toBe(sr0)
          if (sr0 !== null) {
            expect(vedicDayAt(sr0, P.geo, s).vara?.index, `${day0.toISODate()}`).toBe(day0.weekday % 7)
            const on = clock(sr0, P.tz).toISODate() as string
            expect(cd.sunriseClockDate).toBe(on === day0.toISODate() ? 'same' : 'previous')
            expect(cd.clockSunrise).toBeNull()
            if (on !== day0.toISODate()) {
              expect(on, 'only ever the previous clock date').toBe(day0.minus({ days: 1 }).toISODate())
              prevDate++
            }
          } else {
            // NONE: does the Sun rise on this clock date? A plain rise search from the clock midnight decides it, and
            // the vāra of the Vedic day that sunrise starts gives the kind (§6.4.1: (a) the next date's, (b) its own).
            expect(cd.sunriseClockDate).toBeNull()
            const first = nextSunEvent(jdOf(start), P.geo, s, 'rise')
            if (first !== null && first < jdOf(start.plus({ days: 1 }))) {
              const vara = vedicDayAt(first + 1e-7, P.geo, s).vara?.index
              expect(cd.clockSunrise, `${day0.toISODate()}`).not.toBeNull()
              expect(Math.abs((cd.clockSunrise?.at ?? 0) - first)).toBeLessThan(1e-6)
              expect(vara).toBe(cd.clockSunrise?.kind === 'startsNextDay' ? (day0.weekday + 1) % 7 : day0.weekday % 7)
              kinds.add(cd.clockSunrise?.kind ?? '')
            } else {
              expect(cd.clockSunrise).toBeNull()
            }
          }
          // instants every 15 min from 21:00 to 02:00 clock time, where the classes change
          for (let q = 0; q <= 20; q++) {
            const c = day0.plus({ hours: 21, minutes: 15 * q })
            const t = c.toMillis() / 86400000 + 2440587.5
            const v = vedicDayAt(t, P.geo, s)
            const shift = varaCivilShift(v, ymdOf(c))
            if (v.vara === null) {
              expect(shift).toBeNull()
              continue
            }
            const N = dateJd(c) + 0.5 // window of the Vedic day named for the clock date (k = 0)
            const rA = canonicalSunrise(N, P.geo, s)
            const rB = canonicalSunrise(N + 1, P.geo, s)
            const cls = rB !== null && rB <= t ? 1 : rA === null || t < rA ? -1 : 0
            const what = `${P.name} ${c.toISO()}`
            expect(v.vara.index, what).toBe((c.weekday + cls + 7) % 7)
            expect(shift, what).toBe(cls)
            classes.add(cls)
          }
        }
        // the +1 class (a sunrise before the clock midnight) and the −1 class occur at Vorkuta
        if (P.name === 'Vorkuta') {
          expect([...classes].sort()).toEqual([-1, 0, 1])
          expect(prevDate).toBeGreaterThan(5)
          expect(kinds.has('startsNextDay')).toBe(true) // 2020-07-07 (E5-VD-12)
        }
        if (P.name === 'Norilsk' && def === 'hinduGeometric') expect(kinds.has('beforeLocalMeanMidnight')).toBe(true) // 2031-05-24 (E5-VD-15)
      })
    }
  }

  it('varaCivilShift: null without a day; the residue decides; a wrong civil date is a RangeError', () => {
    const wed = { vara: { index: 3, lord: 'Me' as const } }
    expect(varaCivilShift({ vara: null }, { year: 2020, month: 7, day: 7 })).toBeNull()
    expect(varaCivilShift(wed, { year: 2020, month: 7, day: 8 })).toBe(0) // a Wednesday
    expect(varaCivilShift(wed, { year: 2020, month: 7, day: 7 })).toBe(1) // Tuesday
    expect(varaCivilShift(wed, { year: 2020, month: 7, day: 9 })).toBe(-1) // Thursday
    expect(varaCivilShift(wed, { year: 2020, month: 7, day: 10 })).toBe(-2) // Friday (a clock > 11 h 43 min ahead of LMT)
    expect(() => varaCivilShift(wed, { year: 2020, month: 7, day: 6 })).toThrow(RangeError) // Monday: not the clock date
    expect(() => varaCivilShift(wed, { year: 2020, month: 7, day: 11 })).toThrow(RangeError)
  })

  it('civilDaySunrise: a clock day that is not the date is a RangeError', () => {
    const g = PLACES_CLOCK[0]?.geo as GeoPosition
    const s = withDef('hinduGeometric')
    const mid = sweJulday(2020, 7, 8, 0) - 3 / 24 // 2020-07-08 00:00 MSK
    expect(civilDaySunrise({ year: 2020, month: 7, day: 8 }, { start: mid, end: mid + 1 }, g, s).sunriseClockDate).toBe('previous')
    expect(() => civilDaySunrise({ year: 2020, month: 7, day: 9 }, { start: mid, end: mid + 1 }, g, s)).toThrow(RangeError)
    expect(() => civilDaySunrise({ year: 2020, month: 7, day: 8 }, { start: mid, end: mid + 2 }, g, s)).toThrow(RangeError)
  })
})
