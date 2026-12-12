/**
 * Civil local time → UT1 / TT (spec astro-core §4). W1 owner E4b.
 *
 * Rules enforced here:
 * - IANA offsets are resolved with the self-consistency algorithm of astro-core §4.2 (./zone). The zone rules are the
 *   runtime's ICU data (plan E4a is deferred), and every zone-mode result says so (`zoneRules`, §4.7 ZR-1).
 * - Nonexistent (gap) and ambiguous (overlap) wall times are never resolved silently (astro-core §4.3): the result has
 *   status 'nonexistent' / 'ambiguous' and no jd unless the input carries an explicit `offsetChoice` matching one
 *   candidate, or `time.ambiguityResolution` is 'earlier' | 'later' (batch use only).
 * - Pre-standard time (astro-core §4.4, ./lmt): the birthplace's own mean time replaces the zone's LMT line by default;
 *   a verified legal mean time (Paris PMT 1891–1911, Dublin DMT 1880–1916) is kept; other city mean times keep their
 *   reading and offer the other one (LM-7, LM-8). A territory whose legal time was not its zone's (Alsace-Moselle
 *   1871–1918, Ireland under Europe/London 1880–1916) offers its legal time (LM-10); before Ireland's legal time
 *   (1847-12-01 to 1880-08-02) its places read their own mean time, not Europe/London's GMT (LM-3 step 6).
 * - Zone notices (astro-core §4.7): `TIME_HISTORICAL_ZONE` for backzone names before 1970, or before 1996-03-31 (WET)
 *   and 1980-09-28 (EET) (ZR-2; a warning that offers the backzone's legal time where `BACKZONE_LEGAL` has one, or the
 *   standard offset of a fixed standard name in `BACKZONE_STANDARD`, each read at the wall time on its own clock),
 *   `TIME_ETC_GMT_SIGN` (ZR-3), `TIME_LEGACY_ZONE_ID` (ZR-6), in the one warning order of ZR-5.
 * - Inside an LM-10 territory an unresolved gap or overlap carries the territory note before the choice, and a gap or
 *   overlap of the readings applied there (not of the zone's clocks) says so (LM-10 "Unresolved results", "Junctions").
 *   The territory's legal time is read at the wall time on its own clock (LM-10 `G`).
 * - `ChartInput.pinnedResolution` (ZR-4; plan E4 item 4, D3): the saved offset is applied, and `unpinned` says what
 *   today's zone rules give.
 * - UTC → (jdTt, jdUt1) via swe_utc_to_jd (leap seconds + ΔT), or legacy julday (astro-core §4.1, ./civil).
 * - Only clock times are resolved here. `timeMode: 'ishtakala'` is resolved by `resolveTimeInput` (src/engine/timeInput.ts,
 *   plan E4c), and both `computeChart` and the `resolveTime` IPC channel go through `resolveChartTime` (chart.ts), which
 *   calls it first; an ishtakala input that reaches `resolveTime` is a caller error (INVALID_INPUT), never read as a
 *   zone time.
 */
import {
  OFFSET_SOURCES,
  type CalcSettings,
  type ChartInput,
  type ChartWarning,
  type HistoricalOffsetAlternative,
  type MeanTimeReading,
  type OffsetSource,
  type PinnedResolution,
  type TimeCandidate,
  type TimeGapInfo,
  type TimeResolution,
} from '@shared/types'
import { INDIA_HISTORICAL_OFFSETS, INDIA_HISTORICAL_ZONES } from '@shared/constants'
import { formatUtcOffsetBody } from '@shared/format'
import { zoneRulesFor } from '@shared/tz'
import { assertCivilDateInRange, isoOf, MIN_MS, TimeError, utcMsToJd, validateLocalDateTime, wallMs } from './civil'
import {
  birthplaceMeanTime,
  clockReadingsAt,
  effectiveOffsetFn,
  isLmtEraLine,
  noteTerritoryAt,
  segmentAt,
  territoryLegalOffset,
  territoryReadingsAt,
  zoneReadingFn,
  type ClockReadings,
  type Geo,
  type TerritoryHit,
  type ZoneLine,
} from './lmt'
import { gapInfo, ianaZone, resolveOffsets, tzdataVersion, type OffsetFn, type Zone } from './zone'
import {
  backzoneLegalAtWall,
  backzoneOf,
  backzoneStandardOf,
  backzoneStandardOffset,
  historicalZoneBound,
  LEGAL,
  legacyIdOf,
  legalMeanTimeOf,
  noLocalTimeUntil,
  runtimeZoneOf,
  type LegalMeanTime,
  type Territory,
} from './zoneTables'

type JdConversion = CalcSettings['core']['time']['jdConversion']
type LmtPolicy = CalcSettings['core']['time']['lmtPolicy']

const SOURCE_LMT = 'astro-core §4.4'
const SOURCE_ZONE = 'astro-core §4.7'

function candidate(wall: number, offsetMinutes: number, conv: JdConversion): TimeCandidate {
  const utc = wall - offsetMinutes * MIN_MS
  const { jdTt, jdUt } = utcMsToJd(utc, conv)
  return { offsetMinutes, utcIso: isoOf(utc), jdUt, jdTt }
}

/** astro-core §4.4 LM-8 `F(m)` (`+05:30`, `−00:25:21`): the one implementation, shared/format. */
const fmtOffset = formatUtcOffsetBody

/**
 * astro-core §4.5 with §4.4 LM-1: is the id one of `INDIA_HISTORICAL_ZONES`, read as the zone the runtime gives it
 * (any letter case, an `ALIASES` or `LEGACY_IDS` name such as "IST" or "Asia/Calcutta")?
 */
function isIndiaZone(tz: string): boolean {
  const key = runtimeZoneOf(tz).toLowerCase()
  return INDIA_HISTORICAL_ZONES.some((z) => runtimeZoneOf(z).toLowerCase() === key)
}

/** astro-core §4.5: Indian-subcontinent places before 1956-01-01. */
function indiaHistorical(input: ChartInput, settings: CalcSettings): HistoricalOffsetAlternative[] {
  const dt = input.dateTime
  const before1956 = dt.year < 1956
  if (!settings.core.time.indiaHistoricalWarning || !before1956 || !isIndiaZone(input.place.tz)) return []
  return [
    ...INDIA_HISTORICAL_OFFSETS.map((o) => ({ label: o.label, offsetMinutes: o.offsetMinutes })),
    { label: 'LMT' as const, offsetMinutes: input.place.lon * 4 },
  ]
}

const OFFSET_MATCH_TOL = 1e-9

/**
 * astro-core §4.3 "clocks jumped from A to B": the clock readings at the transition, as times of day; each with its
 * date when the two dates differ (a date-line change skips a whole day: Pacific/Apia 2011-12-30, and under the
 * birthplace clock of §4.4 LM-4 Asia/Manila 1844-12-31).
 */
function jumpEnds(gap: Pick<TimeGapInfo, 'wallBefore' | 'wallAfter'>): [before: string, after: string] {
  if (gap.wallBefore.slice(0, 10) === gap.wallAfter.slice(0, 10)) return [gap.wallBefore.slice(11), gap.wallAfter.slice(11)]
  return [gap.wallBefore.replace('T', ' '), gap.wallAfter.replace('T', ' ')]
}

function clockJump(gap: Pick<TimeGapInfo, 'wallBefore' | 'wallAfter'>): string {
  const [a, b] = jumpEnds(gap)
  return `${a} to ${b}`
}

/** A clock reading `YYYY-MM-DDTHH:MM:SS` of a UTC instant at an offset, written as §4.3's gap readings are. */
function clockReading(utcMs: number, offsetMinutes: number): string {
  return new Date(Math.round(utcMs + offsetMinutes * MIN_MS)).toISOString().slice(0, 19)
}

/** "A to B" for the gap of a reading set (fix round 4: LM-10 `G`, ZR-2 `S`, the zone's own readings of a junction). */
function readingJump(r: Extract<ClockReadings, { kind: 'none' }>): string {
  return clockJump({ wallBefore: clockReading(r.transitionMs, r.before), wallAfter: clockReading(r.transitionMs, r.after) })
}

/** The offsets a reading set offers: its one reading, both readings, or the offsets on either side of its gap. */
function readingOffsets(r: ClockReadings): number[] {
  return r.kind === 'one' ? [r.offset] : r.kind === 'twice' ? [r.first, r.second] : [r.before, r.after]
}

/**
 * The readings offered against an applied offset `o` (LM-10 `X(o)` and `X_H(o)`, ZR-2 `X`): those 0.5 min or more from
 * `o`. Empty when `o` is the one reading. When the wall time occurred twice and `o` is one of the readings, the other
 * is offered (fix round 5: before, a matched overlap was resolved with no notice). For a gap, the sides of the jump
 * other than `o` (2026-12-08: both sides were offered, so Metz 1917-03-24 23:30 on German +1:00 was told to enter
 * +1:00, the offset already used, if the record was on France's clock, which jumped from +0:00 to +1:00).
 */
function offeredReadings(r: ClockReadings, o: number): number[] {
  return readingOffsets(r).filter((x) => Math.abs(o - x) >= 0.5)
}

/**
 * For a wall time that occurred twice of which `o` is one reading (fix round 5): which reading `o` is and which one is
 * offered (`first` is the earlier instant, the larger offset); null otherwise.
 */
function matchedTwice(r: ClockReadings, o: number): { used: 'first' | 'second'; other: 'first' | 'second' } | null {
  if (r.kind !== 'twice') return null
  const first = Math.abs(o - r.first) < 0.5
  const second = Math.abs(o - r.second) < 0.5
  if (first === second) return null
  return first ? { used: 'first', other: 'second' } : { used: 'second', other: 'first' }
}

/** `F(x)` or `F(x₁) or F(x₂)`. */
function offsetsText(xs: readonly number[]): string {
  return xs.map(fmtOffset).join(' or ')
}

/**
 * The action that ends an offer (LM-10 rule 1 `<Ch>`, ZR-2 `<Act>`). `candidates` are the offsets the result can still
 * be given by `offsetChoice`: an unresolved result's candidates, or (E4b leftover F6-2) a resolved result's other
 * candidates, `[]` when it had none. `choose` the candidates when each offered offset is within 0.5 min of one, and
 * when only one of two is (fix round 6) each in reading order, `enter F(x) as a fixed offset` or `choose F(c)`;
 * otherwise `enter … as a fixed offset`. `entry` is written before an entered offset (`the birthplace's `).
 */
function offerAction(xs: readonly number[], candidates: readonly number[], entry = ''): string {
  const cs = xs.map((x) => candidates.find((c) => Math.abs(c - x) < 0.5))
  if (xs.length > 0 && cs.every((c): c is number => c !== undefined)) return `choose ${offsetsText(cs)}.`
  // fix round 6: Dublin's clock read across the end of Ireland's period reads Belfast 1916-10-01 02:30 twice, at
  // +0:34:39 and +0:00, and only +0:00 is a candidate; the all-or-nothing form would ask for +0:00 as a fixed offset
  if (cs.some((c) => c !== undefined)) {
    const parts = xs.map((x, n) => {
      const c = cs[n]
      return c === undefined ? `enter ${entry}${fmtOffset(x)} as a fixed offset` : `choose ${fmtOffset(c)}`
    })
    return `${parts.join(' or ')}.`
  }
  return `enter ${entry}${offsetsText(xs)} as a fixed offset.`
}

/** The candidates other than the applied offset `o` (null: unresolved, all of them), for `offerAction` (F6-2). */
function otherCandidates(candidates: readonly number[], o: number | null): number[] {
  return o === null ? [...candidates] : candidates.filter((c) => Math.abs(c - o) > OFFSET_MATCH_TOL)
}

/**
 * `data` of a reading set (fix round 4): `<key>OffsetMinutes` is the one reading or null; twice or none add
 * `<key>Reading`, `<key>BeforeMinutes` and `<key>AfterMinutes` (primitives only).
 */
function readingData(key: 'legal' | 'standard' | 'zone', r: ClockReadings | null): Record<string, number | string | null> {
  if (r === null || r.kind === 'one') return { [`${key}OffsetMinutes`]: r === null ? null : r.offset }
  const [before, after] = readingOffsets(r)
  return { [`${key}OffsetMinutes`]: null, [`${key}Reading`]: r.kind, [`${key}BeforeMinutes`]: before ?? null, [`${key}AfterMinutes`]: after ?? null }
}

// ---------------------------------------------------------------------------------------------------
// astro-core §4.7 zone notices
// ---------------------------------------------------------------------------------------------------

/** ZR-3: `Etc/GMT±N` ids (case-insensitive); N = 0 raises nothing. */
const ETC_GMT = /^etc\/gmt([+-])(\d{1,2})$/i

/** astro-core §4.7 ZR-3 `TIME_ETC_GMT_SIGN` (info), or null. */
function etcGmtNotice(tz: string): ChartWarning | null {
  const m = ETC_GMT.exec(tz)
  if (m === null) return null
  const sign = m[1] as '+' | '-'
  const n = Number(m[2])
  if (n < 1) return null
  const o = sign === '+' ? -60 * n : 60 * n
  const other = sign === '+' ? '-' : '+'
  // TZ-ETC defines Etc/GMT-1 … Etc/GMT-14 and Etc/GMT+1 … Etc/GMT+12.
  const otherExists = other === '-' ? n <= 14 : n <= 12
  const instead = otherExists ? `use Etc/GMT${other}${n} or a fixed offset.` : 'use a fixed offset.'
  return {
    code: 'TIME_ETC_GMT_SIGN',
    severity: 'info',
    message: `Etc/GMT${sign}${n} means UTC${fmtOffset(o)}: IANA Etc/GMT names use the POSIX sign, so "+" is west of Greenwich. For UTC${fmtOffset(-o)} ${instead}`,
    source: SOURCE_ZONE,
    data: { offsetMinutes: o },
  }
}

/**
 * astro-core §4.7 ZR-6 `TIME_LEGACY_ZONE_ID` (warning), or null: a legacy three-letter id of LM-1's `LEGACY_IDS` (any
 * letter case), which ICU reads as one zone although tzdb gives the same letters to other zones' times. The one builder
 * of this warning: `resolveTime` and the iṣṭakāla path (§4.1.1 IK-8, src/engine/timeInput.ts) both call it.
 */
export function legacyIdNotice(tz: string): ChartWarning | null {
  const row = legacyIdOf(tz)
  if (row === null) return null
  return {
    code: 'TIME_LEGACY_ZONE_ID',
    severity: 'warning',
    message:
      `${tz} is a legacy three-letter id, not an IANA zone name: the runtime's ICU data reads it as ${row.zone}. ` +
      `The same letters can name another zone's time; if ${row.zone} is not the birthplace's zone, enter the birthplace's IANA zone name.`,
    source: SOURCE_ZONE,
    data: { id: tz, zone: row.zone },
  }
}

/**
 * astro-core §4.7 ZR-2 `TIME_HISTORICAL_ZONE`, or none. Raised when the UTC instant `utcMs` is before the name's bound
 * (1970, or for WET and EET the end of their runtime differences, fix round 4). `o` is the applied offset, null for an
 * unresolved result with the candidate offsets `candidates`. The offers are read at the wall time `wall` on the
 * backzone's own clock (fix round 4): `BACKZONE_LEGAL`'s legal time (Stockholm SET 1879–1900) where its clock read the
 * wall time, and `BACKZONE_STANDARD`'s readings `S` of the wall time (one, twice, or none in a gap of the standard
 * clock). A resolved result is offered what differs from `o` by 30 s or more (a gap: both sides; a wall time read twice:
 * the reading `o` is not, fix round 5); an unresolved one is always offered, with `choose` where the candidates are the offered offsets. Any offer makes it a warning.
 */
function historicalZoneNotice(
  tz: string,
  wall: number,
  utcMs: number,
  settings: CalcSettings,
  o: number | null,
  candidates: readonly number[],
): ChartWarning[] {
  if (!settings.core.time.historicalZoneWarning) return []
  const bz = backzoneOf(tz)
  const st = backzoneStandardOf(tz)
  const { bound, since } = historicalZoneBound(tz) // ZR-2's E, the one definition shared with timeInput.ts
  if (bz === null || !(utcMs < bound)) return []
  const version = zoneRulesFor(tz).version
  const others = otherCandidates(candidates, o)
  const bl = backzoneLegalAtWall(tz, wall)
  const g = bl === null ? null : bl.offsetSec / 60
  const legalOffer = g !== null && (o === null || Math.abs(o - g) >= 0.5)
  const sr = st === null ? null : clockReadingsAt((u) => backzoneStandardOffset(st, u), wall)
  const standardX = sr === null ? [] : o === null ? readingOffsets(sr) : offeredReadings(sr, o)
  const standardOffer = standardX.length > 0
  const backzone =
    st === null
      ? `IANA's backzone file keeps a separate, less reliable history for ${tz}; check the time standard on the birth record.`
      : `IANA's backzone file defines ${st.name} as the fixed standard time UTC${fmtOffset(st.stdSec / 60)}` +
        (st.summerText === null ? '' : ` (with ${st.summerText[0]}, UTC${fmtOffset(st.stdSec / 60 + 60)}, ${st.summerText[1]})`) +
        ', extended to every date, which tzdb calls ahistorical; check the time standard on the birth record.'
  let standard = ''
  if (st !== null && sr !== null && standardOffer) {
    const said =
      sr.kind === 'one'
        ? `At this local time that standard time was ${fmtOffset(sr.offset)}`
        : sr.kind === 'twice'
          ? `This local time occurred twice in ${st.name}, at ${fmtOffset(sr.first)} and then at ${fmtOffset(sr.second)}`
          : `This local time did not occur in ${st.name} (its clocks jumped from ${readingJump(sr)})`
    const m = o === null ? null : matchedTwice(sr, o)
    standard =
      o !== null && m !== null
        ? ` ${said}; ${fmtOffset(o)}, which was used, is the ${m.used}: if the birth record used ${st.name} and meant the ${m.other}, ${offerAction(standardX, others)}`
        : ` ${said}: if the birth record used ${st.name}, ${offerAction(standardX, others)}`
  }
  const legal =
    bl !== null && g !== null && legalOffer
      ? ` Its backzone history gives ${bl.name} (${bl.abbr} ${fmtOffset(g)}), the legal time of ${bl.territory} from ${bl.start} to ${bl.end} (${bl.act}): if the birth record used it, ${offerAction([g], others)}`
      : ''
  return [
    {
      code: 'TIME_HISTORICAL_ZONE',
      severity: legalOffer || standardOffer ? 'warning' : 'info',
      message: `Before ${since} the runtime's tz data (tzdata ${version}, ICU) gives ${tz} the history of ${bz.mainDataZone}. ${backzone}${legal}${standard}`,
      source: SOURCE_ZONE,
      data: {
        zone: tz,
        mainDataZone: bz.mainDataZone,
        tzdataVersion: version,
        source: 'runtime-icu',
        ...(g === null ? {} : { legalOffsetMinutes: g }),
        ...(sr === null ? {} : readingData('standard', sr)),
      },
    },
  ]
}

// ---------------------------------------------------------------------------------------------------
// astro-core §4.4 LM-7, LM-8: the resolution record and its notes
// ---------------------------------------------------------------------------------------------------

/** LM-7: what the line that decided an offset says, at the instant `ue` on that line's side. */
interface LineRecord {
  /** `isLmtEra(z, ue)` at the birthplace */
  e: boolean
  seg: ZoneLine
  /** `off(z, ue)`, the zone's offset (minutes east). */
  zo: number
  /** `bLmt(z, ue, λ)`, the birthplace's mean time (minutes east). */
  b: number
  /** The instant `ue` (UTC ms). */
  u: number
  /** The birthplace's longitude λ (degrees east), for the legal clock's start (LM-10 `legalFromAt`). */
  lon: number
  /**
   * LM-10 "The territory of a note" (fix round 6): `seg.territory`, or for a record after Ireland's period the territory
   * whose clocks read the wall time inside it (`noteTerritoryAt`). The line itself (`seg`) keeps the record's own.
   */
  noteTerritory: TerritoryHit | null
}

/** The LM-7 record at `ue` for the wall time `wall` at the birthplace `geo`. */
function lineRecord(zone: Zone, ue: number, geo: Geo, wall: number): LineRecord {
  const zo = zone.offset(ue)
  const seg = segmentAt(zone, ue, zo, geo)
  const noteTerritory = seg.territory ?? noteTerritoryAt(zone.name, ue, wall, geo)
  return { e: isLmtEraLine(seg), seg, zo, b: birthplaceMeanTime(zo, geo.lon), u: ue, lon: geo.lon, noteTerritory }
}

/**
 * LM-7 `TimeResolution.meanTime`: present iff the line is a city mean time, and the territory's legal time was not
 * applied instead (LM-10 "Applied legal time": Paris PMT inside Alsace-Moselle 1893–1911 is not the reading).
 */
function meanTimeOf(rec: LineRecord, policy: LmtPolicy): MeanTimeReading | undefined {
  if (rec.seg.territoryLegal) return undefined
  if (rec.seg.kind !== 'meanTime' || rec.seg.row === null || rec.seg.abbr === null) return undefined
  return {
    abbr: rec.seg.abbr,
    zoneOffsetMinutes: rec.zo,
    birthplaceLmtMinutes: rec.b,
    applied: rec.e && policy === 'birthplaceLongitude' ? 'birthplaceLmt' : 'zone',
    legalId: rec.seg.legal?.id ?? null,
  }
}

/** LM-8 items 1–2 for a `-00` line: tzdb's placeholder offset, not a local mean time. */
function noLocalTimeNote(o: number, policy: LmtPolicy, tz: string): ChartWarning {
  const until = noLocalTimeUntil(runtimeZoneOf(tz))
  const before = until === null ? '' : ` before ${isoOf(until).slice(0, 10)}`
  if (policy === 'birthplaceLongitude') {
    return {
      code: 'TIME_LMT_BIRTHPLACE',
      severity: 'info',
      message: `Local Mean Time of birthplace used (${fmtOffset(o)}): tzdb gives no local time ("-00") for ${tz}${before}`,
      source: SOURCE_LMT,
      data: { offsetMinutes: o, zoneLmtMinutes: 0, zoneAbbr: '-00' },
    }
  }
  return {
    code: 'TIME_LMT_ZONE',
    severity: 'info',
    message: `Zone placeholder offset ${fmtOffset(o)} used: tzdb gives no local time ("-00") for ${tz}${before}; the birthplace's mean time is not used`,
    source: SOURCE_LMT,
    data: { offsetMinutes: o, zoneAbbr: '-00' },
  }
}

/** astro-core §4.4 LM-10: what a record's territory says, for its notes. */
interface TerritoryFacts {
  hit: TerritoryHit
  t: Territory
  /**
   * `G`, the readings of the wall time on the territory's legal clock (fix round 4; before, `g(ue)` at the record's
   * instant), or null when the legal time does not cover the wall time (outside).
   */
  G: ClockReadings | null
  /** The `LEGAL` entry the territory excludes, when the record's row is that entry's (Alsace-Moselle: PMT). */
  excluded: LegalMeanTime | null
  /** The birthplace's mean time was applied (LMT era under `birthplaceLongitude`). */
  birthplace: boolean
}

function territoryFacts(rec: LineRecord, policy: LmtPolicy, wall: number): TerritoryFacts | null {
  const hit = rec.noteTerritory
  if (hit === null) return null
  const t = hit.territory
  const excludedRow = rec.seg.row !== null && legalMeanTimeOf(rec.seg.row)?.id === t.excludes
  return {
    hit,
    t,
    G: territoryReadingsAt(t, wall, rec.lon),
    excluded: excludedRow ? (LEGAL.find((l) => l.id === t.excludes) ?? null) : null,
    birthplace: rec.e && policy === 'birthplaceLongitude',
  }
}

/** LM-10 `<G>`: what the territory's legal clock showed at the wall time (fix round 4). */
function legalReadingText(t: Territory, G: ClockReadings): string {
  if (G.kind === 'one') return `${fmtOffset(G.offset)} at this local time`
  if (G.kind === 'twice') return `this local time occurred twice in ${t.legalTimeName}, at ${fmtOffset(G.first)} and then at ${fmtOffset(G.second)}`
  return `this local time did not occur in ${t.legalTimeName} (its clocks jumped from ${readingJump(G)})`
}

/**
 * Which LM-10 note a record gets for the offset `o`: `legal` offers the readings `G`; `lmtOffer` offers the
 * birthplace's mean time (a pre-legal line under `zoneLmt`, or the border band while the excluded row is in force);
 * `info` is the sentence `<P>` alone; null is none.
 */
function territoryKind(f: TerritoryFacts, rec: LineRecord, o: number): 'legal' | 'lmtOffer' | 'info' | null {
  if (f.G !== null) return offeredReadings(f.G, o).length === 0 ? null : 'legal'
  if (f.t.preLegalSentence === null) return null
  if (rec.seg.territoryLmt) return f.birthplace ? 'info' : Math.abs(o - rec.b) < 0.5 ? null : 'lmtOffer'
  if (f.excluded !== null) return f.hit.position === 'inside' ? 'info' : Math.abs(o - rec.b) < 0.5 ? null : 'lmtOffer'
  return null
}

/** LM-10 "Applied legal time": the zone's own reading `f₀` (`zoneReadingFn`) at the birthplace. */
interface ZoneReading {
  f: OffsetFn
  lmt: (u: number) => boolean
}

/**
 * LM-10 "Applied legal time" `<H>` (owner ruling 3): the offer of the zone's own reading `f₀` of the wall time `wall`,
 * or '' when it has nothing to offer. `o` is the applied offset (null: unresolved). Each offered reading `x` (`X(o)` of
 * the readings `H` of `wall` on `f₀`, as LM-10's `<X>`) is named by its clock at its own instant: `local mean time`
 * (offered as `the birthplace's F(x)`) where `f₀` is the birthplace's mean time, else `<Z>`; readings of one name are
 * one clause, in reading order. A clause of the whole of `H` says when `H` read the wall time twice or not at all, if
 * all of H's readings (both sides of a gap) have the clause's name.
 */
function zoneOffer(t: Territory, wall: number, o: number | null, others: readonly number[], z: ZoneReading): { text: string; H: ClockReadings | null } {
  const H = clockReadingsAt(z.f, wall)
  if (H === null) return { text: '', H }
  const xs = o === null ? readingOffsets(H) : offeredReadings(H, o)
  const instantOf = (x: number, n: number): number =>
    H.kind === 'none' ? (n === 0 ? H.transitionMs - 1 : H.transitionMs) : wall - x * MIN_MS
  const groups: { lmt: boolean; xs: number[] }[] = []
  xs.forEach((x) => {
    const lmt = z.lmt(instantOf(x, readingOffsets(H).indexOf(x)))
    const last = groups[groups.length - 1]
    if (last !== undefined && last.lmt === lmt) last.xs.push(x)
    else groups.push({ lmt, xs: [x] })
  })
  const m = o === null ? null : matchedTwice(H, o)
  // `<D>` describes `H` itself, so it is said only when all of H's readings (both sides of its gap) have one name (fix
  // of 2026-12-08: at Newry, whose mean time is within 0.5 min of DMT, 1880-08-02 00:00:10 offered Great Britain's time
  // alone and said its clocks jumped from 00:00:00 to 00:25:21; GMT read 00:00:10 at 00:00:10Z, and the jump was f₀'s,
  // from Newry's mean time to GMT)
  const oneName = new Set(readingOffsets(H).map((x, n) => z.lmt(instantOf(x, n)))).size === 1
  const clauses = groups.map((gr, n) => {
    const name = gr.lmt ? 'local mean time' : t.zoneTimeName
    const desc =
      groups.length !== 1 || H.kind === 'one' || !oneName
        ? ''
        : H.kind === 'twice'
          ? ` (which read this local time twice, at ${fmtOffset(H.first)} and then at ${fmtOffset(H.second)})`
          : ` (on which this local time did not occur: its clocks jumped from ${readingJump(H)})`
    const meant = m === null ? '' : ` and meant the ${m.other}`
    const act = offerAction(gr.xs, others, gr.lmt ? "the birthplace's " : '').slice(0, -1)
    return `${n === 0 ? 'If the birth record' : 'if it'} used ${name}${desc}${meant}, ${act}`
  })
  return { text: clauses.length === 0 ? '' : `${clauses.join('; ')}.`, H }
}

/**
 * astro-core §4.4 LM-10 "Applied legal time" (owner ruling 3, 2026-12-08): the info `TIME_TERRITORY_LEGAL_TIME` of a
 * record whose clock was the territory's legal time (`seg.territoryLegal`), for the applied offset `o`: the law, the
 * reading used, and the zone's own reading `<H>` offered as the alternative (LM-10's offer in reverse).
 */
function appliedTerritoryNote(rec: LineRecord, o: number, tz: string, wall: number, others: readonly number[], z: ZoneReading): ChartWarning | null {
  const hit = rec.seg.territory
  if (hit === null) return null // territoryLegal is set only with an `inside` hit
  const t = hit.territory
  const G = territoryReadingsAt(t, wall, rec.lon)
  const m = G === null ? null : matchedTwice(G, o)
  const used =
    G === null || G.kind === 'one'
      ? `${fmtOffset(o)} was used, ${t.legalTimeName}`
      : `${legalReadingText(t, G)}; ${fmtOffset(o)} was used${m === null ? '' : `, the ${m.used} of the two`}`
  const offer = zoneOffer(t, wall, o, others, z)
  return {
    code: 'TIME_TERRITORY_LEGAL_TIME',
    severity: 'info',
    message: `${t.legalSentence}: ${used}.${offer.text === '' ? '' : ` ${offer.text}`}`,
    source: SOURCE_LMT,
    data: territoryData(t, hit, o, G, rec, offer.H),
  }
}

/** `data` of a `TIME_TERRITORY_LEGAL_TIME` whose legal time was applied (LM-10 "Applied legal time"). */
function territoryData(
  t: Territory,
  hit: TerritoryHit,
  o: number | null,
  G: ClockReadings | null,
  rec: LineRecord,
  H: ClockReadings | null,
): Record<string, number | string | boolean | null> {
  const excludedRow = rec.seg.row !== null && legalMeanTimeOf(rec.seg.row)?.id === t.excludes
  return {
    territory: t.id,
    position: hit.position,
    offsetMinutes: o,
    ...readingData('legal', G),
    birthplaceLmtMinutes: rec.b,
    excludedLegalId: excludedRow ? t.excludes : null,
    legalApplied: true,
    ...readingData('zone', H),
  }
}

/**
 * astro-core §4.4 LM-10 `TIME_TERRITORY_LEGAL_TIME` (ZR-5 position 8) for the applied offset `o` at the wall time
 * `wall`, or null. Inside the territory: its legal time, read at the wall time (`G`), is offered (warning) unless `o` is
 * its only reading (a wall time it read twice offers the reading `o` is not, fix round 5); where the legal time does not cover the wall time, an info says why the excluded legal time was
 * not applied, or (LM-3 step 6) why the zone's line was not the clock there (a warning offering the birthplace's mean
 * time when `zoneLmt` applied the zone's offset). In the border band: the same offers, conditional on the side.
 */
function territoryNote(
  rec: LineRecord,
  o: number,
  policy: LmtPolicy,
  tz: string,
  wall: number,
  others: readonly number[],
  z: ZoneReading,
): ChartWarning | null {
  if (rec.seg.territoryLegal) return appliedTerritoryNote(rec, o, tz, wall, others, z)
  const f = territoryFacts(rec, policy, wall)
  if (f === null) return null
  const kind = territoryKind(f, rec, o)
  if (kind === null) return null
  const { hit, t, G, excluded } = f
  const notApplied = hit.position === 'inside' && excluded !== null ? `; ${excluded.name}, the legal time of ${excluded.territory} (${excluded.act}), did not apply there` : ''
  const used = f.birthplace ? `the birthplace's mean time${notApplied}` : `the offset ${tz} gives (${t.zoneTimeName})`
  const data = {
    territory: t.id,
    position: hit.position,
    offsetMinutes: o,
    ...readingData('legal', G),
    birthplaceLmtMinutes: rec.b,
    excludedLegalId: hit.position === 'inside' && excluded !== null ? excluded.id : null,
    legalApplied: false,
  }
  const band = `The birthplace is within ${t.bandKm} km of the border of ${t.name}`
  const pre = t.preLegalSentence
  let message: string
  if (G !== null) {
    // F6-2: a reading that another candidate gives is offered as that candidate (`choose`), not as a fixed offset
    const act = offerAction(offeredReadings(G, o), others)
    // fix round 5: when o is one of two readings, say which, and offer the other
    const m = matchedTwice(G, o)
    const which = m === null ? '' : `: the ${m.used} of the two`
    const meant = m === null ? '' : ` and meant the ${m.other}`
    message =
      hit.position === 'inside'
        ? `${t.legalSentence}: ${legalReadingText(t, G)}. ${fmtOffset(o)} was used, ${used}${which}. If the birth record used ${t.legalTimeName}${meant}, ${act}`
        : `${band}. ${t.legalSentence}: ${legalReadingText(t, G)}. ${fmtOffset(o)} was used, ${used}${which}. If the birthplace was in ${t.name} and the birth record used ${t.legalTimeName}${meant}, ${act}`
  } else if (pre === null) {
    return null // territoryKind gives no note without the sentence; this narrows the type
  } else if (kind === 'info') {
    message = pre
  } else if (rec.seg.territoryLmt) {
    // LM-3 step 6 under zoneLmt: the zone's offset was applied inside, before the territory's legal time
    message = `${pre} ${fmtOffset(o)} was used, the offset ${tz} gives (${t.zoneTimeName}). If the birth record used local mean time, ${offerAction([rec.b], others, "the birthplace's ")}`
  } else {
    message = `${band}. ${pre} If the birthplace was in ${t.name} and the birth record used local mean time, ${offerAction([rec.b], others, "the birthplace's ")}`
  }
  return { code: 'TIME_TERRITORY_LEGAL_TIME', severity: kind === 'info' ? 'info' : 'warning', message, source: SOURCE_LMT, data }
}

/** A candidate offset `c` of a gap or overlap with its LM-7 record, read on its own side. */
interface CandidateRecord {
  c: number
  rec: LineRecord
}

/**
 * astro-core §4.4 LM-10 "Unresolved results" (fix round 3): the one `TIME_TERRITORY_LEGAL_TIME` of an unresolved gap or
 * overlap at the wall time `wall`, so that the territory's time is offered before the choice. Rule 1: the territory's
 * legal time read at the wall time (`G`, fix round 4) is offered (or the candidates it names); rule 2: else a record
 * whose resolved note would offer the birthplace's mean time offers it; rule 3: else the info sentence.
 */
function unresolvedTerritoryNote(recs: readonly CandidateRecord[], policy: LmtPolicy, wall: number, z: ZoneReading): ChartWarning | null {
  // rule 0 (owner ruling 3, LM-10 "Applied legal time"): a candidate read on the territory's legal time; the law, the
  // legal clock's readings, and the zone's own reading offered, with `choose` for the candidates it names
  const applied = recs.find(({ rec }) => rec.seg.territoryLegal && rec.seg.territory !== null)
  const appliedHit = applied?.rec.seg.territory ?? null
  if (applied !== undefined && appliedHit !== null) {
    const t = appliedHit.territory
    const G = territoryReadingsAt(t, wall, applied.rec.lon)
    const offer = zoneOffer(
      t,
      wall,
      null,
      recs.map(({ c }) => c),
      z,
    )
    return {
      code: 'TIME_TERRITORY_LEGAL_TIME',
      severity: 'info',
      message: `${t.legalSentence}${G === null ? '' : `: ${legalReadingText(t, G)}`}.${offer.text === '' ? '' : ` ${offer.text}`}`,
      source: SOURCE_LMT,
      data: territoryData(t, appliedHit, null, G, applied.rec, offer.H),
    }
  }
  const hits = recs.flatMap(({ c, rec }) => {
    const f = territoryFacts(rec, policy, wall)
    return f === null ? [] : [{ c, rec, f }]
  })
  const first = hits[0]
  if (first === undefined) return null
  const { t, hit, G } = first.f
  const border = hit.position === 'border'
  const bd = border ? `The birthplace is within ${t.bandKm} km of the border of ${t.name}. ` : ''
  const cd = border ? `the birthplace was in ${t.name} and ` : ''
  let severity: ChartWarning['severity'] = 'warning'
  let message: string
  if (G !== null) {
    const act = offerAction(
      readingOffsets(G),
      recs.map(({ c }) => c),
    )
    message = `${bd}${t.legalSentence}: ${legalReadingText(t, G)}. If ${cd}the birth record used ${t.legalTimeName}, ${act}`
  } else {
    const pre = t.preLegalSentence
    const offer = hits.find(({ c, rec, f }) => territoryKind(f, rec, c) === 'lmtOffer')
    if (pre === null) return null
    if (offer !== undefined) {
      const act = offerAction(
        [offer.rec.b],
        recs.map(({ c }) => c),
        "the birthplace's ",
      )
      message = `${bd}${pre} If ${cd}the birth record used local mean time, ${act}`
    } else if (hits.some(({ c, rec, f }) => territoryKind(f, rec, c) === 'info')) {
      severity = 'info'
      message = pre
    } else {
      return null
    }
  }
  const excludedInside = hits.find(({ f }) => f.hit.position === 'inside' && f.excluded !== null)?.f.excluded ?? null
  return {
    code: 'TIME_TERRITORY_LEGAL_TIME',
    severity,
    message,
    source: SOURCE_LMT,
    data: {
      territory: t.id,
      position: hit.position,
      offsetMinutes: null,
      ...readingData('legal', G),
      birthplaceLmtMinutes: first.rec.b,
      excludedLegalId: excludedInside === null ? null : excludedInside.id,
      legalApplied: false,
    },
  }
}

/**
 * astro-core §4.4 LM-10 "Junctions" (fix round 3): `<K>`, what the territory's clocks did across a junction, from each
 * record's legal time g, or before it the birthplace's own mean time; empty when a record has no territory.
 */
function territoryClocks(recs: readonly CandidateRecord[]): string {
  const readings: { name: string; d: string; k: string }[] = []
  for (const { rec } of [...recs].sort((x, y) => x.rec.u - y.rec.u)) {
    const t = rec.seg.territory?.territory
    if (t === undefined) return ''
    const g = territoryLegalOffset(t, rec.u, rec.lon)
    readings.push(g === null ? { name: t.name, d: 'local mean time', k: fmtOffset(rec.b) } : { name: t.name, d: t.legalTimeName, k: fmtOffset(g) })
  }
  const [a, b] = readings
  if (a === undefined || b === undefined) return ''
  if (a.d === b.d && a.k === b.k) return `, and in ${a.name} the clocks stayed on ${a.d} (${a.k})`
  return `, and in ${a.name} the clocks went from ${a.d} (${a.k}) to ${b.d} (${b.k})`
}

/** astro-core §4.4 LM-8 items 1–4 and LM-10 for the applied offset `o` at the wall time `wall` (ZR-5 positions 6–9). */
function lineNotes(
  rec: LineRecord,
  o: number,
  policy: LmtPolicy,
  tz: string,
  indiaRaised: boolean,
  wall: number,
  others: readonly number[],
  z: ZoneReading,
): ChartWarning[] {
  const out: ChartWarning[] = []
  const { e, seg, zo, b } = rec
  const zoneAbbr = seg.abbr ?? 'LMT'
  if (e && seg.kind === 'lmt' && zoneAbbr === '-00') {
    out.push(noLocalTimeNote(o, policy, tz))
  } else if (e && policy === 'birthplaceLongitude') {
    out.push({
      code: 'TIME_LMT_BIRTHPLACE',
      severity: 'info',
      message: `Local Mean Time of birthplace used (${fmtOffset(o)}) instead of the zone's ${zoneAbbr} (${fmtOffset(zo)})`,
      source: SOURCE_LMT,
      data: { offsetMinutes: o, zoneLmtMinutes: zo, zoneAbbr },
    })
  } else if (e) {
    out.push({
      code: 'TIME_LMT_ZONE',
      severity: 'info',
      message: seg.territoryLmt
        ? `Zone ${zoneAbbr} ${fmtOffset(o)} used (the offset ${tz} gives, not the birthplace's mean time)`
        : seg.kind === 'lmt'
          ? `Zone Local Mean Time ${fmtOffset(o)} used (reference city of ${tz}, not the birthplace)`
          : `Zone ${zoneAbbr} ${fmtOffset(o)} used (a city's mean time kept by ${tz}, not the birthplace's)`,
      source: SOURCE_LMT,
      data: { offsetMinutes: o, zoneAbbr },
    })
  }
  const territory = territoryNote(rec, o, policy, tz, wall, others, z)
  // LM-10 "Applied legal time": the territory's legal time, not the zone's line, was the reading; its note says all
  if (seg.territoryLegal) return territory === null ? out : [...out, territory]
  if (seg.kind !== 'meanTime' || seg.row === null || seg.abbr === null) return territory === null ? out : [...out, territory]
  const abbr = seg.abbr
  const legal = seg.legal
  if (legal !== null) {
    out.push({
      code: 'TIME_LEGAL_MEAN_TIME',
      severity: 'info',
      message:
        `${legal.name} (${abbr} ${fmtOffset(zo)}) used: the legal time of ${legal.territory} from ${legal.start} to ${legal.end} ` +
        `(${legal.act}). Birthplace mean time would be ${fmtOffset(b)}.`,
      source: SOURCE_LMT,
      data: { legalId: legal.id, abbr, offsetMinutes: zo, birthplaceLmtMinutes: b },
    })
    return territory === null ? out : [...out, territory]
  }
  if (territory !== null) out.push(territory)
  // LM-8 item 4: 30 s is half the one-minute resolution of a recorded birth time; §4.5 already offers India's choices;
  // inside an LM-10 territory the zone's mean time was never kept (LM-10 says what was).
  if (Math.abs(zo - b) < 0.5 || indiaRaised || seg.territory?.position === 'inside') return out
  const applied = e && policy === 'birthplaceLongitude' ? 'birthplaceLmt' : 'zone'
  out.push({
    code: 'TIME_ZONE_MEAN_TIME_ALTERNATIVE',
    severity: 'warning',
    message:
      applied === 'birthplaceLmt'
        ? `Birthplace mean time used (${fmtOffset(b)}). ${tz} then kept ${abbr} (${fmtOffset(zo)}), a city's mean time not verified as the legal time. If the birth record used ${abbr}, enter ${fmtOffset(zo)} as a fixed offset.`
        : `${abbr} (${fmtOffset(zo)}) used, the city mean time that ${tz} then kept; it is not verified as the legal time. If the birth record used local mean time, enter the birthplace's ${fmtOffset(b)} as a fixed offset.`,
    source: SOURCE_LMT,
    data: { abbr, zoneOffsetMinutes: zo, birthplaceLmtMinutes: b, applied, differenceSeconds: (zo - b) * 60 },
  })
  return out
}

// ---------------------------------------------------------------------------------------------------
// resolveTime
// ---------------------------------------------------------------------------------------------------

/**
 * Resolve the input's wall time to UT1/TT (astro-core §4.1–§4.5, §4.7). Never throws for gaps/overlaps: it returns
 * status 'nonexistent' | 'ambiguous' with the candidates. Throws TimeError for invalid input / out-of-range dates.
 */
export function resolveTime(input: ChartInput, settings: CalcSettings): TimeResolution {
  return resolveClockTime(input, settings, true)
}

/**
 * `resolveTime` without the astro-core §1.3 civil-date range check (`assertCivilDateInRange`), for wall times the
 * engine derives itself and never for user input. unknown-time §16 (request to E4b): the internal resolution of
 * `D + 1 00:00:00` for `D = CIVIL_DATE_MAX`, which lies inside the §1.3 ephemeris margins.
 */
export function resolveDerivedClockTime(input: ChartInput, settings: CalcSettings): TimeResolution {
  return resolveClockTime(input, settings, false)
}

function resolveClockTime(input: ChartInput, settings: CalcSettings, checkCivilRange: boolean): TimeResolution {
  if (input.timeMode === 'ishtakala') {
    throw new TimeError('INVALID_INPUT', 'resolveTime reads a clock time; an ishtakala input is resolved by resolveChartTime')
  }
  // ZR-4: read only in zone mode; fixedOffset and lmt consult no zone rules.
  if (input.timeMode === 'zone' && input.pinnedResolution !== undefined) {
    return resolvePinned(input, input.pinnedResolution, settings, checkCivilRange)
  }
  return resolveUnpinned(input, settings, checkCivilRange)
}

function resolveUnpinned(input: ChartInput, settings: CalcSettings, checkCivilRange: boolean): TimeResolution {
  const dt = input.dateTime
  validateLocalDateTime(dt)
  if (checkCivilRange) assertCivilDateInRange(dt)
  const place = input.place
  if (!Number.isFinite(place.lat) || place.lat < -90 || place.lat > 90) throw new TimeError('INVALID_INPUT', `latitude ${place.lat} out of range`)
  if (!Number.isFinite(place.lon) || place.lon < -180 || place.lon > 180) throw new TimeError('INVALID_INPUT', `longitude ${place.lon} out of range`)

  const conv = settings.core.time.jdConversion
  const wall = wallMs(dt)
  const historicalAlternatives = indiaHistorical(input, settings)
  const base = {
    tzdataVersion: tzdataVersion(),
    jdConversion: conv,
    historicalAlternatives,
  }
  const julday: ChartWarning[] =
    conv === 'julday'
      ? [
          {
            code: 'TIME_JULDAY_LEGACY',
            severity: 'info',
            message: 'Legacy julday conversion: civil UTC treated as UT1 (difference up to about 1 s; none before 1972)',
            source: 'astro-core §4.1',
          },
        ]
      : []

  const resolved = (
    offsetMinutes: number,
    offsetSource: OffsetSource,
    lmtEra: boolean,
    candidates: TimeCandidate[],
    gap: TimeGapInfo | null,
    warnings: ChartWarning[],
    zoneFields: Pick<TimeResolution, 'zone' | 'zoneRules' | 'meanTime'>,
  ): TimeResolution => {
    const c = candidate(wall, offsetMinutes, conv)
    const out: TimeResolution = {
      status: 'ok',
      jdUt: c.jdUt,
      jdTt: c.jdTt,
      utcIso: c.utcIso,
      offsetMinutes,
      offsetSource,
      deltaTSeconds: (c.jdTt - c.jdUt) * 86400, // spec astro-core §4.1 step 5
      candidates,
      gap,
      zone: zoneFields.zone,
      lmtEra,
      warnings,
      ...base,
    }
    if (zoneFields.zoneRules !== undefined) out.zoneRules = zoneFields.zoneRules
    if (zoneFields.meanTime !== undefined) out.meanTime = zoneFields.meanTime
    return out
  }

  if (input.timeMode === 'fixedOffset') {
    const o = input.fixedOffsetMinutes
    if (o === undefined || !Number.isFinite(o) || Math.abs(o) > 18 * 60) {
      throw new TimeError('INVALID_INPUT', 'timeMode "fixedOffset" needs fixedOffsetMinutes within ±18 h')
    }
    const note: ChartWarning = {
      code: 'TIME_FIXED_OFFSET',
      severity: 'info',
      message: `User-supplied UTC offset ${fmtOffset(o)} used`,
      source: 'astro-core §4.1',
      data: { offsetMinutes: o },
    }
    return resolved(o, 'fixedOffset', false, [], null, [...julday, note], { zone: null })
  }

  if (input.timeMode === 'lmt') {
    // spec astro-core §4.1: offset = lon × 4 minutes (east positive); no zone, no date-line shift (§4.4 LM-4)
    const o = place.lon * 4
    const note: ChartWarning = {
      code: 'TIME_LMT_BIRTHPLACE',
      severity: 'info',
      message: `Local Mean Time of birthplace used (${fmtOffset(o)})`,
      source: 'astro-core §4.1',
      data: { offsetMinutes: o },
    }
    return resolved(o, 'lmt', false, [], null, [...julday, note], { zone: null })
  }

  // timeMode = zone (IANA)
  const tz = place.tz
  const zone = ianaZone(tz)
  const zoneRules = zoneRulesFor(tz) // §4.7 ZR-1
  const etc = etcGmtNotice(tz)
  const legacy = legacyIdNotice(tz) // §4.7 ZR-6; never with ZR-3 (no legacy id is an Etc/GMT name)
  const india: ChartWarning[] =
    historicalAlternatives.length > 0
      ? [
          {
            code: 'TIME_INDIA_HISTORICAL',
            severity: 'warning',
            message:
              'Indian civil time before 1956 is not fully covered by the IANA database (Calcutta/Bombay local times, war time). Check the recorded time standard.',
            source: 'astro-core §4.5',
          },
        ]
      : []
  /**
   * ZR-5 positions 1–4 (ZR-6 at position 2); ZR-2 is judged at the result's UTC instant and applied offset `o` (null:
   * unresolved, with the candidate offsets `cands`), its offers read at the wall time.
   */
  const head = (utcMs: number, o: number | null, cands: readonly number[]): ChartWarning[] => [
    ...julday,
    ...(etc ? [etc] : []),
    ...(legacy ? [legacy] : []),
    ...india,
    ...historicalZoneNotice(tz, wall, utcMs, settings, o, cands),
  ]

  // astro-core §4.4 LM-5: the wall clock's offset function under lmtPolicy. Under the DEFAULT birthplaceLongitude it is
  // the birthplace's mean time while the zone is in its LMT era, so the single/gap/overlap analysis below is that of
  // the birthplace clock (never the zone city's LMT followed by a substitution).
  const policy = settings.core.time.lmtPolicy
  const offsetAt = effectiveOffsetFn(zone, place.lon, policy, place.lat)
  const sols = resolveOffsets(offsetAt, wall)
  // LM-10 "Applied legal time" (owner ruling 3): the zone's own reading, offered where the territory's legal time applied
  const z = zoneReadingFn(zone, place.lon, policy, place.lat)

  if (sols.length === 1) {
    const o = sols[0] as number
    const ue = wall - o * MIN_MS
    const rec = lineRecord(zone, ue, place, wall)
    const source: OffsetSource = rec.seg.territoryLegal
      ? 'territoryLegal'
      : rec.e
        ? policy === 'birthplaceLongitude'
          ? 'birthplaceLmt'
          : 'iana-zoneLmt'
        : 'iana'
    const warnings = [...head(ue, o, [o]), ...lineNotes(rec, o, policy, tz, india.length > 0, wall, [], z)]
    return resolved(o, source, rec.e, [candidate(wall, o, conv)], null, warnings, { zone: tz, zoneRules, meanTime: meanTimeOf(rec, policy) })
  }

  // Gap or overlap (astro-core §4.3): never resolved silently.
  const gap = sols.length === 0 ? gapInfo(offsetAt, wall) : null
  let offsets: number[]
  if (sols.length === 0) {
    if (gap === null) throw new TimeError('INTERNAL', `no offset found for ${tz} and no transition nearby`)
    offsets = [gap.offsetBefore, gap.offsetAfter].sort((a, b) => b - a) // earlier UTC first
  } else {
    offsets = sols
  }
  const candidates = offsets.map((o) => candidate(wall, o, conv))
  const status = sols.length === 0 ? 'nonexistent' : 'ambiguous'
  const date = `${dt.year}-${String(dt.month).padStart(2, '0')}-${String(dt.day).padStart(2, '0')}`
  // LM-7: a gap candidate's line is read on its own side of the transition T (T − 1 ms before, T after); an overlap
  // candidate is self-consistent, so its instant wall − o lies on its line.
  const transition = gap === null ? null : Date.parse(gap.transitionUtcIso)
  const sideOf = (o: number): number => (gap === null || transition === null ? wall - o * MIN_MS : o === gap.offsetBefore ? transition - 1 : transition)
  const recs: CandidateRecord[] = offsets.map((c) => ({ c, rec: lineRecord(zone, sideOf(c), place, wall) }))
  // LM-10 "Junctions": inside a territory, a gap or overlap of the readings applied there that the zone's own clocks
  // did not have is not reported as their clock change. The zone's own readings of the wall time differ from the
  // candidates: one offset (fix round 3), or two or none at other offsets (fix round 4: Strasbourg 1911-03-10 23:55).
  const own = clockReadingsAt((u) => zone.offset(u), wall)
  const same = (a: number, b: number | undefined): boolean => b !== undefined && Math.abs(a - b) <= OFFSET_MATCH_TOL
  const ownAreCandidates =
    own !== null &&
    (status === 'ambiguous'
      ? own.kind === 'twice' && same(own.first, offsets[0]) && same(own.second, offsets[1])
      : own.kind === 'none' && gap !== null && same(own.before, gap.offsetBefore) && same(own.after, gap.offsetAfter))
  const junction = recs.some(({ rec }) => rec.seg.territory?.position === 'inside') && !ownAreCandidates
  const reading = (rec: LineRecord): string =>
    rec.seg.territoryLegal && rec.seg.territory !== null
      ? rec.seg.territory.territory.legalTimeName
      : rec.e && policy === 'birthplaceLongitude'
        ? "the birthplace's mean time"
        : `the offset ${tz} gives`
  // <Zc>: what the zone's own clocks did at the wall time
  const ownClocks =
    own === null || own.kind === 'one'
      ? status === 'nonexistent'
        ? 'did not change then'
        : 'showed it once'
      : own.kind === 'twice'
        ? `showed it twice, at ${fmtOffset(own.first)} and then at ${fmtOffset(own.second)}`
        : `jumped from ${readingJump(own)}`
  let message: string
  if (status === 'nonexistent' && gap !== null) {
    if (junction) {
      const [a, b] = jumpEnds(gap)
      const recOf = (o: number): LineRecord => lineRecord(zone, sideOf(o), place, wall)
      message =
        `This local time did not occur on ${date} under the readings applied here (${reading(recOf(gap.offsetBefore))} ${fmtOffset(gap.offsetBefore)} until ${a}, ` +
        `then ${reading(recOf(gap.offsetAfter))} ${fmtOffset(gap.offsetAfter)} from ${b}); the clocks of ${tz} ${ownClocks}${territoryClocks(recs)}.`
    } else {
      message = `This local time did not occur in ${tz} on ${date} (clocks jumped from ${clockJump(gap)})`
    }
  } else if (junction) {
    message =
      `This local time occurred twice on ${date} under the readings applied here: ` +
      `${recs.map(({ c, rec }, n) => `${fmtOffset(c)} (${candidates[n]?.utcIso ?? ''}), ${reading(rec)}`).join(', or ')}; the clocks of ${tz} ${ownClocks}${territoryClocks(recs)}.`
  } else {
    message = `This local time occurred twice in ${tz} on ${date}: ${candidates.map((c) => `${fmtOffset(c.offsetMinutes)} (${c.utcIso})`).join(' or ')}`
  }
  const choiceNote: ChartWarning = {
    code: status === 'nonexistent' ? 'TIME_NONEXISTENT' : 'TIME_AMBIGUOUS',
    severity: 'warning',
    message,
    source: 'astro-core §4.3',
  }

  let chosen: number | null = null
  const choice = input.offsetChoice
  if (choice) {
    const match = offsets.find((o) => Math.abs(o - choice.offsetMinutes) <= OFFSET_MATCH_TOL)
    if (match === undefined) {
      throw new TimeError(
        'TIME_UNRESOLVED',
        `offsetChoice ${choice.offsetMinutes} is not one of the candidate offsets ${offsets.join(', ')}`,
      )
    }
    chosen = match
  } else if (settings.core.time.ambiguityResolution === 'earlier') {
    chosen = offsets[0] ?? null
  } else if (settings.core.time.ambiguityResolution === 'later') {
    chosen = offsets[offsets.length - 1] ?? null
  }

  const territory = chosen === null ? unresolvedTerritoryNote(recs, policy, wall, z) : null
  if (chosen !== null) {
    // LM-7: the chosen candidate's record on its own side. A substituted birthplace mean time is never labelled as an
    // IANA offset.
    const rec = lineRecord(zone, sideOf(chosen), place, wall)
    const source: OffsetSource = rec.seg.territoryLegal ? 'territoryLegal' : rec.e && policy === 'birthplaceLongitude' ? 'birthplaceLmt' : 'iana-choice'
    const others = otherCandidates(offsets, chosen)
    const warnings = [
      ...head(wall - chosen * MIN_MS, chosen, offsets),
      choiceNote,
      ...lineNotes(rec, chosen, policy, tz, india.length > 0, wall, others, z),
    ]
    return resolved(chosen, source, rec.e, candidates, gap, warnings, { zone: tz, zoneRules, meanTime: meanTimeOf(rec, policy) })
  }
  return {
    status,
    jdUt: null,
    jdTt: null,
    utcIso: null,
    offsetMinutes: null,
    offsetSource: null,
    deltaTSeconds: null,
    candidates,
    gap,
    zone: tz,
    lmtEra: false,
    // LM-7: an unresolved result has no meanTime and none of LM-8 items 1–4; it carries LM-10's unresolved note (fix
    // round 3). ZR-2 is judged at the earlier candidate, with its offers for the candidates (fix round 4).
    warnings: [...head(wall - (offsets[0] as number) * MIN_MS, null, offsets), choiceNote, ...(territory === null ? [] : [territory])],
    ...base,
    zoneRules,
  }
}

// ---------------------------------------------------------------------------------------------------
// astro-core §4.7 ZR-4: pinnedResolution
// ---------------------------------------------------------------------------------------------------

/** Codes of the unpinned resolution that survive the pin (ZR-4); they do not depend on how the offset was chosen. */
const PINNED_KEEPS: ReadonlySet<string> = new Set(['TIME_JULDAY_LEGACY', 'TIME_ETC_GMT_SIGN', 'TIME_LEGACY_ZONE_ID', 'TIME_INDIA_HISTORICAL'])

function validatePin(pin: PinnedResolution): void {
  const p = pin as unknown as Record<string, unknown> | null
  const ok =
    p !== null &&
    typeof p === 'object' &&
    typeof p['offsetMinutes'] === 'number' &&
    Number.isFinite(p['offsetMinutes']) &&
    Math.abs(p['offsetMinutes']) <= 1440 &&
    OFFSET_SOURCES.includes(p['offsetSource'] as OffsetSource) &&
    typeof p['tzdataVersion'] === 'string'
  if (!ok) {
    throw new TimeError(
      'INVALID_INPUT',
      'pinnedResolution needs a finite offsetMinutes within ±1440, a known offsetSource and a tzdataVersion string',
    )
  }
}

function resolvePinned(input: ChartInput, pin: PinnedResolution, settings: CalcSettings, checkCivilRange: boolean): TimeResolution {
  validatePin(pin)
  const { pinnedResolution: _pinned, ...withoutPin } = input
  // R0: the same input resolved with today's zone rules. A stale offsetChoice (one that no longer names a candidate)
  // is dropped; every other error is the input's own.
  let r0: TimeResolution
  try {
    r0 = resolveUnpinned(withoutPin, settings, checkCivilRange)
  } catch (err) {
    if (!(err instanceof TimeError) || err.code !== 'TIME_UNRESOLVED' || input.offsetChoice == null) throw err
    const { offsetChoice: _stale, ...withoutChoice } = withoutPin
    r0 = resolveUnpinned(withoutChoice, settings, checkCivilRange)
  }
  const conv = settings.core.time.jdConversion
  const wall = wallMs(input.dateTime)
  const c = candidate(wall, pin.offsetMinutes, conv)
  const r0ok = r0.status === 'ok' && r0.offsetMinutes !== null
  const warnings = [
    ...r0.warnings.filter((w) => PINNED_KEEPS.has(w.code)),
    ...historicalZoneNotice(input.place.tz, wall, wall - pin.offsetMinutes * MIN_MS, settings, pin.offsetMinutes, [pin.offsetMinutes]),
  ]
  return {
    status: 'ok',
    jdUt: c.jdUt,
    jdTt: c.jdTt,
    utcIso: c.utcIso,
    offsetMinutes: pin.offsetMinutes,
    offsetSource: pin.offsetSource,
    deltaTSeconds: (c.jdTt - c.jdUt) * 86400,
    candidates: [c],
    gap: null,
    zone: input.place.tz,
    lmtEra: pin.offsetSource === 'birthplaceLmt' || pin.offsetSource === 'iana-zoneLmt',
    tzdataVersion: pin.tzdataVersion,
    jdConversion: conv,
    historicalAlternatives: r0.historicalAlternatives,
    warnings,
    zoneRules: zoneRulesFor(input.place.tz),
    unpinned: {
      offsetMinutes: r0ok ? r0.offsetMinutes : null,
      offsetSource: r0ok ? r0.offsetSource : null,
      jdUt: r0ok ? r0.jdUt : null,
      drift: !r0ok || Math.abs((r0.offsetMinutes as number) - pin.offsetMinutes) > OFFSET_MATCH_TOL,
    },
  }
}

/** Narrowing helper: throws TimeError('TIME_UNRESOLVED') unless the resolution has a JD. */
export function requireResolved(
  r: TimeResolution,
): TimeResolution & { status: 'ok'; jdUt: number; jdTt: number; offsetMinutes: number; utcIso: string } {
  if (r.status !== 'ok' || r.jdUt === null || r.jdTt === null || r.offsetMinutes === null || r.utcIso === null) {
    throw new TimeError('TIME_UNRESOLVED', `Local time is ${r.status}; choose one of the offered UTC offsets`)
  }
  return r as TimeResolution & { status: 'ok'; jdUt: number; jdTt: number; offsetMinutes: number; utcIso: string }
}
