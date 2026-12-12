/**
 * Cross-check extension "time-ext" (docs/ARCHITECTURE.md "Extension registry"; spec astro-core §4.1.1 IK-9): the
 * iṣṭakāla instants of twelve probes and one round trip per case. W1 owner E4c; the oracle side is
 * oracle/py/timeinput.py `time_ext`.
 *
 * The case's clock is its fixed offset `o = tz_offset_hours·60` (the oracle does no zone lookup), which gives the
 * date-line shift k of every sunrise search. The section reads only `core.sunrise.*`: it probes both ghaṭī units, so
 * `core.time.ishtakalaGhatiUnit` has no effect. Range and polar outcomes are data, never exceptions.
 */
import type { CivilDate, GeoPosition, IshtakalaGhatiUnit, JdUt } from '@shared/types'
import { dateLineShift } from '../math'
import { civilDateOfJdn, formatCivilDate } from '../time/civil'
import { ishtakalaDay, ishtakalaInstant, type IshtakalaDay } from '../timeInput'
import { vedicDayAt } from '../vedicDay'
import type { DumpExtContext } from './context'

/** The outcome of resolving one count: an instant, or the error code the resolver would throw. */
export type DumpTimeExtError = 'TIME_ISHTAKALA_RANGE' | 'TIME_ISHTAKALA_POLAR'

export interface DumpTimeExtProbe {
  unit: IshtakalaGhatiUnit
  ghati: number
  vighati: number
  jd_ut: JdUt | null
  error: DumpTimeExtError | null
}

export interface DumpTimeExtRoundtrip {
  vedic_day_date: string | null
  ghati: number | null
  vighati: number | null
  jd_ut: JdUt | null
  error: DumpTimeExtError | null
}

/** Output shape of "time-ext" (astro-core §4.1.1 IK-9). */
export interface DumpTimeExt {
  vedic_day_date: string
  sunrise: JdUt | null
  next_sunrise: JdUt | null
  /** 12 probes: each (ghati, vighati) pair under `mean24min`, then `dayFraction`. */
  probes: DumpTimeExtProbe[]
  roundtrip: DumpTimeExtRoundtrip
}

/** IK-9 probe units, in the spec's nesting order (inner loop). */
const UNITS: readonly IshtakalaGhatiUnit[] = ['mean24min', 'dayFraction']

function caseNumber(c: Readonly<Record<string, unknown>>, key: string): number {
  const v = c[key]
  if (typeof v !== 'number' || !Number.isFinite(v)) throw new Error(`time-ext: case field ${key} is not a finite number`)
  return v
}

/** IK-4/IK-5/IK-6 for one count against a day, as data. */
function probe(day: IshtakalaDay, ghati: number, vighati: number, unit: IshtakalaGhatiUnit): { jd_ut: JdUt | null; error: DumpTimeExtError | null } {
  if (day.sunrise === null || day.nextSunrise === null) return { jd_ut: null, error: 'TIME_ISHTAKALA_POLAR' }
  const r = ishtakalaInstant(day.sunrise, day.nextSunrise, ghati, vighati, unit)
  return r.inRange ? { jd_ut: r.jdUt, error: null } : { jd_ut: null, error: 'TIME_ISHTAKALA_RANGE' }
}

export function timeExtDump(ctx: DumpExtContext): DumpTimeExt | null {
  const c = ctx.case
  if (c === null) return null
  const jdUt = caseNumber(c, 'jd_ut')
  const tzHours = caseNumber(c, 'tz_offset_hours')
  const lat = caseNumber(c, 'lat')
  const lon = caseNumber(c, 'lon')
  const geo: GeoPosition = { lat, lon, elevation: caseNumber(c, 'alt'), dateLineShift: dateLineShift(tzHours * 60, lon) }
  const settings = ctx.chart.settings

  // The case's civil date D and its clock time as a count Ec (vighaṭīs since civil midnight).
  const x = jdUt + 0.5 + tzHours / 24
  const jdn = Math.floor(x)
  const f = x - jdn
  const date: CivilDate = civilDateOfJdn(jdn)
  const day = ishtakalaDay(date, geo, settings)
  const ec = f * 3600
  const gc = Math.floor(ec / 60)
  const vc = ec - 60 * gc
  const pairs: readonly (readonly [number, number])[] = [
    [0, 0],
    [gc, vc],
    [29, 59.75],
    [59, 59.5],
    [60, 0],
    [60, 30],
  ]
  const probes: DumpTimeExtProbe[] = []
  for (const [ghati, vighati] of pairs) {
    for (const unit of UNITS) probes.push({ unit, ghati, vighati, ...probe(day, ghati, vighati, unit) })
  }

  // Round trip: the case instant as an iṣṭakāla from the sunrise of its own Vedic day, resolved under mean24min.
  let roundtrip: DumpTimeExtRoundtrip
  const st = vedicDayAt(jdUt, geo, settings).sunrise
  if (st === null) {
    roundtrip = { vedic_day_date: null, ghati: null, vighati: null, jd_ut: null, error: 'TIME_ISHTAKALA_POLAR' }
  } else {
    const dt = civilDateOfJdn(Math.floor(st + 0.5 + tzHours / 24))
    const et = (jdUt - st) * 3600
    const gt = Math.floor(et / 60)
    const vt = et - 60 * gt
    roundtrip = { vedic_day_date: formatCivilDate(dt), ghati: gt, vighati: vt, ...probe(ishtakalaDay(dt, geo, settings), gt, vt, 'mean24min') }
  }

  return { vedic_day_date: formatCivilDate(date), sunrise: day.sunrise, next_sunrise: day.nextSunrise, probes, roundtrip }
}
