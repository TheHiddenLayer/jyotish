/**
 * The Sūryāntara Dial's view model (INSTRUMENTS T1-10; docs/spec/redesign/IN-suryantara.md §2, §6–§8): from the chart,
 * the mode and the engine replies that have landed, each dialled graha as drawn (model.ts), the motion table's rows,
 * the spoken list (Copy as text) and the focus graha's cycle almanac. Pure (no DOM, no React): every value is the
 * engine's, formatted by the app's own formatters; a reply not yet landed leaves its series pending (R-R).
 */
import { AMAVASYA_NAME, PURNIMA_NAME, type DualName } from '@shared/constants'
import { instantMs, toNumerals, zoneOffsetMs } from '@shared/format'
import { DEFAULT_CALC_SETTINGS, sameValue } from '@shared/settings'
import type { ChartResult, DisplaySettings, PlanetId, SynodicCycle, SynodicEvent, TransitSeries } from '@shared/types'
import { angleText, cellVaries, showsRetro, VARIES_TITLE, type AngleFmt } from '../../components/planetFacts'
import { markerText } from '../../model/labels'
import { pointEnglish, sanskritMode, type LabelMode } from '../../model/names'
import { fmtDateTime, formatOffset, jdToMs, wallParts, zoneAbbr, type ZoneSpec } from '../../model/time'
import { UNDETERMINED } from '../../model/vargaView'
import { fail, pass, type CheckResult } from '../kit/checks'
import { angleSeries, MAX_ERROR_DEG, maxErrorOk } from '../kit/series'
import { wrap180, type WheelDirection } from '../kit/frames'
import { BEYOND, FAILED_WORD, PENDING_WORD, type DialInput, type Readout } from './layout'
import {
  DIALLED,
  DAY_SERIES,
  ISSUE_ORDER,
  TABLE_ORDER,
  TRANSIT_CHART,
  approachWords,
  dayEnds,
  dayRange,
  elongPatches,
  elongationOf,
  flagSpoken,
  flagWords,
  grahaAt,
  grahaDay,
  inArc,
  isDialled,
  isInner,
  laneWords,
  refusedAt,
  refusedDay,
  seriesName,
  type DayFlag,
  type DayRange,
  type DialKind,
  type Dialled,
  type GrahaDraw,
} from './model'
import { CHARTS_FROM, CHARTS_UNTIL } from './requests'

/** The cycles that landed for a graha: A at the moment (or the window's start), B at the window's end where A ends inside it. */
export interface GrahaCycles {
  A: SynodicCycle
  B: SynodicCycle | null
}

/**
 * The cycles landed per graha (R-R): A (in ISSUE_ORDER), and over the birth day B where A ends inside the window; a
 * graha whose B is still out is absent.
 */
export function landedCycles(
  kind: DialKind,
  w: { start: number; end: number } | null,
  A: readonly (SynodicCycle | null | undefined)[],
  B: readonly (SynodicCycle | null | undefined)[],
): Partial<Record<Dialled, GrahaCycles>> {
  const out: Partial<Record<Dialled, GrahaCycles>> = {}
  ISSUE_ORDER.forEach((p, i) => {
    const a = A[i]
    if (!a) return
    const needB = kind === 'day' && w !== null && a.end < w.end
    const b = needB ? (B[i] ?? null) : null
    if (needB && !b) return
    out[p] = { A: a, B: b }
  })
  return out
}

/** What the dial reads. */
export interface Sources {
  kind: DialKind
  chart: ChartResult
  /** The moment: the birth's, or Transit's instant (the time bar's). */
  t: number
  cycles: Readonly<Partial<Record<Dialled, GrahaCycles>>>
  /** SU2 (Transit: the bucket's window; the birth day: the window). */
  series: TransitSeries | null
  /** Transit: the chart at the instant, once landed. */
  tchart: ChartResult | null
  /** The grahas whose SU1 cycle was refused (`DATE_OUT_OF_RANGE`; over the birth day at the window's start or end). */
  refused?: ReadonlySet<Dialled>
  /** Birth with a known time: GO4 from the birth instant, asked once SU1 refused a graha, for its sense (§9 delta 50). */
  sense?: TransitSeries | null
  /**
   * Transit at an instant whose chart the engine refuses (§9 delta 75): the sentence that states it (`beyondCharts`),
   * which every cell that reads the transit chart gives as its reason; null inside the charts' range.
   */
  beyond?: string | null
  /**
   * The series that will not land, by name (`Transit chart`, `From Sun`, a graha's `seriesName`): every request each
   * reads answered and one failed (§9 delta 83). A cell that reads one is the empty value, stating it.
   */
  failed?: ReadonlySet<string>
}

/**
 * Transit beyond the charts' range (§9 deltas 75, 81): the sentence the note under the table, the cells and the spoken
 * list state. Its bounds are the first instant the engine computes and the first after it that it does not
 * (`CHARTS_FROM`, `CHARTS_UNTIL`), each as the dial writes an instant: the date and time in the dial's zone, with the
 * seconds where the wall time has them (local mean time), then that instant's zone word, all in the display's numerals
 * (as the dial's zone caption writes its words).
 */
export function beyondCharts(zone: ZoneSpec, display: DisplaySettings, countryCode: string | null | undefined): string {
  const words = (jd: number): string => `${fmtDateTime(jd, zone, display, wallParts(jd, zone).second !== 0)} ${toNumerals(zoneWord(jd, zone, countryCode), display.format.numerals)}`
  return `Beyond the ephemeris: charts are computed from ${words(CHARTS_FROM)} until ${words(CHARTS_UNTIL)}.`
}

/** A series that will not land, stated (§9 delta 83; IK.md §13): `<series>: could not be computed`. */
export const failedText = (label: string): string => `${label}: ${FAILED_WORD}`

/**
 * The grahas as the dial draws them (§9 delta 72): a label is placed about every graha's marks, so none is drawn until
 * each dialled graha has landed or never will (`stuck`: every request it reads answered without a drawing); then every
 * landed graha at once.
 */
export function landTogether(draws: Partial<Record<Dialled, GrahaDraw>>, stuck: (p: Dialled) => boolean): Partial<Record<Dialled, GrahaDraw>> {
  return DIALLED.every((p) => draws[p] !== undefined || stuck(p)) ? draws : {}
}

/**
 * Combustion in kālāṃśa: the setting, not a graha's `measure`, which reads `longitude` where kālāṃśa fell back (a polar
 * place; IN-suryantara §9 delta 13). SU1 is asked under the setting and draws no asta arc under it.
 */
export const kalamshaOf = (chart: Pick<ChartResult, 'settings'>): boolean => chart.settings.core.combustion.measure === 'kalamsha'

/** The dialled grahas whose combustion fell back to longitude on a chart (kālāṃśa undefined at the place and instant). */
export const fellBack = (chart: Pick<ChartResult, 'dignity'>): Dialled[] => DIALLED.filter((p) => chart.dignity.combustion[p].fellBackToLongitude)

/**
 * Kālāṃśa's fallback as the dial states it (IN-suryantara §9 deltas 13, 15, 17): `fell`, the grahas that fell back on
 * the chart the dial reads; `open`, over the birth day, the grahas whose combustion record the engine lists as
 * indeterminate (`dignity.combustion.<P>`: its measure and fallback), whose `fell` is the working chart's value and not
 * a fact of the day (R-K). At a moment `open` is empty.
 */
export interface Fallback {
  fell: Dialled[]
  open: Dialled[]
}
export const fallbackOf = (kind: DialKind, chart: ChartResult): Fallback => ({
  fell: fellBack(chart),
  open: kind === 'day' ? DIALLED.filter((p) => varies(chart, `dignity.combustion.${p}`)) : [],
})

/** The engine's reason kālāṃśa is undefined (`COMBUSTION_KALAMSHA_FALLBACK`, astro-core §7.2). */
const NO_RISE = 'the graha or the Sun does not rise and set here'

/** The rule line's fallback tag under kālāṃśa (§8; its words with no brackets, §9 delta 56): at a moment `kālāṃśa fell back`, over the birth day `kālāṃśa may fall back`; null where none fell back. */
export function fallbackTag(fb: Fallback): { text: string; title: string } | null {
  if (fb.fell.length === 0) return null
  const names = fb.fell.map(seriesName).join(', ')
  if (fb.fell.some((p) => fb.open.includes(p)))
    return {
      text: 'kālāṃśa may fall back',
      title: `kālāṃśa may be undefined over the birth day where ${NO_RISE}, and the orb is then measured in longitude. At the working chart’s moment it is for ${names}. ${VARIES_TITLE}`,
    }
  return {
    text: 'kālāṃśa fell back',
    title: `kālāṃśa is undefined here for ${names} (${NO_RISE}): their combustion is measured in longitude`,
  }
}

/**
 * The legend's kālāṃśa line, its term in the label script (`L`, §9 delta 74), and the spoken one (§9 deltas 13 and 17):
 * where every graha fell back at a moment, kālāṃśa is undefined here.
 */
export function kalamshaLines(fb: Fallback, L: Letters): { key: string; spoken: string } {
  const sure = fb.fell.filter((p) => !fb.open.includes(p))
  if (sure.length === DIALLED.length) return { key: DIAL_WORDS.undefinedKey(L), spoken: DIAL_WORDS.undefinedAll }
  const some =
    fb.fell.length === 0
      ? ''
      : fb.open.length > 0
        ? `; kālāṃśa may be undefined over the birth day (at the working chart’s moment for ${fb.fell.map(seriesName).join(', ')})`
        : `; in longitude here (kālāṃśa undefined): ${fb.fell.map(seriesName).join(', ')}`
  return {
    key: DIAL_WORDS.kalamshaKey(L),
    spoken: `${DIAL_WORDS.kalamsha}${some}`,
  }
}

/**
 * The Orb cell's title: the measure in force and the orbs, one where the engine's direct and retrograde orbs are equal
 * (Candra's and Śani's always: §9 delta 37), both where they differ; over the birth day under kālāṃśa, the measure is
 * open (§9 delta 15).
 */
export function orbTitle(
  o: {
    direct: number
    retrograde: number
    measure: 'longitude' | 'kalamsha'
    fellBack: boolean
  },
  open: boolean,
): string {
  const how = open
    ? 'in kālāṃśa where it is defined, else in longitude (kālāṃśa may be undefined over the birth day)'
    : o.measure === 'kalamsha'
      ? 'in kālāṃśa'
      : o.fellBack
        ? 'in longitude (kālāṃśa is undefined here)'
        : 'in longitude'
  return o.direct === o.retrograde ? `${how}: ${o.direct}°` : `${how}: direct ${o.direct}°, retrograde ${o.retrograde}°`
}

/**
 * A time's zone in words (§9 delta 41): its short name at the instant (`IST`), as the time bar's pill names it, else its
 * offset there (`UTC+05:30`).
 */
export function zoneWord(jd: number, zone: ZoneSpec, countryCode: string | null | undefined): string {
  const abbr = zoneAbbr(jd, zone, countryCode, null)
  if (abbr) return abbr
  const w = wallParts(jd, zone)
  const ms = Math.floor(jdToMs(jd) / 1000) * 1000
  return formatOffset((Date.UTC(w.year, w.month - 1, w.day, w.hour, w.minute, w.second) - ms) / 60_000)
}

/** The zone of a surface's times (§9 delta 43): each zone word in time order, and where there are two or more, why. */
export interface ZoneWords {
  words: string[]
  title: string | null
}

/**
 * The zone over every time a surface prints (§9 delta 43): one word where one offset holds for all of them (`IST`);
 * where the offset changes (summer time begins or ends among them), each zone's word in time order, once (`CET`,
 * `CEST`), and a title naming the zone and the offsets.
 */
export function zoneOver(jds: readonly number[], zone: ZoneSpec, countryCode: string | null | undefined): ZoneWords {
  const seen: { word: string; off: number }[] = []
  for (const jd of [...jds].sort((a, b) => a - b)) {
    const off = zoneOffsetMs(zone, instantMs(jd)) / 60_000
    if (!seen.some((x) => x.off === off)) seen.push({ word: zoneWord(jd, zone, countryCode), off })
  }
  if (seen.length <= 1) return { words: seen.map((x) => x.word), title: null }
  const name = zone.kind === 'iana' ? zone.zone : zone.kind === 'clock' ? 'The birthplace clock' : zone.label
  const offs = seen.map((x) => (x.word.startsWith('UTC') ? x.word : `${x.word} ${formatOffset(x.off)}`)).join(', ')
  return {
    words: seen.map((x) => x.word),
    title: `${name}: each time is shown in the zone’s offset at that time (${offs})`,
  }
}

/**
 * The caption that states the zone of a surface's times: the dial's corner and the almanac's head (§9 deltas 41, 43).
 * An offset after an offset drops its `UTC` (`Times UTC+03:30, +04:30`), so the caption holds the dial's corner.
 */
export const timesCaption = (z: ZoneWords): string => `Times ${z.words.map((w, i) => (i > 0 && w.startsWith('UTC') && z.words[i - 1]!.startsWith('UTC') ? w.slice(3) : w)).join(', ')}`

/**
 * `SU2 series read` (§8; §9 delta 36): where the dial reads SU2 (in Transit and over the birth day), every dialled body
 * is in the reply's `elongation`, its declared error is within the kit's limit, and its samples cover the instant or the
 * birth day. A reply that has not landed holds: its grahas are pending (R-R). A failure names the graha and the reason,
 * and the card withholds the drawing (fail closed), never leaves the graha pending for good.
 */
export function checkSeries(s: Pick<Sources, 'kind' | 'chart' | 't' | 'series'>): CheckResult {
  const label = 'SU2 series read'
  if (!s.series || (s.kind !== 'transit' && s.kind !== 'day')) return pass('Series', label)
  for (const p of DIALLED) {
    const b = s.series.elongation?.find((x) => x.body === p)
    const name = seriesName(p)
    if (!b) return fail('Series', label, `${name}: the SU2 reply has no elongation samples`)
    if (!maxErrorOk(b.maxErrorDeg)) return fail('Series', label, `${name}: SU2’s declared error ${b.maxErrorDeg}° is over the limit of ${MAX_ERROR_DEG}°`)
    const el = elongPatches(s.series, p)!
    if (s.kind === 'day') {
      const w = s.chart.unknownTime!.window
      if (!dayRange(el, w.start, w.end, dayEnds(s.chart.unknownTime!.arcs, p))) return fail('Series', label, `${name}: the SU2 samples do not cover the birth day`)
      continue
    }
    const ser = angleSeries(el.patches, el.maxErrorDeg)
    if (!ser.ok || ser.series.at(s.t) === null) return fail('Series', label, `${name}: the SU2 samples do not cover the instant`)
  }
  return pass('Series', label)
}

/**
 * The C and R letters in the label script (the chart's marker letters: `C`, `R`, or `अ`, `व` under Devanagari), and the
 * legend's terms for the asta and vakra arcs in it with their `lang` (ruling C65; §9 delta 74).
 */
export interface Letters {
  C: string
  R: string
  asta: string
  vakra: string
  lang: string | null
}
export const lettersOf = (script: 'en' | 'hi'): Letters => ({
  C: markerText('combust', script) ?? 'C',
  R: markerText('retro', script) ?? 'R',
  asta: script === 'hi' ? 'अस्त' : 'asta',
  vakra: script === 'hi' ? 'वक्र' : 'vakra',
  lang: script === 'hi' ? 'sa-Deva' : null,
})
const varies = (chart: ChartResult, key: string): boolean => chart.indeterminate?.includes(key) === true

/**
 * A refused graha as drawn (§9 delta 50): its sense from SU2 (Birth's own GO4, else the series the dial reads); at a
 * moment the chart's (Transit: the transit chart's) e, C and R; over the birth day the SU2 capsule, C from
 * `dignity.combustion.<P>` and R from `unknownTime.arcs.<P>.stations`. Null until its sources land.
 */
function refusedDraw(s: Sources, p: Dialled): GrahaDraw | null {
  const ser = s.kind === 'birth' ? (s.sense ?? null) : s.series
  const sense = ser?.elongation?.find((x) => x.body === p)?.sense ?? null
  if (!sense) return null
  const at = s.kind === 'transit' ? s.tchart : s.kind === 'birth' ? s.chart : null
  if (at) return refusedAt(p, s.t, elongationOf(at, p), at.dignity.combustion[p].combust, at.bodies[p].retrograde, sense)
  if (s.kind !== 'day' || !s.series) return null
  const el = elongPatches(s.series, p)
  const w = s.chart.unknownTime!.window
  if (!el) return null
  const C: DayFlag = varies(s.chart, `dignity.combustion.${p}`) ? { kind: 'varies' } : { kind: 'all', on: s.chart.dignity.combustion[p].combust }
  const st = s.chart.unknownTime!.arcs[p].stations
  const R: DayFlag = st.length ? { kind: 'varies', at: st } : { kind: 'all', on: s.chart.bodies[p].retrograde }
  return refusedDay(p, el, sense, w.start, w.end, dayEnds(s.chart.unknownTime!.arcs, p), C, R)
}

/** Each dialled graha whose series has landed (R-R: a graha with any request outstanding is absent), or was refused. */
export function grahaDraws(s: Sources): Partial<Record<Dialled, GrahaDraw>> {
  const out: Partial<Record<Dialled, GrahaDraw>> = {}
  const kalamsha = kalamshaOf(s.chart)
  for (const p of DIALLED) {
    if (s.refused?.has(p)) {
      const d = refusedDraw(s, p)
      if (d) out[p] = d
      continue
    }
    const c = s.cycles[p]
    if (!c) continue
    if (s.kind === 'birth') {
      out[p] = grahaAt(p, c.A, s.t, elongationOf(s.chart, p), s.chart.dignity.combustion[p].combust, s.chart.bodies[p].retrograde)
      continue
    }
    if (!s.series) continue
    const el = elongPatches(s.series, p)
    if (!el) continue
    if (s.kind === 'day') {
      const w = s.chart.unknownTime!.window
      const d = grahaDay(
        p,
        c.A,
        c.B,
        el,
        w.start,
        w.end,
        dayEnds(s.chart.unknownTime!.arcs, p),
        kalamsha
          ? {
              varies: varies(s.chart, `dignity.combustion.${p}`),
              on: s.chart.dignity.combustion[p].combust,
            }
          : null,
      )
      if (d) out[p] = d
      continue
    }
    // Transit: the chart at the instant when it has landed (the engine's own e and flags), else SU2 and the cycle's arcs
    const tc = s.tchart
    if (kalamsha && !tc) continue
    let e: number
    if (tc) e = elongationOf(tc, p)
    else {
      const ser = angleSeries(el.patches, el.maxErrorDeg)
      const v = ser.ok ? ser.series.at(s.t) : null
      if (v === null) continue
      e = wrap180(v)
    }
    const combust = tc ? tc.dignity.combustion[p].combust : inArc(c.A, 'asta', s.t)
    const retro = tc ? tc.bodies[p].retrograde : inArc(c.A, 'vakra', s.t)
    out[p] = grahaAt(p, c.A, s.t, e, combust, retro)
  }
  return out
}

// ---------------------------------------------------------------------------------------------- words

/** `2°46′ east of the Sun`, `16°45′ west of the Sun`, `at the Sun`. */
export function elongWords(e: number, f: AngleFmt): string {
  if (e === 0) return 'at the Sun'
  return `${angleText(Math.abs(e), f, { unit: 'dm' })} ${e > 0 ? 'east' : 'west'} of the Sun`
}

/**
 * A day range of e in words (§9 deltas 14, 106): a path in time order, `from 105°24′ to 104°27′ east of the Sun`, `from
 * 175°50′ east to 169°51′ west of the Sun`; a span, `between 25°31′ and 25°32′ east of the Sun`.
 */
export function rangeWords(r: DayRange, f: AngleFmt): string {
  const lo = wrap180(r.lo)
  const hi = lo + (r.hi - r.lo)
  const side = (x: number): string => (wrap180(x) >= 0 ? 'east' : 'west')
  const a = (x: number): string => angleText(Math.abs(wrap180(x)), f, { unit: 'dm' })
  const one = side(lo) === side(hi) && hi - lo < 180
  if (r.run === null) {
    if (!one) return `between ${a(lo)} ${side(lo)} and ${a(hi)} ${side(hi)} of the Sun`
    const [m, n] = side(lo) === 'east' ? [lo, hi] : [hi, lo]
    return `between ${a(m)} and ${a(n)} ${side(lo)} of the Sun`
  }
  const [from, to] = r.run === 'east' ? [lo, hi] : [hi, lo]
  return one ? `from ${a(from)} to ${a(to)} ${side(lo)} of the Sun` : `from ${a(from)} ${side(from)} to ${a(to)} ${side(to)} of the Sun`
}

/** A signed e as the table writes it (`−16°45′`, `+2°46′`). */
export const signedE = (e: number, f: AngleFmt): string => angleText(e, f, { signed: true, unit: 'dm' })

/**
 * A day range of e as the table and the readout print it (§9 delta 14), each bound in [−180°, 180°): a path, the bound
 * reached at U0 then the one reached at U1 (a range across the opposition reads `+175°50′`, `−169°51′`, as `rangeWords`
 * says it); a span, low then high. The range itself is unwrapped (kit/series).
 */
export function rangeText(r: DayRange, f: AngleFmt): { kind: 'path' | 'span'; a: string; b: string } {
  const lo = signedE(wrap180(r.lo), f)
  const hi = signedE(wrap180(r.hi), f)
  if (r.run === null) return { kind: 'span', a: lo, b: hi }
  return r.run === 'east' ? { kind: 'path', a: lo, b: hi } : { kind: 'path', a: hi, b: lo }
}

/** One graha's spoken line (and its hit target's name, its dot's title, its Copy as text line). */
export function grahaSpoken(d: GrahaDraw, f: AngleFmt, time: (jd: number) => string): string {
  const name = pointEnglish(d.p)
  const where = d.at.kind === 'point' ? elongWords(d.at.e, f) : `${rangeWords(d.at.range, f)} over the birth day`
  const lane = isInner(d.p) ? laneWords(d.lanes, time) : ''
  const motion = d.R.kind === 'all' ? (d.R.on ? 'retrograde' : 'direct') : flagSpoken('retrograde', d.R, time)
  const combust = flagSpoken('combust', d.C, time)
  // over the birth day the daily motion is not stated (no day range of speedLon yet: R-U, D24)
  const perDay = d.at.kind === 'day' ? `motion / day: ${UNDETERMINED}` : ''
  return [`${name} ${where}`, lane, motion, combust, approachWords(d.approach, time), perDay, d.refused ? BEYOND : ''].filter(Boolean).join(', ')
}

/**
 * A graha's part-day words (the label's lines under an unknown time), one stretch or flag a line so the label stays
 * narrow: its lanes where they change (`far until 20:05`, `near from then`), then C and R where they change.
 */
export function partDayWords(d: GrahaDraw, time: (jd: number) => string, L: Letters): string[] {
  const lines: string[] = []
  if (isInner(d.p) && new Set(d.lanes.map((l) => l.lane)).size > 1) lines.push(...laneWords(d.lanes, time).replace(/ side/g, '').split(', '))
  for (const [letter, f] of [
    [L.C, d.C],
    [L.R, d.R],
  ] as const)
    if (f.kind === 'changes' || (f.kind === 'varies' && f.at?.length)) lines.push(flagWords(letter, f, time))
    else if (f.kind === 'varies') lines.push(`${letter}: ${UNDETERMINED}`)
  return lines
}

// ---------------------------------------------------------------------------------------------- the motion table

/** A cell's value: shown, a day range, `undetermined`, not yet landed, or none (with why). */
export type Cell<T> = { kind: 'value'; v: T; varies?: boolean } | ({ kind: 'range' } & DayRange) | { kind: 'undetermined' } | { kind: 'pending'; label: string } | { kind: 'none'; why: string }

export interface MotionRow {
  p: PlanetId
  fromSun: Cell<number>
  motion: Cell<number>
  C: Cell<DayFlag>
  R: Cell<DayFlag>
  /**
   * The orb in force and both orbs, in the graha's measure (`kalamsha`, or `longitude` also where kālāṃśa fell back);
   * `open` over the birth day where the engine lists the graha's combustion record as indeterminate (§9 delta 15).
   */
  orb: Cell<{
    orb: number
    direct: number
    retrograde: number
    measure: 'longitude' | 'kalamsha'
    fellBack: boolean
    open: boolean
  }>
  cheshta: Cell<number>
}

/**
 * A mean node's R where the display hides it (display §6.1, `markers.nodesRetro` off; §9 delta 100): the setting by its
 * Settings catalogue words, no spec id (SCOPE C46; §9 delta 104).
 */
export const NODE_R_HIDDEN = 'the mean nodes are always retrograde, so the marker is not shown (setting: Retrograde marker for the nodes)'

/**
 * Why C is open for every dialled graha over the birth day under kālāṃśa, a known limit (SCOPE C105; §9 delta 105): the
 * engine lists `dignity.combustion.<P>` as indeterminate for all six without following the flag through the day
 * (unknown-time UT-7.2). The State head's title and each open C's title carry it.
 */
export const KALAMSHA_DAY_LIMIT =
  'under kālāṃśa the engine does not follow the combustion flag through the birth day, so it is open for all six grahas, even one outside its orb all day (a known limit)'

/** The verses of the combustion distances the default orbs are (astro-core §7.2's classical basis). */
const SS_ORBS = 'Sūrya Siddhānta 9.6–9.8, 10.1'

/**
 * The rule line's source (§9 delta 104): where the orbs in force come from, in the Settings catalogue's terms. At the
 * default orbs under kālāṃśa, with no dialled graha fallen back (`fell`, the list the fallback tag reads), the Sūrya
 * Siddhānta's, whose distances are kālāṃśas; under longitude, or where a graha's orb fell back to longitude, it with
 * R. Santhanam's notes to BPHS 7.28–29, whose rule is in longitude and whose table is the same. Any orb setting off its
 * default (an edited orb, Saturn's 16°, the retrograde orbs off) names the settings: no text is credited with orbs it
 * does not give.
 */
export function ruleSource(chart: Pick<ChartResult, 'settings'>, fell: readonly Dialled[]): string {
  const c = chart.settings.core.combustion
  const d = DEFAULT_CALC_SETTINGS.core.combustion
  if (c.saturnOrb !== d.saturnOrb || c.useRetrogradeOrbs !== d.useRetrogradeOrbs || !sameValue(c.orbs, d.orbs)) return 'orbs from the settings'
  return c.measure === 'kalamsha' && fell.length === 0 ? SS_ORBS : `${SS_ORBS}; BPHS 7.28–29 (Santhanam)`
}

/** The Orb column head's title (§9 delta 104): the orbs are the settings', their defaults' sources as the catalogue gives them. */
export const ORB_HEAD = 'The combustion orb in force, from the settings. The defaults are the Sūrya Siddhānta’s (9.6–9.8, 10.1) and R. Santhanam’s notes to BPHS 7.28–29.'

/** The Ceṣṭā column head's title (§9 delta 104): the unit and strength §B4's verses. */
export const CESHTA_HEAD = 'Ceṣṭā bala, virūpas (BPHS 27.18, 21–25)'

/**
 * The State column head's title (§9 deltas 100, 104 and 105), its letters in the label script: at a moment the flags and
 * the setting a mean node's R follows; over the birth day (`day`) how a letter and a time read, in the zone's words
 * (`times`, `zoneTitle`: the table's times caption and the zone's title, in the display's numerals), and under kālāṃśa
 * the known limit.
 */
export function stateHead(L: Letters, day: { times: string; zoneTitle: string | null; kalamsha: boolean } | null): string {
  if (day === null) return `${L.C} combust · ${L.R} retrograde (the engine’s flags; a mean node’s ${L.R} only under the setting Retrograde marker for the nodes)`
  const zone = day.zoneTitle ? `. ${day.zoneTitle}` : ''
  const limit = day.kalamsha ? `. ${L.C}: ${KALAMSHA_DAY_LIMIT}` : ''
  return `${L.C} and ${L.R} through the birth day: a letter alone holds all day; with a time, from or until then (${day.times})${zone}${limit}`
}

/**
 * The State cell's title where it shows no flag (§9 delta 100): both reasons where C and R are both empty values (one
 * where they are the same), else that the flags read hold neither.
 */
export function stateNoneTitle(C: Cell<DayFlag>, R: Cell<DayFlag>): string {
  if (C.kind !== 'none' || R.kind !== 'none') return 'neither combust nor retrograde'
  return C.why === R.why ? C.why : `${C.why}; ${R.why}`
}

const WHY_SUN = 'the Sun is the dial’s reference: every graha is drawn at its elongation from it'
const WHY_NODES = 'nodes: no elongation cycle (Rāhu and Ketu are not dialled)'
const NOT_SEVEN = 'Ceṣṭā bala is defined for the seven grahas'

/**
 * Why a chart has no Ṣaḍbala (§9 delta 76): for the birth, or at Transit's instant, then the engine's cause, the words
 * after the first colon of the warning the chart carries from strength §B3.0 (`SUNRISE_POLAR`) or §B4
 * (`UNVERIFIED_RULE`).
 */
export function noShadbala(chart: Pick<ChartResult, 'warnings'>, kind: DialKind): string {
  const head = `Ṣaḍbala is not defined ${kind === 'transit' ? 'at this instant' : 'for this birth'}`
  const w = chart.warnings.find((x) => (x.code === 'SUNRISE_POLAR' && x.source === 'strength §B3.0') || (x.code === 'UNVERIFIED_RULE' && x.source.startsWith('strength §B4')))
  if (!w) return head
  const at = w.message.indexOf(': ')
  return `${head}: ${at < 0 ? w.message : w.message.slice(at + 2)}`
}

/**
 * The Sun's and the Moon's Ceṣṭā cell's title (§9 delta 96): the bookkeeping in force (strength §B3.2), since neither
 * cell holds a motional strength, named by the setting's catalogue words (no spec id, §9 delta 104); none for another
 * graha (the column head covers it).
 */
export function cheshtaTitle(p: PlanetId, chart: Pick<ChartResult, 'settings'>): string | undefined {
  if (p !== 'Su' && p !== 'Mo') return undefined
  const [who, his, part] = p === 'Su' ? ['Sun', 'his', 'Ayana'] : ['Moon', 'her', 'Pakṣa']
  return chart.settings.strength.shadbala.sunMoonCheshta === 'raman'
    ? `Ceṣṭā bala 0: the ${who}’s ${part} bala counts twice in Kāla bala instead (Sun/Moon ceṣṭā: Raman)`
    : `The ${who}’s Ceṣṭā bala is ${his} ${part} bala (BPHS 27.18; Sun/Moon ceṣṭā: BPHS)`
}

/**
 * The motion table's rows (INSTRUMENTS T1-10 Placement): the planet table's columns, the same values as the dial; the
 * nodes' R by the planet table's rule under the display's markers (`d`; §9 delta 99).
 */
export function motionRows(s: Sources, draws: Partial<Record<Dialled, GrahaDraw>>, d: Pick<DisplaySettings, 'markers'>): MotionRow[] {
  const day = s.kind === 'day'
  const src: ChartResult | null = s.kind === 'transit' ? s.tchart : s.chart
  const none = (why: string): Cell<never> => ({ kind: 'none', why })
  // a series not yet landed, or one that will not land, stated (§9 delta 83)
  const pend = (label: string): Cell<never> => (s.failed?.has(label) ? none(failedText(label)) : { kind: 'pending', label })
  const pendingChart = pend(TRANSIT_CHART)
  // Transit beyond the charts' range: every cell that reads the transit chart is the empty value, stated (§9 delta 75)
  const beyond = s.kind === 'transit' && s.beyond ? s.beyond : null
  return TABLE_ORDER.map((p): MotionRow => {
    const dialled = isDialled(p)
    if (beyond)
      return {
        p,
        fromSun: dialled ? none(beyond) : none(p === 'Su' ? WHY_SUN : WHY_NODES),
        motion: none(beyond),
        C: p === 'Su' ? none('the Sun is never combust') : dialled ? none(beyond) : none('the nodes are never combust'),
        R: p === 'Su' ? none('the Sun is never retrograde') : none(beyond),
        orb: dialled ? none(beyond) : none(p === 'Su' ? 'the Sun has no combustion orb' : 'the nodes have no combustion orb'),
        cheshta: p === 'Ra' || p === 'Ke' ? none(NOT_SEVEN) : none(beyond),
      }
    // From Sun
    let fromSun: Cell<number>
    if (!dialled) fromSun = none(p === 'Su' ? WHY_SUN : WHY_NODES)
    else if (day) {
      const el = s.series ? elongPatches(s.series, p) : null
      const w = s.chart.unknownTime!.window
      const r = el ? dayRange(el, w.start, w.end, dayEnds(s.chart.unknownTime!.arcs, p)) : null
      fromSun = r ? { kind: 'range', ...r } : pend(DAY_SERIES)
    } else {
      // Transit before its chart lands: the e the dial draws (SU2 at the instant; §9 delta 47)
      const d = draws[p]
      fromSun = src ? { kind: 'value', v: elongationOf(src, p) } : d?.at.kind === 'point' ? { kind: 'value', v: d.at.e } : pendingChart
    }
    // Motion / day: undetermined under an unknown time (no speed day range ships, D24), but where it holds all day (the
    // mean nodes: ruling C15's one rule, planetFacts.cellVaries; §9 delta 42)
    const motion: Cell<number> = day && cellVaries(s.chart, p, 'mot') ? { kind: 'undetermined' } : src ? { kind: 'value', v: src.bodies[p].speedLon } : pendingChart
    // C and R: the dial's facts (the chart's flags at a moment; over the day, the SU1 events)
    let C: Cell<DayFlag>
    let R: Cell<DayFlag>
    if (p === 'Su') {
      C = none('the Sun is never combust')
      R = none('the Sun is never retrograde')
    } else if (!dialled) {
      C = none('the nodes are never combust')
      // over the birth day the true node can turn direct within it: the engine lists its motion as indeterminate (R-K, W8);
      // a mean node's R only under the display's marker, as the planet table marks it (display §6.1; §9 delta 99), and
      // where the marker hides the engine's flag the cell says so, never that the node is not retrograde (§9 delta 100)
      const nodeR = (c: ChartResult): Cell<DayFlag> =>
        c.bodies[p].retrograde && !showsRetro(c, p, d) ? none(NODE_R_HIDDEN) : { kind: 'value', v: { kind: 'all', on: showsRetro(c, p, d) } }
      R = day ? (varies(s.chart, `bodies.${p}.motion`) ? { kind: 'value', v: { kind: 'varies' } } : nodeR(s.chart)) : src ? nodeR(src) : pendingChart
    } else if (day) {
      const d = draws[p]
      C = d ? { kind: 'value', v: d.C } : pend(seriesName(p))
      R = d ? { kind: 'value', v: d.R } : pend(seriesName(p))
    } else {
      C = src
        ? {
            kind: 'value',
            v: { kind: 'all', on: src.dignity.combustion[p].combust },
          }
        : pendingChart
      R = src ? { kind: 'value', v: { kind: 'all', on: src.bodies[p].retrograde } } : pendingChart
    }
    // Orb (SU3): the orb in force, both in the title
    const cb = (src ?? s.chart).dignity.combustion[p]
    const orb: MotionRow['orb'] =
      cb.orbDeg === null || cb.orbs === null
        ? none(p === 'Su' ? 'the Sun has no combustion orb' : 'the nodes have no combustion orb')
        : !src && s.kind === 'transit'
          ? pendingChart
          : {
              kind: 'value',
              v: {
                orb: cb.orbDeg,
                ...cb.orbs,
                measure: cb.measure,
                fellBack: cb.fellBackToLongitude,
                open: day && kalamshaOf(s.chart) && varies(s.chart, `dignity.combustion.${p}`),
              },
              varies: day && varies(s.chart, `dignity.combustion.${p}.orb`),
            }
    // Ceṣṭā bala (virūpas)
    const sb = (src ?? s.chart).strength.shadbala
    const cheshta: Cell<number> =
      p === 'Ra' || p === 'Ke'
        ? none(NOT_SEVEN)
        : !src && s.kind === 'transit'
          ? pendingChart
          : sb
            ? {
                kind: 'value',
                v: sb[p].cheshta,
                varies: day && varies(s.chart, `strength.shadbala.cheshta.${p}`),
              }
            : none(noShadbala(src ?? s.chart, s.kind))
    return { p, fromSun, motion, C, R, orb, cheshta }
  })
}

/**
 * A State cell's part: its flag, the letter in the label script, the words after it (`until 18:24`, `undetermined`,
 * `changes at 14:52`; none for a flag that holds the moment or the day), the whole in words (`C until 18:24`, `R:
 * undetermined`), and whether the unknown birth time leaves it open (its own Varies mark, §9 deltas 22, 49).
 */
export interface StatePart {
  flag: 'C' | 'R'
  letter: string
  words: string
  text: string
  varies: boolean
}

/** A State cell's parts: C then R, none for a flag that holds neither. */
export function stateParts(C: Cell<DayFlag>, R: Cell<DayFlag>, time: (jd: number) => string, L: Letters): StatePart[] {
  const one = (flag: 'C' | 'R', c: Cell<DayFlag>): StatePart | null => {
    if (c.kind !== 'value') return null
    const letter = L[flag]
    const f = c.v
    if (f.kind === 'all') return f.on ? { flag, letter, words: '', text: letter, varies: false } : null
    if (f.kind === 'varies' && !f.at?.length)
      return {
        flag,
        letter,
        words: UNDETERMINED,
        text: `${letter}: ${UNDETERMINED}`,
        varies: true,
      }
    const text = flagWords(letter, f, time)
    return text
      ? {
          flag,
          letter,
          words: text.slice(letter.length + 1),
          text,
          varies: f.kind === 'varies',
        }
      : null
  }
  return [one('C', C), one('R', R)].filter((x): x is StatePart => x !== null)
}

/**
 * A flag's name in a State tag's title over the birth day, as the planet table's tags name it (§9 delta 49), its term
 * in the label script (C65; §9 delta 87).
 */
export function flagName(flag: 'C' | 'R', script: 'en' | 'hi'): string {
  const kind = flag === 'C' ? 'asta' : 'stationRetro'
  return `${flag === 'C' ? 'Combust' : 'Retrograde'} (${script === 'hi' ? EVENT_DEVANAGARI[kind]! : EVENT_WORDS[kind][0]!})`
}

/** A State cell's words: `C`, `R`, `C · R`, `C until 18:24`, `R: undetermined` ('' for neither). */
export const stateWords = (C: Cell<DayFlag>, R: Cell<DayFlag>, time: (jd: number) => string, L: Letters): string =>
  stateParts(C, R, time, L)
    .map((x) => x.text)
    .join(' · ')

// ---------------------------------------------------------------------------------------------- the spoken list

/**
 * The dial's spoken list (Copy as text): the frame, each dialled graha (or its pending series, or `could not be
 * computed` where it will not land: `failed`, §9 delta 83), the nodes, the legend (`kalamsha`: the kālāṃśa line,
 * `kalamshaLines`, or null under longitude); in Transit beyond the charts' range each graha `beyond ephemeris` and the
 * sentence that states it last (`beyond`, §9 delta 75).
 */
export function spokenLines(o: {
  draws: Partial<Record<Dialled, GrahaDraw>>
  kind: DialKind
  f: AngleFmt
  time: (jd: number) => string
  kalamsha: string | null
  mode: string
  direction: string
  beyond: string | null
  failed: ReadonlySet<Dialled>
}): string[] {
  const out = [`Sun at top; ${o.direction}`, o.mode]
  for (const p of DIALLED) {
    const d = o.draws[p]
    // the landed line's name (pointEnglish), so a screen reader hears one name for the graha (§9 delta 29)
    out.push(d ? grahaSpoken(d, o.f, o.time) : `${pointEnglish(p)}: ${o.beyond ? BEYOND : o.failed.has(p) ? FAILED_WORD : PENDING_WORD}`)
  }
  out.push('Rāhu and Ketu: no elongation cycle (not dialled)')
  if (o.kalamsha) out.push(o.kalamsha)
  if (o.beyond) out.push(o.beyond)
  return out
}

/**
 * The host's name (§5; §9 deltas 79, 93): the mode line where a graha is drawn; else the mode line and the state,
 * `beyond ephemeris` beyond the charts' range, `computing` while a graha is pending, `could not be computed` where none
 * is pending.
 */
export function hostLabel(modeLine: string, o: { drawn: number; beyond: boolean; pending: number }): string {
  if (o.drawn > 0) return modeLine
  return `${modeLine}: ${o.beyond ? BEYOND : o.pending > 0 ? PENDING_WORD : FAILED_WORD}`
}

// ---------------------------------------------------------------------------------------------- the almanac

/**
 * An SU1 event in words (IN-suryantara §9 delta 12): [the IAST term or null, the English name or gloss]. English names
 * the conjunctions, the opposition and the greatest elongations; the tradition's terms stand for asta, udaya and the
 * stations (vakrī, mārgī), each with its gloss.
 */
export const EVENT_WORDS: Readonly<Record<SynodicEvent['kind'], readonly [string | null, string]>> = {
  conjSup: [null, 'superior conjunction'],
  conjInf: [null, 'inferior conjunction'],
  conj: [null, 'conjunction'],
  opposition: [null, 'opposition'],
  stationRetro: ['vakrī', 'station, retrograde from here'],
  stationDirect: ['mārgī', 'station, direct from here'],
  asta: ['asta', 'enters the orb'],
  udaya: ['udaya', 'leaves the orb'],
  maxElongEast: [null, 'greatest elongation east'],
  maxElongWest: [null, 'greatest elongation west'],
}

/** Candra's conjunction and opposition by the tithis they are (§9 deltas 46, 60): Amāvāsyā and Pūrṇimā, glossed. */
const MOON_NAMES: Partial<Record<SynodicEvent['kind'], DualName>> = {
  conj: AMAVASYA_NAME,
  opposition: PURNIMA_NAME,
}

/** The tradition's terms of `EVENT_WORDS` in Devanagari (ruling C65; §9 delta 70). */
const EVENT_DEVANAGARI: Partial<Record<SynodicEvent['kind'], string>> = {
  stationRetro: 'वक्री',
  stationDirect: 'मार्गी',
  asta: 'अस्त',
  udaya: 'उदय',
}

/**
 * An event's words for a graha under a label mode (`EVENT_WORDS`): [the term or null, its gloss, the term's script].
 * Candra's conjunction and opposition (§9 delta 60) and the terms asta, udaya, vakrī and mārgī (delta 70) are named in
 * the label mode's script (`sanskritMode`: IAST under English and IAST labels).
 */
export function eventWords(p: Dialled, kind: SynodicEvent['kind'], mode: LabelMode): readonly [string | null, string, 'iast' | 'hi'] {
  const [word, gloss] = EVENT_WORDS[kind]
  const script = sanskritMode(mode)
  const n = p === 'Mo' ? MOON_NAMES[kind] : undefined
  if (n) return [script === 'hi' ? n.devanagari : n.iast, gloss, script]
  if (word === null) return [null, gloss, 'iast']
  return [script === 'hi' ? EVENT_DEVANAGARI[kind]! : word, gloss, script]
}

/** An e the engine solved exactly (an orb crossing, a conjunction, an opposition) within this of its value. */
const SOLVED = 1e-6

/**
 * An event's e as the almanac prints it (§9 delta 12): an asta or udaya at |e| = one of the graha's orbs prints that
 * orb, signed (truncation would print `+11°59′` beside a 12° orb); a conjunction `0°00′` and an opposition `180°00′`,
 * unsigned; any other e signed and truncated.
 */
export function eventE(ev: Pick<SynodicEvent, 'kind' | 'e'>, orbs: { direct: number; retrograde: number } | null, f: AngleFmt): string {
  const a = Math.abs(wrap180(ev.e))
  if ((ev.kind === 'conj' || ev.kind === 'conjSup' || ev.kind === 'conjInf') && a <= SOLVED) return angleText(0, f, { unit: 'dm' })
  if (ev.kind === 'opposition' && 180 - a <= SOLVED) return angleText(180, f, { unit: 'dm' })
  if ((ev.kind === 'asta' || ev.kind === 'udaya') && orbs) {
    const orb = [orbs.direct, orbs.retrograde].find((o) => Math.abs(a - o) <= SOLVED)
    if (orb !== undefined) return signedE(Math.sign(ev.e) * orb, f)
  }
  return signedE(ev.e, f)
}

export interface AlmanacRow {
  ev: SynodicEvent
  /** The first event after the moment, or under an unknown time after the birth day (the rule before it). */
  next: boolean
  /** The event lies inside the birth day: whether before or after the birth is unknown (R-K). */
  inDay: boolean
}

/** An in-day row's title (R-K; IN-suryantara §9 delta 23). */
export const IN_DAY_TITLE = 'within the birth day: whether before or after the birth is unknown'

/** Two SU1 instants within a second are one event. */
const SAME_EVENT = 1 / 86400

/**
 * The focus graha's cycle(s) as an almanac: every event in time order, closed by `closing` (the cycle after the last
 * drawn: its first event is the conjunction that ends the last drawn cycle; IN-suryantara §9 delta 23). The next event
 * after the moment is marked; under an unknown time (`day`) the moment is unknown, so `next` is the first event after
 * the window's end and an event inside the window is only `inDay` (R-K).
 */
export function almanac(d: GrahaDraw, t: number, day: { start: number; end: number } | null, closing: SynodicCycle | null): AlmanacRow[] {
  const seen: SynodicEvent[] = []
  const last = d.cycles[d.cycles.length - 1]!
  const close = closing && Math.abs(closing.start - last.end) < SAME_EVENT ? closing.events.filter((ev) => Math.abs(ev.jdUt - last.end) < SAME_EVENT) : []
  for (const ev of [...d.cycles.flatMap((c) => c.events), ...close]) if (!seen.some((x) => x.kind === ev.kind && Math.abs(x.jdUt - ev.jdUt) < SAME_EVENT)) seen.push(ev)
  seen.sort((a, b) => a.jdUt - b.jdUt)
  const after = day ? day.end : t
  const nextAt = seen.find((e) => e.jdUt > after)?.jdUt
  return seen.map((ev) => ({
    ev,
    next: ev.jdUt === nextAt,
    inDay: !!day && ev.jdUt > day.start && ev.jdUt < day.end,
  }))
}

// ---------------------------------------------------------------------------------------------- the dial's input

/**
 * The hub's readout of the focus graha (`Readout`): its name, its value on one line and on two, and its lane and
 * whole-day flags. A day range is a path joined by `to` or a span by the en dash (§9 delta 14); on two lines the joiner
 * ends the first.
 */
export function readoutOf(d: GrahaDraw | undefined, name: string, f: AngleFmt, figs: (s: string) => string, L: Letters): Readout | null {
  if (!d) return null
  // the value's two parts and what joins them on one line (a span's en dash ends its first part)
  let split: [string, string]
  let join = ' '
  if (d.at.kind === 'point') split = [angleText(Math.abs(d.at.e), f, { unit: 'dm' }), d.at.e >= 0 ? 'east' : 'west']
  else {
    const t = rangeText(d.at.range, f)
    split = t.kind === 'path' ? [`${t.a} to`, t.b] : [`${t.a}–`, t.b]
    if (t.kind === 'span') join = ''
  }
  const value = `${split[0]}${join}${split[1]}`
  const flags = [d.C.kind === 'all' && d.C.on ? L.C : '', d.R.kind === 'all' && d.R.on ? L.R : ''].filter(Boolean).join(' ')
  const lane = isInner(d.p) && d.lanes.length === 1 && d.lanes[0]!.lane ? `${d.lanes[0]!.lane} side` : ''
  const state = [lane, flags].filter(Boolean).join(' · ')
  return {
    name,
    value: figs(value),
    split: [figs(split[0]), figs(split[1])],
    state: state || null,
    note: d.refused ? BEYOND : null,
  }
}

/**
 * The hub readout of a focused graha with no drawing: its name, then `computing` (pending, §9 delta 35), `beyond
 * ephemeris` (delta 75) or `could not be computed` (delta 83), the last on two lines where one does not fit the keep-out.
 */
function unlanded(name: string, why: 'pending' | 'beyond' | 'failed'): Readout {
  const value = why === 'beyond' ? BEYOND : why === 'failed' ? FAILED_WORD : PENDING_WORD
  const cut = value.lastIndexOf(' ')
  return { name, value, split: why === 'failed' ? [value.slice(0, cut), value.slice(cut + 1)] : [value], state: null, note: null }
}

/** The words every dial draws (captions, legend; the legend's asta and vakra keys name the letters in force). */
export const DIAL_WORDS = {
  east: '+ east of the Sun (evening)',
  west: '− west (morning)',
  asta: (L: Letters): string => `${L.asta} (${L.C})`,
  vakra: (L: Letters): string => `${L.vakra} (${L.R})`,
  lanes: 'lanes: outer far, inner near',
  nodes: 'nodes: no elongation cycle',
  kalamsha: 'orb measured in kālāṃśa, not drawn in longitude',
  /** The legend's short form of `kalamsha` in place of the asta key (the corner has room for one short line). */
  kalamshaKey: (L: Letters): string => `orb in kālāṃśa: no ${L.asta} arc`,
  /** Where every dialled graha fell back at the moment (§9 delta 17): the legend's line, and the spoken one. */
  undefinedKey: (L: Letters): string => `kālāṃśa undefined: no ${L.asta} arc`,
  undefinedAll: 'kālāṃśa undefined here for every graha: each orb measured in longitude, no asta arc drawn',
  /** The capsule's key over the birth day (§9 delta 27). */
  range: 'day’s range',
  /** The stubs' key, where one is drawn, and its title (§9 delta 62). */
  stub: 'end varies',
  stubTitle: 'The birth day’s two cycles differ here: the arc’s end moves over the day',
} as const

/** The layout's input from the landed grahas and the display (the component and the tests build it alike). */
export function dialInput(o: {
  kind: DialKind
  chart: ChartResult
  draws: Partial<Record<Dialled, GrahaDraw>>
  direction: WheelDirection
  abbr: (p: Dialled) => string
  lang: string | null
  /** The C and R letters in the label script. */
  letters: Letters
  focus: Dialled | null
  focusName: string
  f: AngleFmt
  time: (jd: number) => string
  figs: (s: string) => string
  modeLine: string
  /** The zone over the dial's times (`zoneOver`), drawn in its own caption (§9 deltas 41, 43). */
  zone: ZoneWords
  frame: string
  /** A graha's name in the label mode, for the hub's pending list (§9 delta 44). */
  names: (p: Dialled) => string
  /** The legend's kālāṃśa line (`kalamshaLines`), read under kālāṃśa. */
  kalamshaKey: string
  /** Transit beyond the charts' range (§9 delta 75): no graha is pending, and the hub lists them `beyond ephemeris`. */
  beyond: boolean
  /** The grahas whose series will not land (§9 delta 83): not pending; the hub lists them `could not be computed`. */
  failed: ReadonlySet<Dialled>
}): DialInput {
  const kalamsha = kalamshaOf(o.chart)
  const orbs: Partial<Record<Dialled, { direct: number; retrograde: number }>> = {}
  // an orb mark marks a drawn track (§9 delta 82): none beyond the charts' range; Śani's, Guru's, Maṅgala's and
  // Candra's with the chart, pending or refused (delta 90); Budha's and Śukra's with their lanes, which come with SU1,
  // and none on a refused one's lanes, drawn over its greatest reach (deltas 50, 58)
  if (!kalamsha && !o.beyond)
    for (const p of DIALLED) {
      const x = o.chart.dignity.combustion[p].orbs
      const d = o.draws[p]
      if (x && (!isInner(p) || (d && !d.refused))) orbs[p] = x
    }
  const words: Partial<Record<Dialled, string[]>> = {}
  const spoken: Partial<Record<Dialled, string>> = {}
  for (const p of DIALLED) {
    const d = o.draws[p]
    if (!d) continue
    spoken[p] = o.figs(grahaSpoken(d, o.f, o.time))
    const w = o.kind === 'day' ? partDayWords(d, o.time, o.letters) : []
    if (w.length) words[p] = w.map(o.figs)
  }
  return {
    kind: o.kind,
    direction: o.direction,
    kalamsha,
    abbr: Object.fromEntries(DIALLED.map((p) => [p, o.abbr(p)])) as Record<Dialled, string>,
    lang: o.lang,
    letters: o.letters,
    focus: o.focus,
    grahas: o.draws,
    orbs,
    words,
    spoken,
    captions: {
      east: DIAL_WORDS.east,
      west: DIAL_WORDS.west,
      mode: o.figs(o.modeLine),
      zone: o.figs(timesCaption(o.zone)),
      zoneTitle: o.zone.title ? o.figs(o.zone.title) : null,
      frame: o.frame,
      asta: DIAL_WORDS.asta(o.letters),
      vakra: DIAL_WORDS.vakra(o.letters),
      termLang: o.letters.lang,
      // in every state, so its row never lifts the rows above it as Budha or Śukra lands (§9 delta 68)
      lanes: DIAL_WORDS.lanes,
      kalamsha: o.kalamshaKey,
      range: o.kind === 'day' ? DIAL_WORDS.range : null,
      // no row beyond the charts' range, where no arc, lane or capsule is drawn to key (§9 delta 95)
      legend: !o.beyond,
      // a stub is drawn where an arc is one (no asta arc under kālāṃśa)
      stub: Object.values(o.draws).some((d) => d.arcs.some((a) => a.stub && !(kalamsha && a.kind === 'asta'))) ? { text: DIAL_WORDS.stub, title: DIAL_WORDS.stubTitle } : null,
    },
    // a focused graha still pending says so in the hub (R-R; §9 delta 35), one beyond the charts' range (delta 75), and one
    // whose series will not land (delta 83)
    readout: o.focus ? (readoutOf(o.draws[o.focus], o.focusName, o.f, o.figs, o.letters) ?? unlanded(o.focusName, o.beyond ? 'beyond' : o.failed.has(o.focus) ? 'failed' : 'pending')) : null,
    // with no graha focused, the grahas still pending are named in the hub (R-R; §9 delta 44)
    pending: o.focus || o.beyond ? null : DIALLED.filter((p) => !o.draws[p] && !o.failed.has(p)).map((p) => ({ name: o.names(p), series: seriesName(p) })),
    // those whose series will not land (§9 delta 83)
    failed: o.focus || o.beyond ? null : DIALLED.filter((p) => !o.draws[p] && o.failed.has(p)).map(o.names),
    // and those refused (§9 delta 63), every graha beyond the charts' range (delta 75)
    refused: o.focus ? null : DIALLED.filter((p) => o.beyond || o.draws[p]?.refused).map(o.names),
    eWords: (e) => o.figs(elongWords(wrap180(e), o.f)),
    figs: o.figs,
  }
}
