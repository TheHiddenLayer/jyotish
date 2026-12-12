/**
 * Cross-check extension "calendar-year-ext" (docs/spec/redesign/IR-PA3.md §6, for INT to fold into ARCHITECTURE
 * "Extension: calendar-year-ext"): PA3. Owner IR-PA3. The oracle side is `oracle/py/calendar_year.py`
 * `calendar_year_ext`, written from the same text.
 *
 * Per case, with the case's calc settings and ΔT (the runner fixes both): `calendarYear` at the case place for the
 * proleptic Gregorian year of the case's civil date N = floor(jd_ut + tz_offset_hours/24 + 0.5). Every instant is a
 * `*_jd` key. When the entry refuses the year (§1), it throws and the registry makes the section null, as the oracle
 * side does; no generated case (1900–2100, named modes) is refused.
 */
import type { AyanamsaMode, PlanetId } from '@shared/types'
import { calendarYear } from '../calendarYear'
import { civilDateOfJdn } from '../time/civil'
import type { DumpExtContext } from './context'

/** Output shape of "calendar-year-ext" (IR-PA3 §6; key order as in the spec and the oracle). */
export interface DumpCalendarYearExt {
  year: number
  start_jd: number
  end_jd: number
  calendar_ayanamsa: AyanamsaMode
  months: { name: number; adhika: boolean; kshaya_follows: boolean; start_jd: number; end_jd: number }[]
  sankrantis: { at_jd: number; sign: number }[]
  margins: { new_moon_jd: number; sankranti_jd: number; sign: number; hours: number; arcmin: number }[]
  sun: {
    body: PlanetId
    max_error_deg: number
    patches: { t0_jd: number; step_days: number; n: number; lon: number[]; speed: number[] }[]
  }
  source: string
}

export function calendarYearExtDump(ctx: DumpExtContext): DumpCalendarYearExt {
  const r = ctx.chart
  const jd = r.time.jdUt
  const raw = ctx.case?.['tz_offset_hours']
  const tzHours = typeof raw === 'number' && Number.isFinite(raw) ? raw : (r.time.offsetMinutes ?? 0) / 60
  // IR-PA3 §6 "The year": the civil date N of the case, as IR-PA §8 "Day"
  const year = civilDateOfJdn(Math.floor(jd + tzHours / 24 + 0.5)).year
  const y = calendarYear({ place: r.input.place, settings: r.settings, year })
  return {
    year,
    start_jd: y.start,
    end_jd: y.end,
    calendar_ayanamsa: y.calendarAyanamsa,
    months: y.months.map((m) => ({ name: m.name, adhika: m.adhika, kshaya_follows: m.kshayaFollows, start_jd: m.start, end_jd: m.end })),
    sankrantis: y.sankrantis.map((s) => ({ at_jd: s.jdUt, sign: s.sign })),
    margins: y.margins.map((m) => ({ new_moon_jd: m.newMoonJdUt, sankranti_jd: m.sankrantiJdUt, sign: m.sign, hours: m.hours, arcmin: m.arcmin })),
    sun: {
      body: y.sun.body,
      max_error_deg: y.sun.maxErrorDeg,
      patches: y.sun.patches.map((p) => ({ t0_jd: p.t0, step_days: p.stepDays, n: p.n, lon: p.lon, speed: p.speed })),
    },
    source: y.source,
  }
}
