/**
 * A chart's identity facts as the shell's summary lines state them: the chart header's sub and Born lines, a chart
 * tab's lagna · Moon meta and porthole, Home's Lagna · Moon cell and porthole, the palette's chart preview. Each is an
 * engine field, formatted or looked up (D24). On an unknown birth time (`input.timeKnown === false`: the engine
 * computes the chart at a working moment and lists in `chart.indeterminate` every fact the birth time decides,
 * unknown-time UT-4, UT-7) no line states such a fact as the native's, and every line says so in the same words
 * (`LAGNA_VARIES_TITLE` and its kin below: Home's row wrote `Lagna unknown` and `Puṣya/Āśleṣā` where the header wrote
 * `Lagna varies` and `Puṣya or Āśleṣā`), as the Overview does (cohesion review: the header read
 * `Lagna Scorpio 2°44′ · Moon Āśleṣā 2`, `12:00:00 IST` and the vāra as facts beside an inspector that said the vāra
 * and the nakṣatra depend on the birth time):
 * - the lagna's sign varies (`lagna`) and is not written; its degree, a working-moment value, never is (the palette's
 *   positions write `As varies`); a graha's position in the palette is the working moment's, its sign marked by its own
 *   key (`signVaries`) and its degrees where their text can change (`positionVaries`), its key never;
 * - the Moon's nakṣatra is the day's list when it changes (`bodies.Mo.nakshatra`: the engine's `moonNakshatras`, in
 *   time order; a stated day-range, written plain and titled, below), its pāda is `pāda varies` when it changes
 *   (`bodies.Mo.pada`), its sign is the day's list (`bodies.Mo.sign`,
 *   `moonSigns`) and its phase is unknown when the Moon passes full or new over the day (`bodies.Mo.phase`): Home's
 *   `moonFacts` and `moonPhaseOf`, one rule for both;
 * - the vāra is not written when it changes over the day (`panchanga.vara`);
 * - the clock is the working moment, said as such (`time unknown · working 12:00 IST`, its title in the TIME_UNKNOWN
 *   banner's words), never a birth time.
 */
import type { ChartResult, DisplaySettings, MoonPhase, PlanetId, SignIndex, TimeResolution, UnknownTimeAnchor, UnknownTimeResult } from '@shared/types'
import type { WallParts } from '@shared/format'
import { degMin } from '../model/format'
import { isIndeterminate, moonFacts, moonPhaseOf } from '../model/library'
import { pointAbbr, pointName, signAbbr, signName, type LabelMode } from '../model/names'
import { birthUtcMs, msToJd, wallParts, type ZoneSpec } from '../model/time'

/** Whether the chart's birth time is unknown (the engine then gives `unknownTime` and `indeterminate`, UT-11). */
export function timeUnknown(chart: Pick<ChartResult, 'unknownTime' | 'indeterminate'>): boolean {
  return chart.unknownTime !== undefined || chart.indeterminate !== undefined
}

/**
 * The lagna as a summary line states it: its sign and degree (a known birth time); on an unknown birth time its sign
 * alone where the engine finds it the same all day (no degree: that is the working moment's), else `varies`.
 */
export type LagnaFact = { kind: 'known'; sign: SignIndex; degInSign: number } | { kind: 'sign'; sign: SignIndex } | { kind: 'varies' }

export function lagnaFact(chart: Pick<ChartResult, 'lagna' | 'unknownTime' | 'indeterminate'>): LagnaFact {
  if (!timeUnknown(chart)) return { kind: 'known', sign: chart.lagna.sign, degInSign: chart.lagna.degInSign }
  return isIndeterminate(chart, 'lagna') ? { kind: 'varies' } : { kind: 'sign', sign: chart.lagna.sign }
}

/**
 * The Moon as a summary line states it (Home's `moonFacts`): its nakṣatras (one, or the birth date's in time order),
 * its pāda (null when the birth time decides it) and its signs (one, or the birth date's).
 */
export interface MoonFact {
  nakshatras: number[]
  pada: number | null
  signs: SignIndex[]
}

export function moonFact(chart: Pick<ChartResult, 'bodies' | 'indeterminate' | 'unknownTime'>): MoonFact {
  return moonFacts(chart)
}

/** The Moon's phase at birth for a porthole; null when the birth time decides it (Home's `moonPhaseOf`). */
export function portholePhase(chart: Pick<ChartResult, 'bodies' | 'indeterminate'>): MoonPhase | null {
  return moonPhaseOf(chart)
}

/**
 * The words of what an unknown birth time decides, one vocabulary for every summary line (the chart header's sub line,
 * Home's Lagna · Moon cell, the palette's preview): the line writes `Lagna varies` and `pāda varies`, the word `varies`
 * greyed, dotted and titled (`.vy`, the shared varies mark, W16) with these titles; a value the line states at the
 * working moment (a palette position's sign or degrees) carries the same mark where its text can change over the birth
 * date (W14).
 *
 * A stated day-range is different: the birth date's nakṣatras joined by ` or ` (`Moon Dhaniṣṭhā or Śatabhiṣaj`), or its
 * signs joined by `/` (the chart tab's `Mo Ge/Cn`), say in their own words every value the birth time can give, so the
 * statement is true at every birth time on the date and is written plain, its title saying `over the birth date`
 * (`moonOverDayTitle`). One rule on every surface (W8: never mark what cannot vary): the inspector's Birth block
 * (`Dhaniṣṭhā until 07:04 · Śatabhiṣaj from 07:04`) and the Compare Kuja table (`11th or 12th`, S3.md: "the words
 * state the day's houses … never marked") wrote such a range plain while the header, Home's row, the palette and the
 * prep brief dotted it (residue QA, 752 / 1051 / 1151).
 */
export const LAGNA_VARIES_TITLE = 'The birth time is unknown: the Lagna changes with the birth time.'
export const PADA_VARIES_TITLE = 'The birth time is unknown: the Moon’s pāda changes over the birth date.'
export const POSITION_VARIES_TITLE = 'The birth time is unknown: this is the working moment’s position, and it changes over the birth date.'
export const SIGN_VARIES_TITLE = 'The birth time is unknown: this is the working moment’s sign, and it changes over the birth date.'

/**
 * Whether a graha's sign, as a summary states it at the working moment, can be another sign at another birth time on
 * the date: the engine's key for it (`bodies.<P>.sign`, unknown-time UT-7), as the Overview's Rāśi cell and the
 * inspector's position read it (planetFacts `cellVaryKeys`). False on a known birth time. Saturn at 29°58′ Leo
 * retrograde on 15 Mar 1980 (in Virgo before dawn) is listed; Jupiter, the Sun, Mars and Rāhu, in one sign all day,
 * are not.
 */
export function signVaries(chart: Pick<ChartResult, 'unknownTime' | 'indeterminate'>, p: PlanetId): boolean {
  return timeUnknown(chart) && isIndeterminate(chart, `bodies.${p}.sign`)
}

/**
 * A longitude as a summary's position writes it, `<sign> <deg>°<min>′` (`Ar 6°01′`: the sign and the truncated degree
 * and minute in it), keyed by the sign's index (`0 6°01′`), so the key is the same in every script and numeral system.
 */
function positionKey(lon: number): string {
  const x = ((lon % 360) + 360) % 360
  const sign = Math.floor(x / 30)
  return `${sign} ${degMin(x - sign * 30)}`
}

/**
 * Whether a graha's position as the palette's preview writes it (`Ju Ar 6°01′`: its sign and its truncated degree and
 * minute in the sign) can read otherwise at another birth time on the date (W14: a fact is marked only where its shown
 * text can change over the birth day). The engine gives the range of the longitude over the day (`unknownTime.arcs`,
 * UT-8: `lo` ≤ λ ≤ `hi`, `hi` past 360 where the range crosses 0° Aries); the two ends are written at the shown precision
 * and compared (presentation only, D24). Truncation keeps the order, so two ends that read alike hold every longitude
 * between them, the working moment's included, to the same text: Jupiter at 6°01′ and Saturn at 20°51′ all day on
 * 23 Aug 1987 are not marked, the Moon (16°28′ to 28°23′) and the nodes (10°25′ to 10°22′) are. False on a known birth
 * time; true where the engine gives no range (nothing then says the text holds). The palette marks the degrees by it;
 * the sign beside them by its own key (`signVaries`), so a sign held all day keeps its ink beside degrees that move.
 */
export function positionVaries(chart: Pick<ChartResult, 'unknownTime' | 'indeterminate'>, p: PlanetId): boolean {
  if (!timeUnknown(chart)) return false
  const arc = chart.unknownTime?.arcs[p]
  return arc === undefined || positionKey(arc.lo) !== positionKey(arc.hi)
}

/**
 * The title of the birth date's nakṣatras, in time order: `Moon in Puṣya or Āśleṣā over the birth date (birth time
 * unknown)`. The statement it titles is plain (a stated day-range, above).
 */
export function moonOverDayTitle(names: readonly string[]): string {
  return `Moon in ${names.join(' or ')} over the birth date (birth time unknown)`
}

/**
 * What a porthole says on an unknown birth time whose phase the engine finds determinate (the Moon passes neither full
 * nor new over the birth date): the direction over the date, never the lit fraction, which is the working moment's
 * (it changes by up to about 13 points over the day). The chart tab and Home's row say it alike.
 */
export function phaseOverDayText(phase: Pick<MoonPhase, 'waxing'>): string {
  return `Moon ${phase.waxing ? 'waxing' : 'waning'} over the birth date`
}

/** Whether a summary line may state the vāra: not when the unknown birth time decides it (`panchanga.vara`). */
export function varaStated(chart: Pick<ChartResult, 'indeterminate'>): boolean {
  return !isIndeterminate(chart, 'panchanga.vara')
}

/**
 * An unknown birth time's working moment (unknown-time UT-4): its anchor, whether local noon was skipped by a jump of
 * the clock (UT-2 `afterGap`: the moment is then the first reading of the date after the jump), and its wall time on
 * the chart's clock (on the birth date: the window holds the instants at which the clock read it, UT-3).
 */
export interface WorkingMoment {
  anchor: UnknownTimeAnchor
  afterGap: boolean
  wall: WallParts
}

/**
 * The working moment of an unknown birth time on `zone` (the chart's clock), read from the engine's UTC echo of the
 * chart's time record, which UT-4.2 makes the working moment's (`time.utcIso`), never from `workingJdUt`: that is UT1
 * (astro-core §4.1, `utcToJd`), up to about 0.9 s off the UTC instant, so local noon on a day UT1 ran behind UTC read
 * as 11:59:59.544 and truncated to `11:59` (Chennai 1987-08-23, UT1 − UTC = −0.456 s). The reading is the inspector's
 * (`msToJd` of that UTC, `wallParts`), so the header and the inspector write one clock. `workingJdUt` only where the
 * record carries no UTC echo or is not the working moment's. Null for a known birth time.
 */
export function workingMoment(
  chart: { time: Pick<TimeResolution, 'jdUt' | 'utcIso'>; unknownTime?: Pick<UnknownTimeResult, 'anchorUsed' | 'noonResolution' | 'workingJdUt'> },
  zone: ZoneSpec,
): WorkingMoment | null {
  const ut = chart.unknownTime
  if (!ut) return null
  const ms = ut.workingJdUt === chart.time.jdUt ? birthUtcMs(chart.time) : null
  return { anchor: ut.anchorUsed, afterGap: ut.noonResolution === 'afterGap', wall: wallParts(ms === null ? ut.workingJdUt : msToJd(ms), zone) }
}

/**
 * The words before the working moment's clock, the inspector's and the TIME_UNKNOWN banner's (UT-9 `<N>`):
 * `computed for local noon`, `computed for sunrise`, and after a jump over noon `computed for the first reading after
 * the jump` (it is not noon then: 23:48:08 at Manila on 1844-12-31, E15-V25).
 */
export function workingWords(w: Pick<WorkingMoment, 'anchor' | 'afterGap'>): string {
  if (w.anchor === 'sunrise') return 'computed for sunrise'
  return w.afterGap ? 'computed for the first reading after the jump' : 'computed for local noon'
}

/**
 * A chart tab's lagna · Moon meta (DESIGN §5 Toolbar, `Cn · Cn`) in the label script, with its tooltip words (the label
 * mode) and its description (English, as aria text carries no `lang`). Where an unknown birth time decides the lagna
 * the meta is the Moon's sign after its abbreviation, `Mo Cn` (`Mo Ge/Cn` when the Moon changes sign over the birth
 * date), so no sign is read as the lagna; the tooltip and the description say the lagna varies. The tooltip writes the
 * term as the header's sub line does in the label mode (`Lagna`, capitalised in prose: Cohesion #23; `लग्न` in
 * Devanagari, never `मीन Lagna`); the description keeps `Lagna`.
 */
export function tabMeta(chart: Pick<ChartResult, 'lagna' | 'bodies' | 'unknownTime' | 'indeterminate'>, d: Pick<DisplaySettings, 'labels'>, mode: LabelMode): { text: string; title: string; said: string } {
  const L = lagnaFact(chart)
  const mo = moonFact(chart).signs
  const script = d.labels.script
  const moon = mo.map((s) => signAbbr(s, script)).join('/')
  const moonIn = (m: LabelMode): string => `Moon in ${mo.map((s) => signName(s, m)).join(' or ')}${mo.length > 1 ? ' over the birth date' : ''}`
  const lagna = pointName('As', mode === 'hi' ? 'hi' : 'iast')
  if (L.kind === 'varies') {
    return { text: `${pointAbbr('Mo', d)} ${moon}`, title: `${lagna} varies with the birth time, ${moonIn(mode)}`, said: `Lagna varies with the birth time, ${moonIn('en')}.` }
  }
  return { text: `${signAbbr(L.sign, script)} · ${moon}`, title: `${signName(L.sign, mode)} ${lagna}, ${moonIn(mode)}`, said: `${signName(L.sign, 'en')} Lagna, ${moonIn('en')}.` }
}
