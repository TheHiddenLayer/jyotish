/**
 * The words the Pañcāṅga Orrery names things with (docs/spec/redesign/IN-orrery.md §4): the label mode's names, the
 * display's numerals and clock, the record's zone. Formatting and lookups only (D24).
 */
import { useMemo } from 'react'
import { formatClock, instantMs, toNumerals, zoneOffsetMs } from '@shared/format'
import type { DayPanchanga, DisplaySettings, Place } from '@shared/types'
import { karanaLabel, masaLabel, nakshatraName, sanskritMode, signAbbr, signName, tithiLabel, yogaLabel, type LabelMode } from '../../model/names'
import { dayHolds } from '../../model/panchangaDay'
import { civilDate, formatOffset, wallParts, zoneAbbr, type ZoneSpec } from '../../model/time'
import { nakRingLabel } from '../../model/wheel'
import { INSTANT_END, INSTANT_MIN, instantInRange } from '../kit/bus'
import { TRUNCATED } from '../kit/format'
import type { OrrNames } from './model'

/** A Devanagari letter: a name holding one is tagged `sa-Deva`, else `sa-Latn` (the tag follows the script set). */
const DEVANAGARI = /[\u0900-\u097F]/

/**
 * The instant n days on at the same clock time in the zone (R21: the date field, `,` / `.` and ⇧← / ⇧→ move the view
 * instant to the same clock time on another civil day): n whole days, then the zone's change of offset between the two
 * put back.
 */
export function sameClockDaysOn(t: number, n: number, zone: ZoneSpec): number {
  const a = wallParts(t, zone)
  const b = wallParts(t + n, zone)
  const d = a.hour * 60 + a.minute - (b.hour * 60 + b.minute)
  const off = ((((d + 720) % 1440) + 1440) % 1440) - 720
  return t + n + off / 1440
}

/**
 * The instant a move to a date in range takes (SCOPE C90; IN-orrery §5): `jd` (the same clock on that date) where the
 * bus's range holds it, else the range's instant nearest it, its first instant or its last whole minute. At the range's
 * edge a date in range can put the same clock outside it (the day dated 2399-11-30 runs past 2399-12-01 00:00 UT
 * wherever its window ends after that instant, and the day dated 1800-02-01 starts before 1800-02-01 00:00 UT wherever
 * its window starts before it: IN-orrery §5); the view then moves the instant into the date's day once its record lands
 * (review 1 of wave 4: the view refused the date while the kit said it was supported).
 */
export function inRangeNearest(jd: number): number {
  return instantInRange(jd) ? jd : jd < INSTANT_MIN ? INSTANT_MIN : INSTANT_END - 1 / 1440
}

/**
 * Where the move into a landed date's record takes the instant (IN-orrery §5; SCOPE C146): `from`, the same clock a day
 * on or back where the record holds it and the bus takes it, else the record's sunrise (its window's start where it has
 * none); `at`, `from` held inside the bus's range (`inRangeNearest`), which the view sets, saying `heldWords(from)`. The
 * day dated 1800-02-01 starts before the range's first instant wherever its window does (Tokyo: its sunrise,
 * 1800-01-31 21:46 UT), and that instant lies inside it (detail-QA round 1: the sunrise went to the bus unclamped and was
 * refused, so the view's date and its instant disagreed and the kit said the range message for a date in range).
 */
export function alignInto(rec: Pick<DayPanchanga, 'window' | 'warnings' | 'sun'>, t: number, zone: ZoneSpec): { from: number; at: number } {
  const from = [1, -1].map((k) => sameClockDaysOn(t, k, zone)).find((x) => dayHolds(rec, x) && instantInRange(x)) ?? rec.sun.sunrise ?? rec.window.start
  return { from, at: inRangeNearest(from) }
}

/**
 * What a move to a date in range says where the same clock lies outside the bus's range and `inRangeNearest` puts the
 * range's nearest instant in its place (IN-orrery §5; R-G: a clamp is said), named by `dateTime`; null where the same
 * clock stands (review 2 of wave 4: the clock moved from 05:00 to 15:59 PST and nothing was said).
 */
export function heldWords(jd: number, dateTime: (jd: number) => string): string | null {
  if (instantInRange(jd)) return null
  return jd < INSTANT_MIN
    ? `The same clock time lies before the supported range: the view moves to its first instant, ${dateTime(INSTANT_MIN)}`
    : `The same clock time lies past the supported range: the view moves to its last minute, ${dateTime(INSTANT_END - 1 / 1440)}`
}

/**
 * What the names read of the place: its country, whose English names the zone's short name is asked in (`IST`, `BST`).
 * The offset is never a day record's: each instant is named by the zone's own offset at that instant (IN-orrery §9),
 * so a Year's new moon in summer reads `BST` beside a December day record. The place's own, never a day record's, so
 * the names need no record and a record held from another place names nothing (IN-orrery §13.1; review 2: before the
 * day record landed an instant read `17:39 Asia/Kolkata`, and London's year read `IST` from Howrah's record).
 */
export interface NamePlace {
  countryCode: string | undefined
}

/** The place's `NamePlace`, kept while its country holds: a step into the next day builds no drawing, check or row again (T-PERF). */
export function useNamePlace(place: Pick<Place, 'countryCode'>): NamePlace {
  const cc = place.countryCode
  return useMemo(() => ({ countryCode: cc }), [cc])
}

/** The instants a names object keeps its zone names for. */
const ABBR_KEPT = 512

/** The words the readout, the legend and the titles name things with (formatting only: D24). */
export function orrNames(display: DisplaySettings, mode: LabelMode, zone: ZoneSpec, place: NamePlace | null): OrrNames {
  const numerals = display.format.numerals
  const num = (s: string): string => toNumerals(s, numerals)
  const hi = sanskritMode(mode) === 'hi'
  const script = display.labels.script === 'hi' ? 'hi' : 'en'
  const langOf = (text: string): 'sa-Latn' | 'sa-Deva' => (DEVANAGARI.test(text) ? 'sa-Deva' : 'sa-Latn')
  const clock = display.format.clock
  const time = (jd: number): string => num(formatClock(wallParts(jd, zone), { clock }))
  const date = (jd: number): string => num(civilDate(jd, zone))
  // the zone's name at the instant, by the zone's own offset there (the wall time's, `wallParts`), never the day
  // record's: a year spans a clock change (IN-orrery §9). Kept per instant for this names object: `zoneAbbr` builds
  // its ICU formatters on each call (0.08 ms a call in node), and the Year scope's titles name the same new moons many
  // times; emptied at ABBR_KEPT instants
  const abbrs = new Map<number, string>()
  const abbr = (jd: number): string => {
    const hit = abbrs.get(jd)
    if (hit !== undefined) return hit
    const a = zoneAbbr(jd, zone, place?.countryCode, null) ?? num(formatOffset(zoneOffsetMs(zone, instantMs(jd)) / 60_000))
    if (abbrs.size >= ABBR_KEPT) abbrs.clear()
    abbrs.set(jd, a)
    return a
  }
  return {
    num,
    fmt: { ...TRUNCATED, numerals },
    langOf,
    // the Latin script's abbreviations are English (`Cp`, display §2.2), as are the `en` mode's names (`Aries`)
    signLang: (abbr) => {
      if (abbr) return script === 'hi' ? 'sa-Deva' : 'en'
      return hi ? 'sa-Deva' : mode === 'en' ? 'en' : 'sa-Latn'
    },
    hi,
    sign: (s) => signName(s, mode),
    // the sign band's label: the abbreviation in Latin, the name in Devanagari (whose shared short forms cut mid-word)
    signAbbr: (s) => (script === 'hi' ? signName(s, 'hi') : signAbbr(s, script)),
    nak: (i) => nakshatraName(i, display),
    nakShort: (i) => nakRingLabel(i, mode),
    tithi: (i) => tithiLabel(i + 1, mode),
    yoga: (i) => yogaLabel(i, mode),
    karana: (k) => karanaLabel(k, mode),
    masa: (i, adhika) => masaLabel(i, adhika, mode),
    dateTime: (jd) => `${date(jd)} ${time(jd)} ${abbr(jd)}`,
    time,
    date,
  }
}
