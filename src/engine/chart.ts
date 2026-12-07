/**
 * Whole-chart composition (docs/ARCHITECTURE.md "chart.ts"): `computeChart(input, settings): ChartResult`.
 *
 * This module adds no astrological rules of its own. It resolves the civil time (astro-core §4), then feeds each
 * engine module the quantities its spec names, in dependency order:
 *
 *   time → ayanamsa, bodies, lagna (astro-core §2, §3, §5.1) → houses (§5.2–5.4) → combustion (§7.2)
 *   → dignity / aspects / yuddha (jaimini-misc §1–5, §12) → karakas, arudhas (§6, §7)
 *   → Vedic day → special lagnas, upagrahas (§8, §9) → vargas of every point (vargas §1.4)
 *   → tara, avasthas (§10, §11) → birth panchanga (panchanga §8) → dashas (dashas.md)
 *   → ashtakavarga (strength Part A) → shadbala / bhava bala (strength Part B)
 *
 * Deterministic: the result depends only on (input, settings) and the ephemeris files. There are no clocks and no
 * randomness. Swiss Ephemeris global state is reset by every ephemeris call (astro-core §1.1).
 */
import type {
  CalcSettings,
  ChartInput,
  ChartMeta,
  ChartResult,
  ChartWarning,
  GeoPosition,
  JdTt,
  JdUt,
  LocalDateTime,
  PlanetId,
  PointId,
  StarPlanetId,
  TimeResolution,
  VargaPointId,
} from '@shared/types'
import { PLANET_IDS, STAR_PLANET_IDS } from '@shared/types'
import { computeAshtakavarga, type AshtakavargaSigns } from './ashtakavarga'
import { computeDashas, seDashaEphemeris } from './dasha'
import { computeAvasthas, computeDignity } from './dignity'
import {
  apparentMagnitude,
  ayanamsaValue,
  bodyPositions,
  boundaryWarnings,
  combustion,
  computeHouses,
  lagnaPosition,
  siderealPosition,
  swissEphemerisVersion,
} from './ephemeris'
import {
  computeArudhas,
  computeKarakas,
  computeSpecialLagnas,
  computeUpagrahas,
  jaiminiSettingWarnings,
  taras,
  vedicDayAt,
} from './jaimini'
import { dateLineShift } from './math'
import { birthPanchanga } from './panchanga'
import { assertCalcSettings } from './settings'
import { computeStrength } from './shadbala'
import { requireResolved, resolveTime, TimeError, tzdataVersion } from './time'
import { computeVargas } from './vargas'

/** Engine version reported in `ChartMeta.appVersion` when the caller does not supply the app version. */
export const ENGINE_VERSION = '0.1.0'

export interface ComputeChartOptions {
  /** App version for `ChartMeta.appVersion` (the main process passes `app.getVersion()`). */
  appVersion?: string
}

/** A resolved instant (astro-core §4.1 step 5) as `ChartResult.time` stores it. */
export type ResolvedTime = ChartResult['time']

function invalid(message: string): TimeError {
  return new TimeError('INVALID_INPUT', message)
}

/** Structural checks that `resolveTime` does not already make (it validates dateTime, lat and lon). */
function checkInput(input: ChartInput): void {
  if (typeof input !== 'object' || input === null) throw invalid('chart input must be an object')
  if (typeof input.name !== 'string') throw invalid('input.name must be a string')
  const p = input.place
  if (typeof p !== 'object' || p === null) throw invalid('input.place must be an object')
  if (!Number.isFinite(p.elevation)) throw invalid('input.place.elevation must be a finite number (metres)')
  if (typeof p.tz !== 'string') throw invalid('input.place.tz must be an IANA zone id string')
}

/**
 * spec astro-core §4: resolve the wall time, then compute the whole chart. Throws `TimeError('TIME_UNRESOLVED')` for
 * an ambiguous or nonexistent local time without a valid `offsetChoice` (§4.3; never resolved silently),
 * `SettingsError` for invalid settings, and `EphemerisError` for ephemeris problems (§1.3).
 */
export function computeChart(input: ChartInput, settings: CalcSettings, opts: ComputeChartOptions = {}): ChartResult {
  assertCalcSettings(settings)
  checkInput(input)
  const time = requireResolved(resolveTime(input, settings))
  return computeChartAt(input, { ...time, status: 'ok' }, settings, opts)
}

/**
 * Chart for an already-resolved instant. `computeChart` uses it after time resolution. The cross-check dump runner
 * uses it with a synthetic resolution, because its cases carry `jd_ut` directly (ARCHITECTURE "Cross-check canonical
 * dump": the time zone is already resolved). `input.dateTime` must be the civil date at the place: panchanga §8 uses
 * it only to report whether the vara differs from the civil weekday.
 */
export function computeChartAt(input: ChartInput, time: ResolvedTime, settings: CalcSettings, opts: ComputeChartOptions = {}): ChartResult {
  assertCalcSettings(settings)
  checkInput(input)
  const jdUt: JdUt = time.jdUt
  const jdTt: JdTt = time.jdTt
  if (!Number.isFinite(jdUt) || !Number.isFinite(jdTt)) throw invalid('resolved time has no finite JD')
  // astro-core §6.2 Review log 10: the birth's civil date is the wall date at the resolved offset; its date-line shift
  // labels the vara and the civil-date sunrise (0 almost everywhere; +1 for Samoa, Kiribati Line Is., Tonga).
  const geo: GeoPosition = {
    lat: input.place.lat,
    lon: input.place.lon,
    elevation: input.place.elevation,
    dateLineShift: time.offsetMinutes === null ? 0 : dateLineShift(time.offsetMinutes, input.place.lon),
  }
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

  // --- astro-core §1.4: Lagna / Moon near a sign or nakshatra boundary
  warnings.push(...boundaryWarnings({ As: lagna.lon, Mo: lons.Mo }, settings))

  // --- astro-core §5.2–5.4: whole-sign houses, bhava cusps, chalit
  const houses = computeHouses(jdUt, geo, settings, pointLons, warnings)

  // --- astro-core §7.2: combustion (strict <), consumed unchanged by dignity
  const comb = combustion(jdUt, geo, bodies, settings, warnings)

  // --- jaimini-misc §12 / BS 17.10: apparent magnitudes for the `brightness` yuddha rule (and its latitude tie-break)
  const magnitudes = {} as Record<StarPlanetId, number>
  for (const p of STAR_PLANET_IDS) magnitudes[p] = apparentMagnitude(jdUt, p)

  // --- jaimini-misc §1–5, §12: dignity, relationships, graha / rasi drishti, yuddha
  const dignity = computeDignity({ bodies, combustion: comb, magnitudes, settings, warnings })

  // --- jaimini-misc §6, §7: chara karakas, arudha padas (D1)
  const karakas = computeKarakas(lons, settings)
  const arudhas = computeArudhas(lagna.lon, lons, settings)
  warnings.push(...jaiminiSettingWarnings(settings))

  // --- astro-core §6.2: the Vedic day containing the birth (shared by special lagnas and upagrahas)
  const day = vedicDayAt(jdUt, geo, settings)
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

  // --- jaimini-misc §10.2 tara; §11 baladi / jagradadi avasthas
  const tara = taras(lons)
  const avasthas = computeAvasthas(lons, settings)

  // --- panchanga §8: the five limbs at the birth instant (vara from the sunrise before birth, §7)
  const civilDate = { year: input.dateTime.year, month: input.dateTime.month, day: input.dateTime.day }
  const panchanga = birthPanchanga(jdUt, geo, settings, civilDate, warnings)

  // --- dashas.md: all four systems. Dasha-specific warnings stay in each DashaTree (display §9.6 shows them there).
  const dashas = computeDashas(
    { jdBirthUt: jdUt, lagnaLon: lagna.lon, lons, paksha: panchanga.paksha, dayNight: panchanga.dayNight },
    settings,
    seDashaEphemeris(settings, geo),
  )

  // --- strength Part A: ashtakavarga from D1 signs of Su..Sa, nodes and the Lagna
  const avSigns = { As: lagna.sign } as AshtakavargaSigns
  for (const p of PLANET_IDS) avSigns[p] = bodies[p].sign
  const ashtakavarga = computeAshtakavarga(avSigns, settings, warnings)

  // --- strength Part B: shadbala, ishta/kashta, bhava bala (reuses the chart's bodies; strength §D)
  const strength = computeStrength(jdUt, geo, settings, warnings, { jdTt, bodies })

  // --- astro-core §1.3: record the flag SE returned for the planets (always contains SEFLG_SWIEPH, checked there)
  const meta: ChartMeta = {
    appVersion: opts.appVersion ?? ENGINE_VERSION,
    sweVersion: swissEphemerisVersion(),
    tzdataVersion: tzdataVersion(),
    ephemerisFlag: siderealPosition(jdUt, 'Su', settings, geo).flag,
    topocentric: settings.core.positions.topocentric,
  }

  return {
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
 * the civil date used by panchanga §8 is the wall date at that offset.
 */
export function computeChartForInstant(c: InstantCase, settings: CalcSettings, deltaTSeconds: (jdUt: number) => number): ChartResult {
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
  return computeChartAt(input, resolution, settings)
}

