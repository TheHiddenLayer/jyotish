/**
 * Property tests of docs/spec/panchanga.md §15.15 (INV-P1 … INV-P14) and of the §15.0 availability rule, over runs of
 * consecutive dates at New Delhi, Chennai, Trondheim and Tromsø (polar and partial days included), under both the
 * default (hinduGeometric) and Drik's upperLimbRefracted sunrise. Bit-exact unless the spec says otherwise.
 */
import { beforeAll, describe, expect, it } from 'vitest'
import type { CalcSettings, ElementSpan, JdUt, Place, TimeSpan } from '@shared/types'
import { VARA_LORDS } from '@shared/constants'
import { initEphemeris } from '@engine/ephemeris'
import { elementsInWindow, calendarSettings } from '@engine/panchanga'
import { mergeCalcSettings } from '@engine/settings'
import {
  AMRITA_GHATI,
  DAY_UNAVAILABLE_KEYS,
  VARJYAM_GHATI,
  isBhadra,
  vedicDayPanchanga,
  type DayDivisions,
  type DayUnavailableKey,
  type NatalMoon,
} from '@engine/panchangaPeriods'
import { CHENNAI, DELHI, EPHE, H, TROMSO, TRONDHEIM, U, dateRun, divisions, fullDay } from './helpers'

beforeAll(() => initEphemeris(EPHE))

const NATAL: NatalMoon = { nakshatra: 8, sign: 3 }

/** §9.1: element transitions are refined to ≤ 0.01 s (days). */
const ROOT_TOL = 0.01 / 86400

interface Run {
  name: string
  place: Place
  settings: CalcSettings
  dates: string[]
}

/** Runs of consecutive ordinary days (sr0 < ss0 < sr1 on every date and the previous night defined). */
const ORDINARY_RUNS: Run[] = [
  { name: 'New Delhi U 2025-01-10 … 01-24', place: DELHI, settings: U, dates: dateRun('2025-01-10', 15) },
  { name: 'New Delhi H 2025-06-01 … 06-08', place: DELHI, settings: H, dates: dateRun('2025-06-01', 8) },
  { name: 'Chennai U 2025-01-14 … 01-21', place: CHENNAI, settings: U, dates: dateRun('2025-01-14', 8) },
  { name: 'Trondheim U 2025-06-18 … 06-25', place: TRONDHEIM, settings: U, dates: dateRun('2025-06-18', 8) },
  { name: 'Trondheim H 2025-12-18 … 12-23', place: TRONDHEIM, settings: H, dates: dateRun('2025-12-18', 6) },
  { name: 'Tromsø U 2025-05-10 … 05-16', place: TROMSO, settings: U, dates: dateRun('2025-05-10', 7) },
  { name: 'Tromsø U 2025-11-19 … 11-25', place: TROMSO, settings: U, dates: dateRun('2025-11-19', 7) },
]

/** Runs that cross polar boundaries (every availability case of §15.0.2 occurs). */
const POLAR_RUNS: Run[] = [
  { name: 'Tromsø U 2025-05-14 … 05-21 (midnight sun starts)', place: TROMSO, settings: U, dates: dateRun('2025-05-14', 8) },
  { name: 'Tromsø H 2025-07-19 … 07-26 (midnight sun ends)', place: TROMSO, settings: H, dates: dateRun('2025-07-19', 8) },
  { name: 'Tromsø U 2025-11-23 … 11-30 (polar night starts)', place: TROMSO, settings: U, dates: dateRun('2025-11-23', 8) },
  { name: 'Tromsø U 2026-01-12 … 01-19 (polar night ends)', place: TROMSO, settings: U, dates: dateRun('2026-01-12', 8) },
]

const ddOf = (r: Run): DayDivisions[] => r.dates.map((d) => divisions(d, r.place, r.settings, NATAL))

function contiguous(spans: readonly TimeSpan[], what: string): void {
  for (let i = 1; i < spans.length; i++) expect(spans[i]?.start, `${what}[${i}].start`).toBe(spans[i - 1]?.end)
}

function tiles(spans: readonly TimeSpan[], w: TimeSpan, what: string): void {
  expect(spans.length, what).toBeGreaterThan(0)
  expect(spans[0]?.start, `${what} starts at W.start`).toBe(w.start)
  expect(spans[spans.length - 1]?.end, `${what} ends at W.end`).toBe(w.end)
  contiguous(spans, what)
}

function within(inner: TimeSpan, outer: TimeSpan): boolean {
  return outer.start <= inner.start && inner.end <= outer.end
}

describe.each(ORDINARY_RUNS.map((r) => [r.name, r] as const))('§15.15 invariants, %s', (_name, run) => {
  it('the run is ordinary: DAY, NIGHT, PREV_NIGHT on every date, no unavailable key, consecutive windows tile', () => {
    const dds = ddOf(run)
    for (const dd of dds) {
      expect(dd.availability, dd.date).toEqual({ day: true, night: true, previousNight: true })
      expect(dd.unavailable).toEqual([])
      expect(dd.missing).toEqual([])
    }
    for (let i = 1; i < dds.length; i++) expect(dds[i]?.window.start).toBe(dds[i - 1]?.window.end)
  })

  it('INV-P1 contiguity of muhurtas, horas, choghadiya and the 8 kalam parts', () => {
    for (const dd of ddOf(run)) {
      const sr0 = dd.events.sunrise as number
      const ss0 = dd.events.sunset as number
      const sr1 = dd.events.nextSunrise as number
      const m = dd.muhurtas
      expect(m?.day.length).toBe(15)
      expect(m?.night.length).toBe(15)
      contiguous(m?.day ?? [], 'day muhurtas')
      contiguous(m?.night ?? [], 'night muhurtas')
      expect(m?.day[0]?.start).toBe(sr0)
      expect(m?.night[0]?.start).toBe(ss0)
      // §15.0.4: the last part ends at sr0 + (15·D)/15, which may differ from ss0 by one ulp.
      expect(Math.abs((m?.day[14]?.end as number) - ss0)).toBeLessThan(1e-9)
      expect(Math.abs((m?.night[14]?.end as number) - sr1)).toBeLessThan(1e-9)
      expect(dd.horas.length).toBe(24)
      contiguous(dd.horas.slice(0, 12), 'day horas')
      contiguous(dd.horas.slice(12), 'night horas')
      expect(Math.abs((dd.horas[11]?.end as number) - (dd.horas[12]?.start as number))).toBeLessThan(1e-9)
      const c = dd.choghadiya
      contiguous(c?.day ?? [], 'day choghadiya')
      contiguous(c?.night ?? [], 'night choghadiya')
      // The kalams are parts of the same 8-part day as the choghadiya (identical expressions, §15.1, §15.5).
      const parts = c?.day ?? []
      const vara = dd.vara?.index as number
      expect(dd.rahuKalam).toEqual(pick(parts[[8, 2, 7, 5, 6, 4, 3][vara] as number - 1]))
      expect(dd.yamaganda).toEqual(pick(parts[[5, 4, 3, 2, 1, 7, 6][vara] as number - 1]))
      expect(dd.gulikaKalam).toEqual(pick(parts[[7, 6, 5, 4, 3, 2, 1][vara] as number - 1]))
    }
  })

  it('INV-P2 Abhijit = dayMuh(8); INV-P3 Wednesday durmuhurta = dayMuh(8) under both abhijit.wednesday values', () => {
    const show = mergeCalcSettings({ ...run.settings, panchanga: { ...run.settings.panchanga, abhijit: { wednesday: 'show' } } })
    for (const dd of ddOf(run)) {
      const d8 = dd.muhurtas?.day[7]
      if (dd.vara?.index === 3) {
        expect(dd.abhijit).toBeNull()
        expect(dd.unavailable).not.toContain('abhijit')
        expect(dd.periods.durmuhurta).toEqual([{ part: 'day', muhurta: 8, ...pick(d8) }])
        const ddShow = divisions(dd.date, run.place, show)
        expect(ddShow.abhijit).toEqual(d8)
        expect(ddShow.periods.durmuhurta).toEqual(dd.periods.durmuhurta)
      } else expect(dd.abhijit).toEqual(d8)
    }
  })

  it('durmuhurta follows the §15.6 table and equals the named muhurtas', () => {
    const table: [string, number][][] = [
      [['day', 14]],
      [['day', 9], ['day', 12]],
      [['day', 4], ['night', 7]],
      [['day', 8]],
      [['day', 6], ['day', 12]],
      [['day', 4], ['day', 9]],
      [['day', 1], ['day', 2]],
    ]
    for (const dd of ddOf(run)) {
      const row = table[dd.vara?.index as number] ?? []
      expect(dd.periods.durmuhurta.map((d) => [d.part, d.muhurta])).toEqual(row)
      for (const d of dd.periods.durmuhurta) {
        const m = d.part === 'day' ? dd.muhurtas?.day : dd.muhurtas?.night
        expect(pick(d)).toEqual(m?.[d.muhurta - 1])
      }
    }
  })

  it('INV-P4 Nishita = nightMuh(8) contains the night midpoint', () => {
    for (const dd of ddOf(run)) {
      const ss0 = dd.events.sunset as number
      const N = (dd.events.nextSunrise as number) - ss0
      const n = dd.periods.nishita as TimeSpan
      expect(n).toEqual(dd.muhurtas?.night[7])
      expect(n.start).toBeLessThanOrEqual(ss0 + N / 2)
      expect(ss0 + N / 2).toBeLessThan(n.end)
    }
  })

  it("INV-P5 Brāhma muhūrta = the previous record's nightMuh(14), bit for bit, and ends before sr0", () => {
    const dds = ddOf(run)
    for (let i = 1; i < dds.length; i++) {
      const dd = dds[i] as DayDivisions
      const prev = dds[i - 1] as DayDivisions
      expect(dd.events.previousSunrise).toBe(prev.events.sunrise)
      expect(dd.events.previousSunset).toBe(prev.events.sunset)
      expect(dd.periods.brahmaMuhurta).toEqual(prev.muhurtas?.night[13])
      expect((dd.periods.brahmaMuhurta as TimeSpan).end).toBeLessThan(dd.events.sunrise as number)
    }
  })

  it('INV-P6 every varjyam / amrita window lies in its nakshatra; INV-P7 each appears in exactly one record', () => {
    const dds = ddOf(run)
    const seen: { key: string; start: JdUt }[] = []
    for (const dd of dds) {
      for (const w of [...dd.periods.varjyam, ...dd.periods.amritaKala]) {
        const e = dd.lists.nakshatra.find((x) => x.index === w.nakshatra && x.start <= w.start && w.start < x.end)
        expect(e, `${dd.date} window of nakshatra ${w.nakshatra}`).toBeDefined()
        expect(within(w, e as ElementSpan)).toBe(true)
        expect(dd.window.start <= w.start && w.start < dd.window.end).toBe(true)
      }
      for (const w of dd.periods.varjyam) seen.push({ key: `v:${w.nakshatra}:${w.ghati}`, start: w.start })
      for (const w of dd.periods.amritaKala) seen.push({ key: `a:${w.nakshatra}:${w.ghati}`, start: w.start })
    }
    // Independent enumeration over the union of the windows: every window whose start lies in it appears once. Two
    // records find a shared nakshatra's transitions from different search starts, so its instants agree to the §9.1
    // root tolerance (0.01 s), not bit for bit (measured ≤ 5 ms); windows are matched to that tolerance.
    const first = dds[0] as DayDivisions
    const last = dds[dds.length - 1] as DayDivisions
    const union = { start: first.window.start, end: last.window.end }
    const expected: { key: string; start: JdUt }[] = []
    for (const e of elementsInWindow('nakshatra', union.start, union.end, calendarSettings(run.settings))) {
      const L = e.end - e.start
      for (const [tag, table] of [['v', VARJYAM_GHATI], ['a', AMRITA_GHATI]] as const) {
        for (const g of table[e.index] ?? []) {
          const start = e.start + (g * L) / 60
          if (union.start <= start && start < union.end) expected.push({ key: `${tag}:${e.index}:${g}`, start })
        }
      }
    }
    expect(seen.length).toBe(expected.length)
    for (const x of expected) {
      const hits = seen.filter((y) => y.key === x.key && Math.abs(y.start - x.start) <= ROOT_TOL)
      expect(hits.length, `${x.key} at ${x.start}`).toBe(1)
    }
  })

  it('INV-P8 every Bhadra span lies within W and within one Vishti karana', () => {
    for (const dd of ddOf(run)) {
      for (const b of dd.periods.bhadra) {
        expect(within(b, dd.window)).toBe(true)
        const k = dd.lists.karana.filter((e) => isBhadra(e.index) && within(b, e))
        expect(k.length).toBe(1)
      }
      // Every Vishti entry that overlaps W gives a span.
      const vishti = dd.lists.karana.filter((e) => isBhadra(e.index) && Math.max(e.start, dd.window.start) < Math.min(e.end, dd.window.end))
      expect(dd.periods.bhadra.length).toBe(vishti.length)
    }
  })

  it("INV-P9 horaFollowing / choghadiyaFollowing equal the next record's first hora / day choghadiya", () => {
    const dds = ddOf(run)
    for (let i = 0; i + 1 < dds.length; i++) {
      const dd = dds[i] as DayDivisions
      const next = dds[i + 1] as DayDivisions
      const lord = VARA_LORDS[((dd.vara?.index as number) + 1) % 7]
      expect(dd.horaFollowing?.lord).toBe(lord)
      expect(next.horas[0]?.lord).toBe(lord)
      expect(dd.horaFollowing?.start).toBe(dd.horas[23]?.end)
      expect(Math.abs((dd.horaFollowing?.start as number) - (next.horas[0]?.start as number))).toBeLessThan(1e-9)
      const cf = dd.choghadiyaFollowing
      const c0 = next.choghadiya?.day[0]
      expect([cf?.lord, cf?.name, cf?.quality]).toEqual([c0?.lord, c0?.name, c0?.quality])
      expect(Math.abs((cf?.start as number) - (c0?.start as number))).toBeLessThan(1e-9)
    }
  })

  it('INV-P10 following elements continue each list; they are the next records’ elements', () => {
    const dds = ddOf(run)
    const N = { tithi: 30, nakshatra: 27, yoga: 27, karana: 60 } as const
    for (const dd of dds) {
      for (const el of ['tithi', 'nakshatra', 'yoga', 'karana'] as const) {
        const list = dd.lists[el]
        const lastEntry = list[list.length - 1] as ElementSpan
        const f = dd.following[el]
        expect(f.length).toBe(2)
        expect(f[0]?.start).toBe(lastEntry.end)
        expect(f[1]?.start).toBe(f[0]?.end)
        expect(f[0]?.index).toBe((lastEntry.index + 1) % N[el])
        expect(f[1]?.index).toBe((lastEntry.index + 2) % N[el])
        expect((f[0]?.end as number) > (f[0]?.start as number)).toBe(true)
      }
      for (const k of dd.following.karana) expect(k.bhadra).toBe(isBhadra(k.index))
    }
  })

  it('INV-P11 moon events strictly increasing inside W; the first of each kind is moonrise / moonset', () => {
    for (const dd of ddOf(run)) {
      for (const list of [dd.moonEvents.rises, dd.moonEvents.sets]) {
        for (let i = 0; i < list.length; i++) {
          const t = list[i] as number
          expect(dd.window.start <= t && t < dd.window.end).toBe(true)
          if (i > 0) expect(t).toBeGreaterThan(list[i - 1] as number)
        }
      }
      expect(dd.moonEvents.moonrise).toBe(dd.moonEvents.rises[0] ?? null)
      expect(dd.moonEvents.moonset).toBe(dd.moonEvents.sets[0] ?? null)
    }
  })

  it('INV-P13 natal tara and chandra spans tile W', () => {
    for (const dd of ddOf(run)) {
      tiles(dd.natal?.tara ?? [], dd.window, 'tara')
      tiles(dd.natal?.chandra ?? [], dd.window, 'chandra')
      // Under the default calendar basis (= chart basis) they are the record's lists clipped to W.
      expect(dd.natal?.tara.map((t) => t.nakshatra)).toEqual(dd.lists.nakshatra.map((e) => e.index))
      expect(dd.natal?.chandra.map((c) => c.sign)).toEqual(dd.lists.moonRashi.map((e) => e.index))
    }
  })

  it('INV-P14 vedicDayPanchanga(t) is the record whose window contains t (before sunrise: the previous date)', () => {
    const dds = ddOf(run).slice(1, 4)
    for (const dd of dds) {
      const w = dd.window
      for (const t of [w.start, w.start + 1e-6, (w.start + w.end) / 2, w.end - 1e-6]) {
        const r = vedicDayPanchanga(t, run.place, run.settings)
        expect(r.date, `t = ${t}`).toBe(dd.date)
        expect(r.window).toEqual(w)
        expect(r.window.start <= t && t < r.window.end).toBe(true)
      }
      // For an ordinary date and t in W, vedicDayPanchanga(t) deep-equals the date's record (§15.14).
      expect(vedicDayPanchanga((w.start + w.end) / 2, run.place, run.settings)).toEqual(fullDay(dd.date, run.place, run.settings))
    }
  })
})

/** §15.0.2 availability table, restated from the spec for the property check. */
function expectedUnavailable(dd: DayDivisions, s: CalcSettings): DayUnavailableKey[] {
  const { day: DAY, night: NIGHT, previousNight: PREV } = dd.availability
  const sr0 = dd.events.sunrise
  const sr1 = dd.events.nextSunrise
  const chog = s.panchanga.choghadiya.enabled
  const unequal = s.panchanga.hora.system === 'unequal'
  const v = dd.vara?.index
  const durRow: string[][] = [['day'], ['day', 'day'], ['day', 'night'], ['day'], ['day', 'day'], ['day', 'day'], ['day', 'day']]
  const durComplete = v !== undefined && (durRow[v] ?? []).every((p) => (p === 'day' ? DAY : NIGHT))
  const cond: Record<DayUnavailableKey, boolean> = {
    vara: sr0 === null,
    rahuKalam: !DAY,
    yamaganda: !DAY,
    gulikaKalam: !DAY,
    abhijit: !DAY,
    dayMuhurtas: !DAY,
    nightMuhurtas: !NIGHT,
    dayHoras: !DAY,
    nightHoras: unequal && !NIGHT,
    dayChoghadiya: chog && !DAY,
    nightChoghadiya: chog && !NIGHT,
    durmuhurta: !durComplete,
    nishita: !NIGHT,
    brahmaMuhurta: !PREV,
    dinamana: !DAY,
    ratrimana: !NIGHT,
    horaFollowing: unequal ? !NIGHT : !DAY,
    choghadiyaFollowing: chog && !NIGHT,
    udaya: sr0 === null,
    kshayaVriddhi: sr0 === null || sr1 === null,
  }
  return DAY_UNAVAILABLE_KEYS.filter((k) => cond[k])
}

describe.each(POLAR_RUNS.map((r) => [r.name, r] as const))('§15.0 availability across polar boundaries, %s', (_name, run) => {
  it('DAY / NIGHT / PREV_NIGHT follow the events; vara iff sunrise; unavailable keys follow the §15.0.2 table', () => {
    let partial = 0
    let none = 0
    for (const dd of ddOf(run)) {
      const ev = dd.events
      expect(dd.availability.day).toBe(ev.sunrise !== null && ev.sunset !== null)
      expect(dd.availability.night).toBe(dd.availability.day && ev.nextSunrise !== null)
      expect(dd.availability.previousNight).toBe(ev.previousSunset !== null)
      expect(dd.vara !== null).toBe(ev.sunrise !== null)
      expect(dd.unavailable).toEqual(expectedUnavailable(dd, run.settings))
      if (ev.sunrise === null) {
        none++
        expect(dd.missing).toEqual(['sunrise'])
      } else if (dd.unavailable.length > 0) partial++
      if (ev.sunrise !== null) {
        if (ev.sunset !== null) expect(ev.sunrise < ev.sunset && ev.sunset < (ev.nextSunrise ?? ev.sunrise + 1)).toBe(true)
        if (ev.previousSunset !== null) expect((ev.previousSunrise as number) < ev.previousSunset && ev.previousSunset < ev.sunrise).toBe(true)
      }
    }
    expect(partial + none).toBeGreaterThan(0)
  })

  it('INV-P12 polarUndefined ⇔ unavailable ≠ [] ⇔ a SUNRISE_POLAR warning; its data lists missing and unavailable', () => {
    for (const dd of ddOf(run)) {
      expect(dd.polarUndefined).toBe(dd.unavailable.length > 0)
      expect(dd.warning !== null).toBe(dd.polarUndefined)
      if (dd.warning !== null) {
        expect(dd.warning.code).toBe('SUNRISE_POLAR')
        expect(dd.warning.data).toEqual({ missing: dd.missing.join(','), unavailable: dd.unavailable.join(',') })
      }
    }
  })

  it('the window rule of §15.0.3; element lists cover W; window items stay in W; natal tiles W', () => {
    for (const dd of ddOf(run)) {
      const { sunrise: sr0, nextSunrise: sr1 } = dd.events
      if (sr0 === null) expect(dd.window.end).toBe(dd.window.start + 1)
      else expect(dd.window).toEqual({ start: sr0, end: sr1 ?? sr0 + 1 })
      for (const el of ['tithi', 'nakshatra', 'yoga', 'karana', 'moonRashi'] as const) {
        const l = dd.lists[el]
        expect(l[0]?.start).toBeLessThanOrEqual(dd.window.start)
        expect(l[l.length - 1]?.end).toBeGreaterThanOrEqual(dd.window.end)
      }
      for (const w of [...dd.periods.varjyam, ...dd.periods.amritaKala]) expect(dd.window.start <= w.start && w.start < dd.window.end).toBe(true)
      for (const b of dd.periods.bhadra) expect(within(b, dd.window)).toBe(true)
      for (const t of [...dd.moonEvents.rises, ...dd.moonEvents.sets]) expect(dd.window.start <= t && t < dd.window.end).toBe(true)
      tiles(dd.natal?.tara ?? [], dd.window, 'tara')
      tiles(dd.natal?.chandra ?? [], dd.window, 'chandra')
    }
  })

  it('field shapes follow availability: muhurtas, horas, choghadiya, kalams, periods', () => {
    for (const dd of ddOf(run)) {
      const { day: DAY, night: NIGHT } = dd.availability
      expect(dd.muhurtas === null).toBe(!DAY && !NIGHT)
      if (dd.muhurtas !== null) {
        expect(dd.muhurtas.day.length).toBe(DAY ? 15 : 0)
        expect(dd.muhurtas.night.length).toBe(NIGHT ? 15 : 0)
      }
      expect(dd.horas.length).toBe(DAY ? (NIGHT ? 24 : 12) : 0)
      // §16.1 (2026-12-09): choghadiya is null when no half is computed (no DAY), as muhurtas; NIGHT implies DAY
      expect(dd.choghadiya === null).toBe(!DAY)
      if (dd.choghadiya !== null) {
        expect(dd.choghadiya.day.length).toBe(8)
        expect(dd.choghadiya.night.length).toBe(NIGHT ? 8 : 0)
      }
      expect(dd.rahuKalam !== null).toBe(DAY)
      expect(dd.dinamana !== null).toBe(DAY)
      expect(dd.ratrimana !== null).toBe(NIGHT)
      expect(dd.periods.nishita !== null).toBe(NIGHT)
      expect(dd.periods.brahmaMuhurta !== null).toBe(dd.availability.previousNight)
      expect(dd.horaFollowing !== null).toBe(NIGHT)
      expect(dd.choghadiyaFollowing !== null).toBe(NIGHT)
    }
  })

  it('INV-P14 on days without a sunrise: vedicDayPanchanga(t) returns the local-mean date with W ∋ t', () => {
    for (const dd of ddOf(run).filter((d) => d.events.sunrise === null)) {
      const t = (dd.window.start + dd.window.end) / 2
      const r = vedicDayPanchanga(t, run.place, run.settings)
      expect(r.window.start <= t && t < r.window.end).toBe(true)
      // No Hindu day reaches t: the date's own record. Otherwise a partly polar earlier day (sr0 without sr1, its W the
      // 1-day fallback of astro-core §6.4.2) still contains t, and its record is returned (§15.14 first branch).
      if (r.sun.sunrise === null) expect(r.date).toBe(dd.date)
      else expect([r.date < dd.date, r.sun.nextSunrise, r.sun.sunrise < t]).toEqual([true, null, true])
    }
  })
})

describe('equal60 horas and choghadiya.enabled = false (§15.4, §15.5, §15.0.2)', () => {
  const equal60 = mergeCalcSettings({ core: { sunrise: { definition: 'upperLimbRefracted' } }, panchanga: { hora: { system: 'equal60' } } })
  const noChog = mergeCalcSettings({ core: { sunrise: { definition: 'upperLimbRefracted' } }, panchanga: { choghadiya: { enabled: false } } })

  it('equal60: 24 horas of 1/24 d from sr0; horaFollowing at sr0 + 24/24 with the next vara lord; needs DAY only', () => {
    const dd = divisions('2025-01-15', DELHI, equal60)
    const sr0 = dd.events.sunrise as number
    expect(dd.horas.length).toBe(24)
    dd.horas.forEach((h, i) => expect([h.start, h.end]).toEqual([sr0 + i / 24, sr0 + (i + 1) / 24]))
    expect(dd.horaFollowing).toEqual({ lord: VARA_LORDS[4], start: sr0 + 24 / 24 })
    // Tromsø 2025-11-26 (DAY ∧ ¬NIGHT): all 24 equal horas and horaFollowing exist; no hora key is unavailable.
    const polar = divisions('2025-11-26', TROMSO, equal60)
    expect(polar.availability).toEqual({ day: true, night: false, previousNight: true })
    expect(polar.horas.length).toBe(24)
    expect(polar.horaFollowing).not.toBeNull()
    expect(polar.unavailable).not.toContain('nightHoras')
    expect(polar.unavailable).not.toContain('dayHoras')
    expect(polar.unavailable).not.toContain('horaFollowing')
    expect(polar.unavailable).toEqual(expectedUnavailable(polar, equal60))
  })

  it('choghadiya disabled: null fields and no choghadiya key in unavailable', () => {
    const dd = divisions('2025-01-15', DELHI, noChog)
    expect(dd.choghadiya).toBeNull()
    expect(dd.choghadiyaFollowing).toBeNull()
    const polar = divisions('2025-11-26', TROMSO, noChog)
    expect(polar.choghadiya).toBeNull()
    expect(polar.unavailable.filter((k) => /hoghadiya/.test(k))).toEqual([])
    expect(polar.unavailable).toEqual(expectedUnavailable(polar, noChog))
  })
})

function pick(s: TimeSpan | undefined): TimeSpan | undefined {
  return s === undefined ? undefined : { start: s.start, end: s.end }
}

