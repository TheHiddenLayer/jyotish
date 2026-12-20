/**
 * Whole-chart composition (docs/ARCHITECTURE.md "chart.ts"): `computeChart(input, settings): ChartResult`.
 *
 * This module adds no astrological rules of its own. It resolves the birth moment (`resolveChartTime`: the unknown-time
 * and time-input seams, then the civil time of astro-core §4), then feeds each engine module the quantities its spec
 * names, in dependency order:
 *
 *   time → ayanamsa, bodies, lagna (astro-core §2, §3, §5.1) → houses (§5.2–5.4) → combustion (§7.2)
 *   → dignity / aspects / yuddha (jaimini-misc §1–5, §12) → karakas, arudhas (§6, §7)
 *   → Vedic day → special lagnas, upagrahas (§8, §9) → vargas of every point (vargas §1.4)
 *   → tara, avasthas (§10, §11) → birth panchanga (panchanga §8) → dashas (dashas.md)
 *   → ashtakavarga (strength Part A) → shadbala / bhava bala (strength Part B)
 *   → the extension seams (plan C2), each given the one `ChartContext` and the base chart: the unknown-time record,
 *     natures, functional, yogas, bhāveśa, kuja, special points, argala, deeptadi, sensitivity, then the indeterminate
 *     keys (unknown-time UT-10.6). A seam that returns undefined has not landed; its optional `ChartResult` field stays
 *     absent.
 *   → warning de-duplication (unknown-time UT-10.3): exact duplicates are dropped, first occurrence kept.
 *
 * A trial chart (`opts.trialOffsetMs`, docs/spec/redesign/IC.md §10, BT6) is the same pipeline at the recorded instant
 * plus an offset in milliseconds (`trialTime`), with every other input as recorded.
 *
 * Deterministic: the result depends only on (input, settings, opts) and the ephemeris files. There are no clocks and no
 * randomness. Swiss Ephemeris global state is reset by every ephemeris call (astro-core §1.1).
 */
import type {
  BodyPosition,
  CalcSettings,
  ChartInput,
  CivilDate,
  ChartMeta,
  ChartRequestOpts,
  ChartResult,
  ChartWarning,
  GeoPosition,
  HousesResult,
  JdTt,
  JdUt,
  LagnaPosition,
  LocalDateTime,
  PlanetId,
  PointId,
  StarPlanetId,
  TimeResolution,
  VargaPointId,
  VedicDay,
} from '@shared/types'
import { PLANET_IDS, STAR_PLANET_IDS, TRIAL_OFFSET_MAX_MS } from '@shared/types'
import { computeAshtakavarga, type AshtakavargaSigns } from './ashtakavarga'
import { computeDashas, dashaCalendarZone, seDashaEphemeris } from './dasha'
import { computeAvasthas, computeDignity } from './dignity'
import {
  apparentMagnitude,
  ayanamsaValue,
  bodyPositions,
  combustion,
  computeHouses,
  lagnaPosition,
  siderealPosition,
  sunriseBefore,
  swissEphemerisVersion,
} from './ephemeris'
import {
  computeArudhas,
  computeKarakas,
  computeSpecialLagnas,
  computeUpagrahas,
  computeVargaArudhas,
  jaiminiSettingWarnings,
  karakaAlternates,
  taras,
} from './jaimini'
import { dateLineShift, placeGeo } from './math'
import { birthPanchanga, pakshaForDashas } from './panchanga'
import { assertCalcSettings } from './settings'
import { computeStrength } from './shadbala'
import { civilNoonOffset, effectiveOffsetFn, ianaZone, requireResolved, resolveTime, TimeError, tzdataVersion } from './time'
import { withBirthplaceClock } from './time/birthplaceClock'
import { isoOf, utcMsOfJdUt, wallPartsOfMs } from './time/civil'
import { computeVargas } from './vargas'
import { vedicDayAt } from './vedicDay'
import { chartArgala } from './argala'
import { chartBhavesha } from './bhavesha'
import { chartDeeptadi } from './deeptadi'
import { chartFunctional } from './functional'
import { chartKuja } from './kuja'
import { chartNatures } from './natures'
import { birthWallMs, chartSensitivity, jdAtMs, wallLabeller } from './sensitivity'
import { chartPoints } from './specialPoints'
import { resolveTimeInput } from './timeInput'
import { assertTimeKnownField, chartUnknownTime, resolveUnknownTime } from './unknownTime'
import { chartYogas } from './yogas'

/** Engine version reported in `ChartMeta.appVersion` when the caller does not supply the app version. */
export const ENGINE_VERSION = '0.2.0'

/** Request options (`ChartRequest.opts`, D36) plus the app version. */
export interface ComputeChartOptions extends ChartRequestOpts {
  /** App version for `ChartMeta.appVersion` (the main process passes `app.getVersion()`). */
  appVersion?: string
}

/** A resolved instant (astro-core §4.1 step 5) as `ChartResult.time` stores it. */
export type ResolvedTime = ChartResult['time']

/**
 * The chart before the extension seams run: every field that `computeChartAt` always computes. The seams read it and
 * never modify it; their results go into the optional `ChartResult` fields.
 */
export type BaseChart = Readonly<ChartResult>

/**
 * Everything the extension seams need (plan C2 item 3), built once per chart so that later packages never change
 * `chart.ts` signatures. `warnings` is the chart's own warning list: a seam appends to it in pipeline order.
 */
export interface ChartContext {
  input: ChartInput
  settings: CalcSettings
  /**
   * Request options with their defaults applied (D36: sensitivity defaults to true for the natal chart; it is forced
   * to false for an unknown birth time, unknown-time UT-10.2). `trialOffsetMs` is the trial chart's Δ, and 0 for the
   * recorded chart (IC §10.3).
   */
  opts: Required<ChartRequestOpts>
  time: ResolvedTime
  jdUt: JdUt
  jdTt: JdTt
  geo: GeoPosition
  bodies: Record<PlanetId, BodyPosition>
  lagna: LagnaPosition
  /** Sidereal D1 longitudes of the nine grahas. */
  lons: Record<PlanetId, number>
  /** `lons` plus the Lagna ('As'). */
  pointLons: Record<PointId, number>
  houses: HousesResult
  /** The Vedic day containing the birth (sunrise context and its flags, astro-core §6.2; `vedicDayAt`, W1 owner E5). */
  day: VedicDay
  warnings: ChartWarning[]
}

function invalid(message: string): TimeError {
  return new TimeError('INVALID_INPUT', message)
}

/** Structural checks that `resolveTime` does not already make (it validates dateTime, lat and lon). */
function checkInput(input: ChartInput): void {
  if (typeof input !== 'object' || input === null) throw invalid('chart input must be an object')
  if (typeof input.name !== 'string') throw invalid('input.name must be a string')
  const p = input.place
  if (typeof p !== 'object' || p === null) throw invalid('input.place must be an object')
  // astro-core §4.1 PL-3: a finite number of metres, or null when not known (read as 0 m).
  if (p.elevation !== null && !Number.isFinite(p.elevation)) throw invalid('input.place.elevation must be a finite number (metres) or null')
  if (typeof p.tz !== 'string') throw invalid('input.place.tz must be an IANA zone id string')
  assertTimeKnownField(input) // unknown-time UT-1
}

/**
 * The resolution of a chart input's birth moment: the one entry behind both `computeChart` and the `resolveTime` IPC
 * channel (src/main/engineHost.ts), so the two always agree (D35: every offset the renderer shows comes from here).
 * The first seam that answers wins:
 * 1. an unknown birth time (`timeKnown: false`) resolves to its working moment (`resolveUnknownTime`, E15);
 * 2. a time given other than as a clock reading (`timeMode: 'ishtakala'`) resolves to its instant (`resolveTimeInput`,
 *    E4c);
 * 3. a clock time (zone, fixedOffset, lmt) resolves through `resolveTime` (astro-core §4).
 * The seams return a `TimeResolution`, not a rewritten input, so an instant that is not a whole second (a sunrise, a
 * fraction of a vighaṭī) is carried exactly. `resolveUnknownTime` also refuses a `timeKnown` that is not a boolean
 * (unknown-time UT-1), so the IPC channel and `computeChart` agree on that too.
 * The seam's record then gets the birthplace clock by its presence rule (`withBirthplaceClock`,
 * src/engine/time/birthplaceClock.ts; astro-core §4.4 LM-10 "Which charts", SCOPE rulings 9, 11 and 13), the one
 * function `unknownTimeAlternatives` also calls, so the channel, the chart and the unknown-time alternatives carry the
 * same descriptor.
 */
export function resolveChartTime(input: ChartInput, settings: CalcSettings): TimeResolution {
  const time = resolveUnknownTime(input, settings) ?? resolveTimeInput(input, settings) ?? resolveTime(input, settings)
  return withBirthplaceClock(time, input, settings)
}

/**
 * spec astro-core §4: resolve the birth moment (`resolveChartTime`), then compute the whole chart. For an iṣṭakāla input
 * the chart is computed with `dateTime` replaced by the echo `time.ishtakala.wall` (unknown-time UT-10.1), so
 * `ChartResult.input.dateTime` is the birth's civil date and time. Throws
 * `TimeError('TIME_UNRESOLVED')` for an ambiguous or nonexistent local time without a valid `offsetChoice` (§4.3; never
 * resolved silently), `SettingsError` for invalid settings, and `EphemerisError` for ephemeris problems (§1.3).
 */
export function computeChart(input: ChartInput, settings: CalcSettings, opts: ComputeChartOptions = {}): ChartResult {
  assertCalcSettings(settings)
  checkInput(input)
  const time = requireResolved(resolveChartTime(input, settings))
  // unknown-time UT-10.1, astro-core §4.1.1 IK-8: an iṣṭakāla input's dateTime is a placeholder (IK-7: not read); the
  // chart's civil birth date and time are the echo of the resolved instant
  const chartInput = time.ishtakala === undefined ? input : { ...input, dateTime: { ...time.ishtakala.wall } }
  return computeChartAt(chartInput, { ...time, status: 'ok' }, settings, opts)
}

/**
 * unknown-time UT-10.7: the date-line shift of the birth's Vedic day, the k of the clock in force at the sunrise S that
 * began it (astro-core §6.4.3: the vāra is that sunrise's weekday; panchanga §15.14 reads k "at the sunrise, not at
 * t"). For an iṣṭakāla it is the k of IK-3, `dateLineShift(civilNoonOffset(vedicDayDate), λ)`. For a clock time in a
 * zone it is `dateLineShift(f(S), λ)`, f the birthplace clock (`effectiveOffsetFn`, astro-core §4.4). A fixed offset
 * and LMT keep one offset all along, and an instant in no Vedic day has no sunrise: both keep `geo`'s k (at t).
 * It differs from k at t only when the clock crossed the date line between S and t: Pacific/Apia 2011-12-31 03:00
 * (+14:00, k 1) lies in the Vedic day of Thursday 2011-12-29's sunrise on −10:00 (k 0; E4c-C1, C2).
 * A trial chart (IC §10.3) applies the same rules at `time.jdUt` = t + Δ. An iṣṭakāla's IK-3 k then holds only while
 * the trial instant lies in the birth's own Vedic day (the sunrise before it is the one before `recordedJdUt`); in
 * another day the vāra takes the clock at that day's sunrise, as the sensitivity vāra track does (`varaDayShift`).
 */
function vedicDayShift(input: ChartInput, time: ResolvedTime, settings: CalcSettings, geo: GeoPosition, recordedJdUt: JdUt): number {
  const kAtBirth = geo.dateLineShift ?? 0
  const lon = input.place.lon
  const kOfClockAt = (sunrise: JdUt): number => {
    const clock = effectiveOffsetFn(ianaZone(input.place.tz), lon, settings.core.time.lmtPolicy, input.place.lat)
    return dateLineShift(clock(utcMsOfJdUt(sunrise, settings.core.time.jdConversion)), lon)
  }
  if (time.ishtakala !== undefined) {
    const k = dateLineShift(civilNoonOffset(input.place, time.ishtakala.input.vedicDayDate, settings).minutes, lon)
    if (time.jdUt === recordedJdUt) return k
    const S = sunriseBefore(time.jdUt, geo, settings)
    return S === null || S === sunriseBefore(recordedJdUt, geo, settings) ? k : kOfClockAt(S)
  }
  if (input.timeMode !== 'zone') return kAtBirth
  const S = sunriseBefore(time.jdUt, geo, settings)
  return S === null ? kAtBirth : kOfClockAt(S)
}

/**
 * IC §10.1: the trial offset Δ of `opts.trialOffsetMs` (−0 read as 0), or null without one. A Δ that is not an
 * integer within ±TRIAL_OFFSET_MAX_MS, or one given without `sensitivity: false` or for an unknown birth time, is
 * INVALID_INPUT.
 */
function trialOffset(input: ChartInput, opts: ChartRequestOpts): number | null {
  const offset = opts.trialOffsetMs
  if (offset === undefined) return null
  if (!Number.isInteger(offset) || Math.abs(offset) > TRIAL_OFFSET_MAX_MS) {
    throw invalid(`opts.trialOffsetMs must be an integer number of milliseconds within ±${TRIAL_OFFSET_MAX_MS}`)
  }
  if (opts.sensitivity !== false) throw invalid('opts.trialOffsetMs needs opts.sensitivity: false')
  if (input.timeKnown === false) throw invalid('opts.trialOffsetMs needs a known birth time')
  return offset === 0 ? 0 : offset
}

/**
 * IC §10.2: the trial resolution R′, the recorded R with `jdUt`, `jdTt` and `utcIso` moved by `offsetMs` (`jdAtMs`, the
 * expression of every sensitivity grid instant; ΔT held at the recorded value). Every other field is R's.
 */
function trialTime(recorded: ResolvedTime, offsetMs: number): ResolvedTime {
  return {
    ...recorded,
    jdUt: jdAtMs(recorded.jdUt, offsetMs),
    jdTt: jdAtMs(recorded.jdTt, offsetMs),
    utcIso: recorded.utcIso === null ? null : isoOf(Date.parse(recorded.utcIso) + offsetMs),
  }
}

/**
 * IC §10.3: the civil date of a trial instant, the date of w′ = w0 + wall(Δ) − wall(0) (astro-core §1.4.7
 * `birthWallMs` and `wallLabeller` of the recorded resolution): the birth's wall time moved by Δ and by any change of
 * the birthplace clock in between. Without w0 it is the recorded date.
 */
function trialCivilDate(input: ChartInput, recorded: ResolvedTime, settings: CalcSettings, offsetMs: number): CivilDate {
  const w0 = birthWallMs(input, recorded, settings)
  const wall = wallLabeller(input, recorded, settings)
  const atOffset = wall(offsetMs)
  const atBirth = wall(0)
  if (w0 === null || atOffset === null || atBirth === null) return { year: input.dateTime.year, month: input.dateTime.month, day: input.dateTime.day }
  const { year, month, day } = wallPartsOfMs(w0 + atOffset - atBirth)
  return { year, month, day }
}

/**
 * Chart for an already-resolved instant. `computeChart` uses it after time resolution. The cross-check dump runner
 * uses it with a synthetic resolution, because its cases carry `jd_ut` directly (ARCHITECTURE "Cross-check canonical
 * dump": the time zone is already resolved). `input.dateTime` must be the civil date at the place: panchanga §8 uses
 * it only to report whether the vara differs from the civil weekday.
 * With `opts.trialOffsetMs` (IC §10) the chart is the trial chart of `recorded`: computed at R′ (`trialTime`), with the
 * Vedic day's k, the civil date and the daśā calendar zone as IC §10.3 states; `time` is R′ and `meta` echoes Δ.
 */
export function computeChartAt(input: ChartInput, recorded: ResolvedTime, settings: CalcSettings, opts: ComputeChartOptions = {}): ChartResult {
  assertCalcSettings(settings)
  checkInput(input)
  const trialMs = trialOffset(input, opts)
  const time = trialMs === null ? recorded : trialTime(recorded, trialMs)
  const jdUt: JdUt = time.jdUt
  const jdTt: JdTt = time.jdTt
  if (!Number.isFinite(jdUt) || !Number.isFinite(jdTt)) throw invalid('resolved time has no finite JD')
  // astro-core §6.2 Review log 10: the birth's civil date is the wall date at the resolved offset; its date-line shift
  // k_t is the civil date's (0 almost everywhere; +1 for Samoa, Kiribati Line Is., Tonga). The Vedic day and its vāra
  // take k of the clock at the sunrise that began that day (`dayGeo`, unknown-time UT-10.7). A trial keeps the
  // recorded offset, so `geo` is the recorded chart's (IC §10.3).
  const geo: GeoPosition = placeGeo(input.place, time.offsetMinutes === null ? 0 : dateLineShift(time.offsetMinutes, input.place.lon))
  const dayGeo: GeoPosition = { ...geo, dateLineShift: vedicDayShift(input, time, settings, geo, recorded.jdUt) }
  // Chart-level warnings: the time-resolution warnings first (astro-core §4), then each module's in pipeline order.
  const warnings: ChartWarning[] = [...time.warnings]

  // --- astro-core §2.1: topocentric charts must be labelled
  if (settings.core.positions.topocentric) {
    warnings.push({
      code: 'TOPOCENTRIC',
      severity: 'info',
      message: 'Topocentric positions (observer on the Earth surface), not the classical geocentric ones',
      source: 'astro-core §2.1',
    })
  }

  // --- astro-core §2.2, §2.3: ayanamsa (display choice never changes positions)
  const ayanamsa = ayanamsaValue(jdUt, settings)
  // --- astro-core §2, §3, §7.1, §7.3: the nine grahas (Ketu = Rahu + 180°)
  const bodies = bodyPositions(jdUt, geo, settings)
  // --- astro-core §5.1: sidereal Lagna and MC
  const lagna = lagnaPosition(jdUt, geo, settings)

  const lons = {} as Record<PlanetId, number>
  for (const p of PLANET_IDS) lons[p] = bodies[p].lon
  const pointLons = { As: lagna.lon, ...lons } as Record<PointId, number>

  // --- astro-core §5.2–5.4: whole-sign houses, bhava cusps, chalit
  const houses = computeHouses(jdUt, geo, settings, pointLons, warnings)

  // --- astro-core §7.2: combustion (strict <), consumed unchanged by dignity
  const comb = combustion(jdUt, geo, bodies, settings, warnings)

  // --- jaimini-misc §12 / BS 17.10: apparent magnitudes for the `brightness` yuddha rule (and its latitude tie-break)
  const magnitudes = {} as Record<StarPlanetId, number>
  for (const p of STAR_PLANET_IDS) magnitudes[p] = apparentMagnitude(jdUt, p)

  // --- jaimini-misc §1–5, §12: dignity, relationships, graha / rasi drishti, yuddha
  const dignity = computeDignity({ bodies, combustion: comb, magnitudes, settings, warnings })

  // --- jaimini-misc §6, §7: chara karakas (KARAKA_TIE warnings on a tie), arudha padas (D1)
  const karakas = computeKarakas(lons, settings, warnings)
  // IR-JA §4.2 (JA3): the other schemes' assignments, for a known birth time only (under an unknown time the ranking
  // is the working instant's, and no unknown-time key would mark an alternate that varies)
  if (input.timeKnown !== false) karakas.alternates = karakaAlternates(lons, settings)
  const arudhas = computeArudhas(lagna.lon, lons, settings)
  warnings.push(...jaiminiSettingWarnings(settings))

  // --- astro-core §6.2: the Vedic day containing the birth (the ChartContext seam; shared by special lagnas and upagrahas),
  // its vāra named on the clock in force at its sunrise (unknown-time UT-10.7)
  const day = vedicDayAt(jdUt, dayGeo, settings)
  // --- jaimini-misc §8: special lagnas; §9: upagrahas (time-based ones null when polar, with a warning)
  const specialLagnas = computeSpecialLagnas(jdUt, geo, settings, lons, lagna.lon, warnings, day)
  const upagrahas = computeUpagrahas(jdUt, geo, settings, lons.Su, warnings, day)

  // --- vargas §1.4: every point with a longitude is mapped (planets, lagna, upagrahas, special lagnas)
  const vargaPoints: Partial<Record<VargaPointId, number>> = { ...pointLons }
  const special: [VargaPointId, number | null][] = [
    ['HL', specialLagnas.hora],
    ['GL', specialLagnas.ghati],
    ['BL', specialLagnas.bhava],
    ['SL', specialLagnas.sree],
    ['PP', specialLagnas.pranapada],
    ['Md', upagrahas.mandi?.lon ?? null],
    ['Gk', upagrahas.gulika?.lon ?? null],
    ['Dh', upagrahas.dhuma],
    ['Vy', upagrahas.vyatipata],
    ['Pv', upagrahas.parivesha],
    ['IC', upagrahas.indrachapa],
    ['UK', upagrahas.upaketu],
    ['Kl', upagrahas.kaala?.lon ?? null],
    ['Mr', upagrahas.mrityu?.lon ?? null],
    ['Ap', upagrahas.ardhaprahara?.lon ?? null],
    ['Yg', upagrahas.yamaghantaka?.lon ?? null],
  ]
  for (const [code, lon] of special) if (lon !== null) vargaPoints[code] = lon
  // vargas §8 `bphsWithArudha` needs the D1 Arudha Lagna sign (jaimini-misc §7: A1)
  const vargas = computeVargas({ points: vargaPoints, settings, warnings, arudhaLagnaSign: arudhas.al })
  // --- jaimini-misc §7.4: the arudha padas of every charted varga (byVarga.D1 is the D1 set)
  arudhas.byVarga = computeVargaArudhas(arudhas, vargas, settings)

  // --- jaimini-misc §10.2 tara; §11 baladi / jagradadi avasthas
  const tara = taras(lons)
  const avasthas = computeAvasthas(lons, settings)

  // --- panchanga §8: the five limbs at the birth instant (vara from the sunrise before birth, §7, named on the clock at
  // that sunrise: `dayGeo` differs from `geo` only in its date-line shift, which birthPanchanga reads for the vara alone)
  const civilDate: CivilDate =
    trialMs === null ? { year: input.dateTime.year, month: input.dateTime.month, day: input.dateTime.day } : trialCivilDate(input, recorded, settings, trialMs)
  const panchanga = birthPanchanga(jdUt, dayGeo, settings, civilDate, warnings)

  // --- dashas.md: all four systems. Dasha-specific warnings stay in each DashaTree (display §9.6 shows them there).
  // The calendar zone (dashas §1.2.2) is read only under yearLength = calendarYear. A trial keeps the recorded zone
  // and moves the birth's UTC millisecond (`birthUtcMs`: the UTC instant whose wall reading under the offset used at
  // birth is the entered wall time, or the millisecond of `utcIso` when none was entered) by Δ (IC §10.3), never
  // re-deriving it from `utcIso′`.
  const recordedZone = dashaCalendarZone(input, recorded)
  const calendarZone = trialMs === null || recordedZone.birthUtcMs === undefined ? recordedZone : { ...recordedZone, birthUtcMs: recordedZone.birthUtcMs + trialMs }
  const dashas = computeDashas(
    {
      jdBirthUt: jdUt,
      lagnaLon: lagna.lon,
      lons,
      paksha: pakshaForDashas(panchanga),
      dayNight: panchanga.dayNight,
      calendarZone,
    },
    settings,
    seDashaEphemeris(settings, geo),
  )

  // --- strength Part A: ashtakavarga from D1 signs of Su..Sa, nodes and the Lagna
  const avSigns = { As: lagna.sign } as AshtakavargaSigns
  for (const p of PLANET_IDS) avSigns[p] = bodies[p].sign
  // IR-AV §3.5 (AV2): the śodhana trace for a known birth time only; the unknown-time state walk keeps no trace
  const ashtakavarga = computeAshtakavarga(avSigns, settings, warnings, { trace: input.timeKnown !== false })

  // --- strength Part B: shadbala, ishta/kashta, bhava bala (reuses the chart's bodies, Vedic day and yuddha; strength §D)
  const strength = computeStrength(jdUt, geo, settings, warnings, { jdTt, bodies, day, yuddha: dignity.yuddha })

  // --- astro-core §1.3: record the flag SE returned for the planets (always contains SEFLG_SWIEPH, checked there)
  const meta: ChartMeta = {
    appVersion: opts.appVersion ?? ENGINE_VERSION,
    sweVersion: swissEphemerisVersion(),
    tzdataVersion: tzdataVersion(),
    ephemerisFlag: siderealPosition(jdUt, 'Su', settings, geo).flag,
    topocentric: settings.core.positions.topocentric,
  }
  if (trialMs !== null) meta.trialOffsetMs = trialMs // IC §10.3: present exactly when given, 0 included

  const chart: ChartResult = {
    input,
    settings,
    time,
    meta,
    ayanamsa,
    bodies,
    lagna,
    houses,
    vargas,
    dignity,
    karakas,
    arudhas,
    specialLagnas,
    upagrahas,
    tara,
    avasthas,
    dashas,
    panchanga,
    ashtakavarga,
    strength,
    warnings,
  }
  const ctx: ChartContext = {
    input,
    settings,
    opts: { sensitivity: input.timeKnown === false ? false : (opts.sensitivity ?? true), trialOffsetMs: trialMs ?? 0 },
    time,
    jdUt,
    jdTt,
    geo,
    bodies,
    lagna,
    lons,
    pointLons,
    houses,
    day,
    warnings,
  }
  applySeams(ctx, chart)
  // unknown-time UT-10.3: in place, so every holder of the list sees the same entries
  const kept = dedupeWarnings(warnings)
  warnings.length = 0
  warnings.push(...kept)
  return chart
}

/** A JSON value with object keys sorted recursively (UT-10.3 canonical form). */
function sortedJson(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(sortedJson)
  if (v !== null && typeof v === 'object') {
    const o = v as Record<string, unknown>
    const out: Record<string, unknown> = {}
    for (const k of Object.keys(o).sort()) out[k] = sortedJson(o[k])
    return out
  }
  return v
}

/**
 * unknown-time UT-10.3: the list without every entry that equals an earlier one; order kept. Two warnings are equal
 * iff the JSON of `{code, severity, message, source, data}` with keys sorted recursively is the same string (absent
 * fields omitted; `data: {}` differs from no data). Warnings that share a code but differ otherwise are all kept.
 */
export function dedupeWarnings(warnings: readonly ChartWarning[]): ChartWarning[] {
  const seen = new Set<string>()
  const out: ChartWarning[] = []
  for (const w of warnings) {
    const canon: Record<string, unknown> = { code: w.code, severity: w.severity, message: w.message, source: w.source }
    if (w.data !== undefined) canon['data'] = w.data
    const key = JSON.stringify(sortedJson(canon))
    if (seen.has(key)) continue
    seen.add(key)
    out.push(w)
  }
  return out
}

/**
 * The extension seams in dependency order (natures feed functional, yogas, argala and deeptadi). Each result is set
 * only when the seam computed one, so a chart without them is unchanged (plan C2: behaviour-neutral).
 * unknown-time UT-10.6: the unknown-time record comes first, so that every later seam can read `chart.unknownTime`
 * (compatibility §4.6); the keys of the base chart and natures are read by the yogas seam (yogas §4: an item is
 * applicable when none of the facts it reads varies); the whole indeterminate list comes last, because it names the
 * seam fields that exist.
 */
function applySeams(ctx: ChartContext, chart: ChartResult): void {
  const unknown = chartUnknownTime(ctx)
  if (unknown !== undefined) chart.unknownTime = unknown.unknownTime
  const natures = chartNatures(ctx, chart)
  if (natures !== undefined) chart.natures = natures
  const functional = chartFunctional(ctx, chart)
  if (functional !== undefined) chart.functional = functional
  const yogas = chartYogas(ctx, chart, unknown?.varying(chart), unknown?.yogaWindow)
  if (yogas !== undefined) chart.yogas = yogas
  // IC §9: after the yogas (its exchanges name the parivartana items), with the unknown-time keys (R-N's Moon
  // reference)
  const bhavesha = chartBhavesha(ctx, chart, unknown?.varying(chart))
  if (bhavesha !== undefined) chart.bhavesha = bhavesha
  const kuja = chartKuja(ctx, chart)
  if (kuja !== undefined) chart.kuja = kuja
  const points = chartPoints(ctx, chart)
  if (points !== undefined) chart.points = points
  const argala = chartArgala(ctx, chart)
  if (argala !== undefined) chart.argala = argala
  const deeptadi = chartDeeptadi(ctx, chart)
  if (deeptadi !== undefined) chart.avasthas.deeptadi = deeptadi
  const sensitivity = chartSensitivity(ctx, chart)
  if (sensitivity !== undefined) chart.sensitivity = sensitivity
  if (unknown !== undefined) {
    chart.indeterminate = unknown.indeterminate(chart)
    unknown.candidateFacts(chart, chart.indeterminate) // UT-6.4
  }
}

// ---------------------------------------------------------------------------------------------------
// Instant-based entry point (cross-check harness)
// ---------------------------------------------------------------------------------------------------

/** Civil wall time at `jdUt + offsetMinutes` (proleptic Gregorian via Unix ms; seconds truncated). */
export function wallTimeAt(jdUt: JdUt, offsetMinutes: number): LocalDateTime {
  const ms = Math.floor((jdUt - 2440587.5) * 86400000 + offsetMinutes * 60000)
  const d = new Date(ms)
  return {
    year: d.getUTCFullYear(),
    month: d.getUTCMonth() + 1,
    day: d.getUTCDate(),
    hour: d.getUTCHours(),
    minute: d.getUTCMinutes(),
    second: d.getUTCSeconds(),
  }
}

/** Cross-check case (ARCHITECTURE "Cross-check canonical dump" input). */
export interface InstantCase {
  id: string
  jd_ut: number
  lat: number
  lon: number
  alt: number
  tz_offset_hours: number
}

/**
 * Chart for a case that carries `jd_ut` directly (time zone already resolved). jdTt = jdUt + ΔT, with ΔT from SE's
 * internal model (astro-core §4.1 step 3). The synthetic input uses timeMode `fixedOffset` with the case's offset, so
 * the civil date used by panchanga §8 is the wall date at that offset. `opts` go to `computeChartAt` (a trial chart of
 * the case: IC §12 item 3).
 */
export function computeChartForInstant(c: InstantCase, settings: CalcSettings, deltaTSeconds: (jdUt: number) => number, opts: ComputeChartOptions = {}): ChartResult {
  const offsetMinutes = c.tz_offset_hours * 60
  const dateTime = wallTimeAt(c.jd_ut, offsetMinutes)
  const input: ChartInput = {
    name: c.id,
    dateTime,
    place: { name: c.id, lat: c.lat, lon: c.lon, elevation: c.alt, tz: 'UTC' },
    timeMode: 'fixedOffset',
    fixedOffsetMinutes: offsetMinutes,
  }
  const dt = deltaTSeconds(c.jd_ut)
  const resolution: TimeResolution & { status: 'ok'; jdUt: number; jdTt: number } = {
    status: 'ok',
    jdUt: c.jd_ut,
    jdTt: c.jd_ut + dt / 86400,
    utcIso: null,
    offsetMinutes,
    offsetSource: 'fixedOffset',
    deltaTSeconds: dt,
    candidates: [],
    gap: null,
    zone: null,
    lmtEra: false,
    tzdataVersion: tzdataVersion(),
    jdConversion: settings.core.time.jdConversion,
    historicalAlternatives: [],
    warnings: [],
  }
  return computeChartAt(input, resolution, settings, opts)
}

