/**
 * Which time resolutions carry the birthplace clock (spec astro-core §4.4 LM-10 "Display of other dates", "Which
 * charts"; orchestrator rulings 9, 11 and 13, 2026-12-08): the presence rule of `TimeResolution.birthplaceClock`.
 *
 * One function, `withBirthplaceClock`, gives a record its descriptor. Every engine entry that returns or reads a
 * chart's time record calls it on the record its seams resolved: `resolveChartTime` (src/engine/chart.ts, behind both
 * `computeChart` and the `resolveTime` IPC channel) and `unknownTimeAlternatives` (src/engine/unknownTime.ts, whose
 * UT-6 daśā candidates read the calendar zone from the record, unknown-time UT-6.3). So the channel, the chart and the
 * alternatives carry the same descriptor and the same calendar zone. It lives here, not in chart.ts, so that
 * unknownTime.ts can call it without importing chart.ts (which imports unknownTime.ts).
 */
import type { CalcSettings, ChartInput, JdUt, TimeResolution } from '@shared/types'
import { instantMs, MS_PER_DAY } from '@shared/format'
import { MAX_PRE_BIRTH_PERIOD_DAYS } from '../dasha/lookBack'
import { birthplaceClockOf, CLOCK_SCAN_END, isLmtEra, ownClockWithin, territoryOfBirthplace } from './lmt'
import { ianaZone } from './zone'

/** The UT-9 `data` fields that hold an instant the TIME_UNKNOWN warning reports besides the working moment. */
const REPORTED_INSTANT_KEYS = ['windowStartJdUt', 'windowEndJdUt', 'sunriseJdUt', 'clockSunriseJdUt'] as const

/**
 * The instants (JD UT) an unknown-time resolution reports besides its working moment, read from its TIME_UNKNOWN
 * warning (unknown-time UT-9 `data`): the window's ends U0 (`windowStartJdUt`) and U1 (`windowEndJdUt`), and the
 * sunrises `sunriseJdUt` and `clockSunriseJdUt` when not null. Empty for a resolution without that warning.
 * `shownSpan` takes them in, so the span holds them whatever the look-back bound.
 */
export function unknownTimeInstants(time: Pick<TimeResolution, 'warnings'>): JdUt[] {
  const data = time.warnings.find((w) => w.code === 'TIME_UNKNOWN')?.data
  if (data === undefined) return []
  const out: JdUt[] = []
  for (const key of REPORTED_INSTANT_KEYS) {
    const v = data[key]
    if (typeof v === 'number') out.push(v)
  }
  return out
}

/**
 * astro-core §4.4 LM-10 "Display of other dates" (orchestrator rulings 9, 11 and 13, 2026-12-08): a chart entered in
 * zone mode (a clock time in an IANA zone, an unknown time or an iṣṭakāla whose offset comes from the zone; `time.zone`
 * set) whose clock over time is not simply its IANA zone carries `birthplaceClock`, the clock its birthplace kept at
 * every instant on the chart's own clock model (`birthplaceClockOf`), so the renderer shows the chart's other dates on
 * it, and the daśā calendar zone (dashas §1.2.2) and the unknown-time daśā candidates (unknown-time UT-6.3) follow it.
 * Such a chart is
 * - an LMT-era birth (`lmtEra`, the record's or today's rules', `isLmtEra`), or
 * - a birth at a territory birthplace (`territoryLegal`, or a birthplace inside an LM-10 territory of the zone at any
 *   date, `territoryOfBirthplace`: Belfast in 1920 still kept −0:23:42 before 1880), or
 * - (ruling 13) a chart that can show an instant on a clock of the birthplace's own: the model is `fixed` somewhere in
 *   `shownSpan`, from the birth minus the look-back bound to the end of the forward range (`ownClockWithin`). Ottawa
 *   1895-01-01 12:00 EST, whose Viṃśottarī starts in 1877 on Ottawa mean time; Buffalo 1883-11-18, whose 00:00 and
 *   sunrise are on Buffalo mean time and whose noon is on EST,
 * and its descriptor, birth segment included, is not the IANA zone alone (under `zoneLmt` outside a territory the model
 * is the zone at every instant, the zone's LMT line included, so only a birth segment keeps it; a zone chart without a
 * descriptor is shown on its zone, `chartWallZone`). A chart on a fixed offset or in LMT mode (`zone` null) keeps that
 * one clock for every instant (the user chose it) and an unresolved one has no birth: both are returned as is, as is
 * every other zone chart.
 * The birth keeps the offset its record used (`offsetMinutes`: a pin, a reading chosen in a gap) through a ±1 s segment
 * (`birthplaceClockOf`). That segment is not a clock the birthplace kept and never makes the presence test above pass
 * (`ownClockWithin` reads the model), but a chart the test includes keeps it even where the rest of its list is the
 * zone: London 1840-01-12 12:00 pinned on its mean time (−0.50296 min) and reopened under `zoneLmt` (an LMT-era birth)
 * carries [zone, the pin's second, zone], so its birth reads on the pin and every other instant on the zone. A chart the
 * test leaves out carries none, pinned or not: Holyhead 1900 pinned on −0:25:21, whose drifted pin `chartWallZone` then
 * reads at every instant (astro-core §4.7 ZR-4), as before ruling 11.
 * `time` is the record a seam of `resolveChartTime` returned (`resolveUnknownTime`, `resolveTimeInput`, `resolveTime`;
 * none of them sets `birthplaceClock`).
 */
export function withBirthplaceClock(time: TimeResolution, input: ChartInput, settings: CalcSettings): TimeResolution {
  if (time.zone === null || time.utcIso === null || time.offsetMinutes === null) return time
  const geo = { lat: input.place.lat, lon: input.place.lon }
  const zone = ianaZone(time.zone)
  const policy = settings.core.time.lmtPolicy
  const utcMs = Date.parse(time.utcIso)
  const span = shownSpan(time, utcMs)
  const owned =
    time.lmtEra ||
    time.offsetSource === 'territoryLegal' ||
    isLmtEra(zone, utcMs, geo) ||
    territoryOfBirthplace(time.zone, geo) !== null ||
    ownClockWithin(zone, geo, policy, span.from, span.to)
  if (!owned) return time
  const clock = birthplaceClockOf(zone, geo, policy, { utcMs, offsetMinutes: time.offsetMinutes })
  const only = clock[0]
  if (clock.length === 1 && only?.kind === 'zone') return time
  return { ...time, birthplaceClock: clock }
}

/**
 * astro-core §4.4 LM-10 "Display of other dates", "Which charts" (SCOPE ruling 13): the span of instants (UTC ms) a
 * chart can show, both ends included: from the birth `birthMs` minus the look-back bound L to the end of the chart's
 * forward range. L is `MAX_PRE_BIRTH_PERIOD_DAYS` (dashas §1.4, src/engine/dasha/lookBack.ts): the longest period any
 * offered daśā can have begun before the birth, derived from the daśā tables and the settings schema, 21 years
 * (Aṣṭottarī Venus) of the longest year any `dasha.yearLength` can have (`custom` at 400 d), 8400 d whatever the chart's
 * settings, so the time resolution does not change with a daśā setting. The end is `CLOCK_SCAN_END` (2400-01-01: the
 * daśās run `maxAgeYears` past the birth, and the transit views, the Now pill and the time bar read any later date the
 * ephemeris holds; the clock model has no change after it). It holds every instant the time resolution reports too (the
 * birth; an unknown time's window ends U0 and U1 and the sunrises its TIME_UNKNOWN warning names, unknown-time UT-9
 * `data`, `unknownTimeInstants`; an iṣṭakāla's sunrise and the next one, §4.1.1 IK-8), each read as the views read it
 * (display §9.6.0 `instantMs`); they are taken in explicitly, so the span never depends on the bound being longer than a
 * Vedic day.
 */
function shownSpan(time: TimeResolution, birthMs: number): { from: number; to: number } {
  const jds = unknownTimeInstants(time)
  if (time.ishtakala !== undefined) jds.push(time.ishtakala.sunriseJdUt, time.ishtakala.nextSunriseJdUt)
  const ms = jds.map(instantMs)
  return { from: Math.min(birthMs - MAX_PRE_BIRTH_PERIOD_DAYS * MS_PER_DAY, ...ms), to: Math.max(CLOCK_SCAN_END, birthMs, ...ms) }
}
