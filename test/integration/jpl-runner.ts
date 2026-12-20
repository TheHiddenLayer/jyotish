/**
 * App side of the independent JPL DE440 ephemeris check (astro-core §8 "Oracle procedure for positions", §2.6 IAE
 * rows, §2.5 Spica). Used by `scripts/jpl-ts.mjs` (via test/integration/jpl-de440.test.ts) for `oracle/jpl_check.py`,
 * and by the committed-fixture test in the same file.
 *
 * Everything is the APP's own path with default settings (Lahiri, mean nodes) and SE's own ΔT model (no
 * `withUserDeltaT`): planets come from `bodyPositions` (the function `computeChart` uses), the ayanamsa from
 * `trueAyanamsaUt` / `meanAyanamsaUt` / `ayanamsaTt`. `jd_tt = jd_ut + ΔT_app(jd_ut)` is the TT instant at which SE
 * evaluated these values, so the oracle evaluates DE440 at exactly that TT (astro-core §8: comparisons MUST use
 * identical JD_TT).
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { constants as C, fixstar2_ut } from 'sweph'
import type { AyanamsaMode, CalcSettings, SevenPlanetId } from '@shared/types'
import {
  ayanamsaTt,
  bodyPositions,
  fixedStarSiderealLongitude,
  initEphemeris,
  meanAyanamsaUt,
  sweDeltaTSeconds,
  swissEphemerisVersion,
  trueAyanamsaUt,
} from '@engine/ephemeris'
import { signedDiff } from '@engine/math'
import { DEFAULT_CALC_SETTINGS, mergeCalcSettings } from '@engine/settings'

export const EPHE_DIR = resolve('resources/ephe')

const S: CalcSettings = DEFAULT_CALC_SETTINGS
const TRUE_NODES: CalcSettings = mergeCalcSettings({ core: { nodes: { type: 'true' } } })
const TRUE_CITRA: CalcSettings = mergeCalcSettings({ core: { ayanamsa: { mode: 'TRUE_CITRA' } } })
const GEO0 = { lat: 0, lon: 0, elevation: 0 } // geocentric positions (topocentric off by default): geo is unused

export const SEVEN: readonly SevenPlanetId[] = ['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa']

export interface JplInstantIn {
  id: string
  jd_ut: number
}

export interface AyanamsaRowIn {
  id: string
  mode: AyanamsaMode
  /** JD in the time scale `scale` */
  jd: number
  scale: 'TT' | 'UT'
  kind: 'true' | 'mean'
}

export interface JplAppInstant {
  id: string
  jd_ut: number
  /** TT of every SE evaluation for this instant: jd_ut + ΔT_app(jd_ut). */
  jd_tt: number
  delta_t_s: number
  /** Lahiri (default) true and mean ayanamsa at jd_ut. */
  ayan_true: number
  ayan_mean: number
  /** App sidereal longitudes (default settings), plus the true node (nodes.type = true) and the mean node (default). */
  lon: Record<SevenPlanetId | 'Ra_true' | 'Ra_mean', number>
  /** fixstar2_ut('Spica') sidereal, Lahiri; and the TRUE_CITRA true ayanamsa / Spica sidereal. */
  spica_lahiri: number
  ayan_true_citra: number
  spica_true_citra: number
  /**
   * SE's light deflection of Spica by the Sun, degrees: its tropical apparent longitude less the same with
   * SEFLG_NOGDEFL. Under C1 the TRUE_CITRA ayanāṃśa leaves it out (astro-core §2.2.1), so an apparent Spica (DE440's,
   * and the app's sidereal one) stands at 180° plus it.
   */
  spica_deflection: number
}

export interface JplAppOutput {
  se_version: string
  instants: JplAppInstant[]
  ayanamsa: { id: string; value: number }[]
}

export function appInstant(c: JplInstantIn): JplAppInstant {
  const dtS = sweDeltaTSeconds(c.jd_ut)
  const b = bodyPositions(c.jd_ut, GEO0, S)
  const bt = bodyPositions(c.jd_ut, GEO0, TRUE_NODES)
  return {
    id: c.id,
    jd_ut: c.jd_ut,
    jd_tt: c.jd_ut + dtS / 86400,
    delta_t_s: dtS,
    ayan_true: trueAyanamsaUt(c.jd_ut, S),
    ayan_mean: meanAyanamsaUt(c.jd_ut, S),
    lon: {
      Su: b.Su.lon,
      Mo: b.Mo.lon,
      Ma: b.Ma.lon,
      Me: b.Me.lon,
      Ju: b.Ju.lon,
      Ve: b.Ve.lon,
      Sa: b.Sa.lon,
      Ra_true: bt.Ra.lon,
      Ra_mean: b.Ra.lon,
    },
    spica_lahiri: fixedStarSiderealLongitude('Spica', c.jd_ut, S),
    ayan_true_citra: trueAyanamsaUt(c.jd_ut, TRUE_CITRA),
    spica_true_citra: fixedStarSiderealLongitude('Spica', c.jd_ut, TRUE_CITRA),
    spica_deflection: signedDiff(spicaTropical(c.jd_ut, C.SEFLG_SWIEPH), spicaTropical(c.jd_ut, C.SEFLG_SWIEPH | C.SEFLG_NOGDEFL)),
  }
}

/** fixstar2_ut('Spica') tropical apparent longitude under `flags`. */
function spicaTropical(jdUt: number, flags: number): number {
  const r = fixstar2_ut('Spica', jdUt, flags)
  if (r.flag < 0) throw new Error(`fixstar2_ut(Spica): ${r.error}`)
  return (r.data as number[])[0]!
}

export function appAyanamsa(r: AyanamsaRowIn): number {
  const s = mergeCalcSettings({ core: { ayanamsa: { mode: r.mode } } })
  if (r.scale === 'TT') return ayanamsaTt(r.jd, s, r.kind)
  return r.kind === 'true' ? trueAyanamsaUt(r.jd, s) : meanAyanamsaUt(r.jd, s)
}

function isRecord(x: unknown): x is Record<string, unknown> {
  return typeof x === 'object' && x !== null && !Array.isArray(x)
}

function parseInput(text: string): { instants: JplInstantIn[]; ayanamsa: AyanamsaRowIn[] } {
  const raw: unknown = JSON.parse(text)
  if (!isRecord(raw) || !Array.isArray(raw['instants']) || !Array.isArray(raw['ayanamsa'])) {
    throw new Error('input must be { instants: [{id, jd_ut}], ayanamsa: [{id, mode, jd, scale, kind}] }')
  }
  const instants = raw['instants'].map((x: unknown, i: number): JplInstantIn => {
    if (!isRecord(x) || typeof x['id'] !== 'string' || typeof x['jd_ut'] !== 'number' || !Number.isFinite(x['jd_ut'])) {
      throw new Error(`instant #${i} is not { id: string, jd_ut: number }`)
    }
    return { id: x['id'], jd_ut: x['jd_ut'] }
  })
  const ayanamsa = raw['ayanamsa'].map((x: unknown, i: number): AyanamsaRowIn => {
    if (
      !isRecord(x) ||
      typeof x['id'] !== 'string' ||
      typeof x['mode'] !== 'string' ||
      typeof x['jd'] !== 'number' ||
      (x['scale'] !== 'TT' && x['scale'] !== 'UT') ||
      (x['kind'] !== 'true' && x['kind'] !== 'mean')
    ) {
      throw new Error(`ayanamsa row #${i} is not { id, mode, jd, scale: TT|UT, kind: true|mean }`)
    }
    // mergeCalcSettings validates the mode and throws SettingsError for an unknown one.
    return { id: x['id'], mode: x['mode'] as AyanamsaMode, jd: x['jd'], scale: x['scale'], kind: x['kind'] }
  })
  return { instants, ayanamsa }
}

export function runJplAppFile(inPath: string, outPath: string): JplAppOutput {
  initEphemeris(EPHE_DIR)
  const input = parseInput(readFileSync(inPath, 'utf8'))
  const out: JplAppOutput = {
    se_version: swissEphemerisVersion(),
    instants: input.instants.map(appInstant),
    ayanamsa: input.ayanamsa.map((r) => ({ id: r.id, value: appAyanamsa(r) })),
  }
  writeFileSync(outPath, JSON.stringify(out, null, 1))
  return out
}
