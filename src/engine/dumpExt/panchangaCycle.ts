/**
 * Cross-check extension "panchanga-cycle-ext" (docs/spec/redesign/IR-PA.md §8; IC §13): PA2 + PA4, PA5. Owner IR-PA.
 * The oracle side is `oracle/py/panchanga_cycle.py` `panchanga_cycle_ext`, written from the same text.
 *
 * Per case, with the case's calc settings and ΔT (the runner fixes both): the pañcāṅga cycle at the case instant at two
 * places with the case's longitude, P0 at the case latitude and altitude and P1 at φ1 = s·(64 + (|φ0| mod 8)) and
 * 1000 m (as panchanga2-ext, so that unclassified records and days that are not ordinary are frequent), with every
 * sunrise's date read on the case's fixed-offset clock; the karaṇa table; and `yogaVriddhi` of the case's civil date
 * at each place. Every instant is a `*_jd` key; `elong`, `moon_lon` and `yoga_sum` are degrees. The section is null
 * when the entry refuses the case instant (IR-PA §1).
 */
import type { CycleRecord, CycleSunrise, DayPanchanga, KaranaName, Place } from '@shared/types'
import { sweJulday } from '../ephemeris'
import { jdToGregorian } from '../math'
import { dayPanchanga } from '../panchanga'
import { panchangaCycleDetail, panchangaCycleInRange, type PanchangaCycleDetail } from '../panchangaCycle'
import type { DumpExtContext } from './context'
import { SKY_P1_ELEVATION_M, skyHighLatitude } from './sky'

export interface DumpCycleRecord {
  start_jd: number
  end_jd: number
  classified: boolean
  elements: { index: number; start_jd: number; end_jd: number; sunrises: { at_jd: number }[]; kshaya: boolean; vriddhi: boolean }[]
}

export interface DumpCycleSunrise {
  at_jd: number
  date: string
  elong: number
  moon_lon: number
  yoga_sum: number
  udaya: { tithi: number; nakshatra: number; yoga: number }
  near_boundary: string[]
}

/** One place of the section (IR-PA §8 `place`). */
export interface DumpPanchangaCyclePlace {
  lat: number
  calendar_ayanamsa: string
  sunrise_definition: string
  polar_undefined: boolean
  new_moons: [{ at_jd: number }, { at_jd: number }]
  tithi: DumpCycleRecord
  nakshatra: DumpCycleRecord
  yoga: DumpCycleRecord
  sunrises: DumpCycleSunrise[]
  /** The case's civil date and `dayPanchanga(date).yogaVriddhi` there (IR-PA §4, §8). */
  day: { date: string; yoga_vriddhi: DayPanchanga['yogaVriddhi'] }
}

/** Output shape of "panchanga-cycle-ext" (IR-PA §8; key order as in the spec and the oracle). */
export interface DumpPanchangaCycleExt {
  jd_ut: number
  places: [DumpPanchangaCyclePlace, DumpPanchangaCyclePlace]
  karana: { fixed_order: string; names: KaranaName[]; vishti: boolean[]; fixed: boolean[] }
}

function pad(n: number, width: number): string {
  return String(n).padStart(width, '0')
}

function record(r: CycleRecord): DumpCycleRecord {
  return {
    start_jd: r.start,
    end_jd: r.end,
    classified: r.classified,
    elements: r.elements.map((e) => ({
      index: e.index,
      start_jd: e.start,
      end_jd: e.end,
      sunrises: e.sunrises.map((t) => ({ at_jd: t })),
      kshaya: e.kshaya,
      vriddhi: e.vriddhi,
    })),
  }
}

function sunrise(s: CycleSunrise): DumpCycleSunrise {
  return {
    at_jd: s.jdUt,
    date: s.date,
    elong: s.elong,
    moon_lon: s.moonLon,
    yoga_sum: s.yogaSum,
    udaya: { ...s.udaya },
    near_boundary: [...s.nearBoundary],
  }
}

function placeOf(lat: number, d: PanchangaCycleDetail, day: DumpPanchangaCyclePlace['day']): DumpPanchangaCyclePlace {
  const c = d.cycle
  return {
    lat,
    calendar_ayanamsa: c.calendarAyanamsa,
    sunrise_definition: c.sunriseDefinition,
    polar_undefined: c.polarUndefined,
    new_moons: [{ at_jd: c.newMoons[0] }, { at_jd: c.newMoons[1] }],
    tithi: record(c.tithi),
    nakshatra: record(c.nakshatra),
    yoga: record(c.yoga),
    sunrises: c.sunrises.map(sunrise),
    day,
  }
}

export function panchangaCycleExtDump(ctx: DumpExtContext): DumpPanchangaCycleExt | null {
  const r = ctx.chart
  const s = r.settings
  const jd = r.time.jdUt
  if (!panchangaCycleInRange(jd)) return null // IR-PA §8: the entry refuses the instant (§1)
  const raw = ctx.case?.['tz_offset_hours']
  const tzHours = typeof raw === 'number' && Number.isFinite(raw) ? raw : (r.time.offsetMinutes ?? 0) / 60
  const offsetMinutes = tzHours * 60
  // IR-PA §8 Day: N = floor(jd_ut + tz_offset_hours/24 + 0.5), the case's civil date.
  const N = Math.floor(jd + tzHours / 24 + 0.5)
  const g = jdToGregorian(N - 0.5)
  if (sweJulday(g.year, g.month, g.day, 0) !== N - 0.5) throw new Error(`panchanga-cycle-ext: civil date of JD ${N - 0.5} does not round-trip`)
  const date = `${pad(g.year, 4)}-${pad(g.month, 2)}-${pad(g.day, 2)}`

  const placeAt = (place: Place): { out: DumpPanchangaCyclePlace; detail: PanchangaCycleDetail } => {
    const detail = panchangaCycleDetail(place, s, jd, { fixedOffsetMinutes: offsetMinutes })
    const day = { date, yoga_vriddhi: dayPanchanga(date, place, s, offsetMinutes).yogaVriddhi }
    return { out: placeOf(place.lat, detail, day), detail }
  }
  const p0 = r.input.place
  const P0 = placeAt(p0)
  const P1 = placeAt({ ...p0, lat: skyHighLatitude(p0.lat), elevation: SKY_P1_ELEVATION_M })
  const karana = P0.detail.cycle.karana
  return {
    jd_ut: jd,
    places: [P0.out, P1.out],
    karana: { fixed_order: karana.fixedOrder, names: [...karana.names], vishti: [...karana.vishti], fixed: [...karana.fixed] },
  }
}
