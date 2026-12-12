/**
 * Cross-check extension "panchanga2-ext" (docs/ARCHITECTURE.md "Extension registry"; spec panchanga §16.4). W1 owner
 * E6b. The oracle side is `oracle/py/panchanga_periods.py` `panchanga2_ext`, written from the same spec text.
 *
 * Per case, with the case's calc settings and ΔT (the runner fixes both): the §15 day divisions and periods of the
 * case's civil date at two places with the case's longitude, P0 at the case latitude and altitude and P1 at the
 * derived high latitude φ1 = s·(64 + (|φ0| mod 8)) and 1000 m of sky-ext (so that polar and partial days, and the dip
 * under `useElevation`, are exercised), and the Hindu day containing the case instant at P0 (§15.14). The date is read
 * on the case's fixed-offset clock (§15.0.5). Every instant is a `*_jd` key (compare.py: 1e-5 d); the day and night
 * lengths are plain floats in days (1e-9). The natal bala uses the case chart's own Moon (§15.12, chart basis).
 */
import type { CalcSettings, CivilDaySunrise, ElementSpan, GeoPosition, JdUt, SevenPlanetId, TimeSpan } from '@shared/types'
import { sunriseOnCivilDate, sweJulday } from '../ephemeris'
import { dateLineShift, elevationOf, jdToGregorian } from '../math'
import {
  dayDivisions,
  dayWindow,
  isBhadra,
  localMeanMidnight,
  vedicDayOf,
  type ChoghadiyaQuality,
  type DayDivisions,
  type DayMissingEvent,
  type DayUnavailableKey,
  type NatalMoon,
} from '../panchangaPeriods'
import { vedicDayAt } from '../vedicDay'
import type { DumpExtContext } from './context'
import { SKY_P1_ELEVATION_M, skyHighLatitude } from './sky'

export interface DumpSpan {
  start_jd: number
  end_jd: number
}

export interface DumpElement extends DumpSpan {
  index: number
}

export interface DumpTagged extends DumpElement {
  kshaya: boolean
}

export interface DumpNakshatra extends DumpTagged {
  pada_ends_jd: { at_jd: number }[]
}

export interface DumpKarana extends DumpTagged {
  bhadra: boolean
}

export interface DumpGhatiWindow extends DumpSpan {
  nakshatra: number
  ghati: number
}

export interface DumpChoghadiya extends DumpSpan {
  lord: SevenPlanetId
  quality: ChoghadiyaQuality
}

/** One place of the section (panchanga §16.4 `place`). */
export interface DumpPanchanga2Place {
  lat: number
  sun: {
    sunrise_jd: number | null
    sunset_jd: number | null
    next_sunrise_jd: number | null
    previous_sunrise_jd: number | null
    previous_sunset_jd: number | null
  }
  clock: DumpSpan
  sunrise_clock_date: CivilDaySunrise['sunriseClockDate']
  clock_sunrise: { at_jd: number; kind: NonNullable<CivilDaySunrise['clockSunrise']>['kind'] } | null
  window: DumpSpan
  day: boolean
  night: boolean
  prev_night: boolean
  vara: number | null
  dinamana: number | null
  ratrimana: number | null
  elements: { tithi: DumpTagged[]; nakshatra: DumpNakshatra[]; yoga: DumpTagged[]; karana: DumpKarana[]; moon_rashi: DumpElement[] }
  udaya: { tithi: number; nakshatra: number; yoga: number } | null
  vriddhi: { tithi: boolean; nakshatra: boolean; yoga: boolean }
  following: { tithi: DumpElement[]; nakshatra: DumpElement[]; yoga: DumpElement[]; karana: (DumpElement & { bhadra: boolean })[] }
  rahu_kalam: DumpSpan | null
  yamaganda: DumpSpan | null
  gulika_kalam: DumpSpan | null
  abhijit: DumpSpan | null
  muhurtas: { day: DumpSpan[]; night: DumpSpan[] } | null
  horas: (DumpSpan & { lord: SevenPlanetId })[]
  hora_following: { lord: SevenPlanetId; start_jd: number } | null
  choghadiya: { day: DumpChoghadiya[]; night: DumpChoghadiya[] } | null
  choghadiya_following: { lord: SevenPlanetId; quality: ChoghadiyaQuality; start_jd: number } | null
  periods: {
    durmuhurta: (DumpSpan & { part: 'day' | 'night'; muhurta: number })[]
    nishita: DumpSpan | null
    brahma_muhurta: DumpSpan | null
    varjyam: DumpGhatiWindow[]
    amrita_kala: DumpGhatiWindow[]
    bhadra: DumpSpan[]
  }
  moon_events: { rises: { at_jd: number }[]; sets: { at_jd: number }[]; moonrise_jd: number | null; moonset_jd: number | null }
  natal: {
    moon_nakshatra: number
    moon_sign: number
    tara: (DumpSpan & { nakshatra: number; count: number; tara: number; favourable: boolean })[]
    chandra: (DumpSpan & { sign: number; house: number; favourable: boolean; ashtama: boolean })[]
  }
  unavailable: DayUnavailableKey[]
  missing: DayMissingEvent[]
  polar_undefined: boolean
}

/** Output shape of "panchanga2-ext" (panchanga §16.4; key order as in the spec and the oracle). */
export interface DumpPanchanga2Ext {
  date: string
  places: [DumpPanchanga2Place, DumpPanchanga2Place]
  vedic_day: { date: string; sunrise_jd: number | null; window: DumpSpan }
}

function pad(n: number, width: number): string {
  return String(n).padStart(width, '0')
}

const span = (s: TimeSpan): DumpSpan => ({ start_jd: s.start, end_jd: s.end })
const spanOrNull = (s: TimeSpan | null): DumpSpan | null => (s === null ? null : span(s))
const element = (e: ElementSpan): DumpElement => ({ index: e.index, start_jd: e.start, end_jd: e.end })
const tagged = (kshaya: readonly boolean[]) => (e: ElementSpan, i: number): DumpTagged => ({ ...element(e), kshaya: kshaya[i] === true })
/** Karana entries carry kshaya = false (§15.13). */
const karana = (e: ElementSpan): DumpKarana => ({ ...element(e), kshaya: false, bhadra: isBhadra(e.index) })
const followingKarana = (e: ElementSpan): DumpElement & { bhadra: boolean } => ({ ...element(e), bhadra: isBhadra(e.index) })

function placeOf(lat: number, dd: DayDivisions, natalMoon: NatalMoon): DumpPanchanga2Place {
  const ev = dd.events
  const natal = dd.natal
  if (natal === undefined || natal === null) throw new Error('panchanga2-ext: the natal bala is missing')
  return {
    lat,
    sun: {
      sunrise_jd: ev.sunrise,
      sunset_jd: ev.sunset,
      next_sunrise_jd: ev.nextSunrise,
      previous_sunrise_jd: ev.previousSunrise,
      previous_sunset_jd: ev.previousSunset,
    },
    clock: span(dd.clock),
    sunrise_clock_date: dd.sunriseClock.sunriseClockDate,
    clock_sunrise: dd.sunriseClock.clockSunrise === null ? null : { at_jd: dd.sunriseClock.clockSunrise.at, kind: dd.sunriseClock.clockSunrise.kind },
    window: span(dd.window),
    day: dd.availability.day,
    night: dd.availability.night,
    prev_night: dd.availability.previousNight,
    vara: dd.vara === null ? null : dd.vara.index,
    dinamana: dd.dinamana,
    ratrimana: dd.ratrimana,
    elements: {
      tithi: dd.lists.tithi.map(tagged(dd.status.kshaya.tithi)),
      nakshatra: dd.lists.nakshatra.map((e, i) => ({
        ...tagged(dd.status.kshaya.nakshatra)(e, i),
        pada_ends_jd: (dd.padaEnds[i] ?? []).map((t) => ({ at_jd: t })),
      })),
      yoga: dd.lists.yoga.map(tagged(dd.status.kshaya.yoga)),
      karana: dd.lists.karana.map(karana),
      moon_rashi: dd.lists.moonRashi.map(element),
    },
    udaya: dd.status.udaya === null ? null : { ...dd.status.udaya },
    vriddhi: { ...dd.status.vriddhi },
    following: {
      tithi: dd.following.tithi.map(element),
      nakshatra: dd.following.nakshatra.map(element),
      yoga: dd.following.yoga.map(element),
      karana: dd.following.karana.map(followingKarana),
    },
    rahu_kalam: spanOrNull(dd.rahuKalam),
    yamaganda: spanOrNull(dd.yamaganda),
    gulika_kalam: spanOrNull(dd.gulikaKalam),
    abhijit: spanOrNull(dd.abhijit),
    muhurtas: dd.muhurtas === null ? null : { day: dd.muhurtas.day.map(span), night: dd.muhurtas.night.map(span) },
    horas: dd.horas.map((h) => ({ lord: h.lord, ...span(h) })),
    hora_following: dd.horaFollowing === null ? null : { lord: dd.horaFollowing.lord, start_jd: dd.horaFollowing.start },
    choghadiya:
      dd.choghadiya === null
        ? null
        : {
            day: dd.choghadiya.day.map((c) => ({ lord: c.lord, quality: c.quality, ...span(c) })),
            night: dd.choghadiya.night.map((c) => ({ lord: c.lord, quality: c.quality, ...span(c) })),
          },
    choghadiya_following:
      dd.choghadiyaFollowing === null
        ? null
        : { lord: dd.choghadiyaFollowing.lord, quality: dd.choghadiyaFollowing.quality, start_jd: dd.choghadiyaFollowing.start },
    periods: {
      durmuhurta: dd.periods.durmuhurta.map((d) => ({ part: d.part, muhurta: d.muhurta, ...span(d) })),
      nishita: spanOrNull(dd.periods.nishita),
      brahma_muhurta: spanOrNull(dd.periods.brahmaMuhurta),
      varjyam: dd.periods.varjyam.map((w) => ({ nakshatra: w.nakshatra, ghati: w.ghati, ...span(w) })),
      amrita_kala: dd.periods.amritaKala.map((w) => ({ nakshatra: w.nakshatra, ghati: w.ghati, ...span(w) })),
      bhadra: dd.periods.bhadra.map(span),
    },
    moon_events: {
      rises: dd.moonEvents.rises.map((t) => ({ at_jd: t })),
      sets: dd.moonEvents.sets.map((t) => ({ at_jd: t })),
      moonrise_jd: dd.moonEvents.moonrise,
      moonset_jd: dd.moonEvents.moonset,
    },
    natal: {
      moon_nakshatra: natalMoon.nakshatra,
      moon_sign: natalMoon.sign,
      tara: natal.tara.map((t) => ({ nakshatra: t.nakshatra, count: t.tara.count, tara: t.tara.tara, favourable: t.favourable, ...span(t) })),
      chandra: natal.chandra.map((c) => ({ sign: c.sign, house: c.houseFromNatalMoon, favourable: c.favourable, ashtama: c.ashtama, ...span(c) })),
    },
    unavailable: [...dd.unavailable],
    missing: [...dd.missing],
    polar_undefined: dd.polarUndefined,
  }
}

/** §15–§16 divisions of a civil date at one place, on the case's clock, with the natal Moon of the case chart. */
function divisionsAt(
  date: string,
  ymd: { year: number; month: number; day: number },
  geo: GeoPosition,
  s: CalcSettings,
  natal: NatalMoon,
  clock: TimeSpan,
): DayDivisions {
  const sunrise = sunriseOnCivilDate(ymd.year, ymd.month, ymd.day, geo, s)
  return dayDivisions({ date, geo, settings: s, sunrise, jd0: localMeanMidnight(date, geo), clock, natal })
}

export function panchanga2ExtDump(ctx: DumpExtContext): DumpPanchanga2Ext {
  const r = ctx.chart
  const s = r.settings
  const jd: JdUt = r.time.jdUt
  const raw = ctx.case?.['tz_offset_hours']
  const tzHours = typeof raw === 'number' && Number.isFinite(raw) ? raw : (r.time.offsetMinutes ?? 0) / 60
  const { lat, lon } = r.input.place
  const elevation = elevationOf(r.input.place)
  const k = dateLineShift(tzHours * 60, lon)
  // Civil date (as panchanga-ext and sky-ext): N = floor(jd_ut + tz_offset_hours/24 + 0.5).
  const N = Math.floor(jd + tzHours / 24 + 0.5)
  const g = jdToGregorian(N - 0.5)
  if (sweJulday(g.year, g.month, g.day, 0) !== N - 0.5) throw new Error(`panchanga2-ext: civil date of JD ${N - 0.5} does not round-trip`)
  const date = `${pad(g.year, 4)}-${pad(g.month, 2)}-${pad(g.day, 2)}`
  const natal: NatalMoon = { nakshatra: r.bodies.Mo.nakshatra.index, sign: r.bodies.Mo.sign }

  const geoAt = (phi: number, alt: number): GeoPosition => ({ lat: phi, lon, elevation: alt, dateLineShift: k })
  const lat1 = skyHighLatitude(lat)
  // §15.0.5 / §16.4 the case's fixed-offset clock: c0 = julday(Y, M, D, 0h) − tz_offset_hours/24, c1 = c0 + 1.
  const c0 = N - 0.5 - tzHours / 24
  const clock: TimeSpan = { start: c0, end: c0 + 1 }
  const places: [DumpPanchanga2Place, DumpPanchanga2Place] = [
    placeOf(lat, divisionsAt(date, g, geoAt(lat, elevation), s, natal, clock), natal),
    placeOf(lat1, divisionsAt(date, g, geoAt(lat1, SKY_P1_ELEVATION_M), s, natal, clock), natal),
  ]

  // §15.14 the Hindu day containing the case instant at P0, and its window W (§15.0.3).
  const geo0 = geoAt(lat, elevation)
  const v = vedicDayOf(jd, geo0, s)
  const next = v.sunrise === null ? null : vedicDayAt(v.sunrise, geo0, s).nextSunrise
  const w = dayWindow(v.sunrise, next, localMeanMidnight(v.date, geo0))
  return { date, places, vedic_day: { date: v.date, sunrise_jd: v.sunrise, window: span(w) } }
}
