/**
 * TypeScript side of the compatibility §8.2 pair cross-check ("match-ext" runner). Reads a pair document
 * `{ pairs: [{ id, bride: <case>, groom: <case>, calc }] }` (oracle/variants/match-pairs.json, owned by +O) and returns
 * `[{ id, match: MatchResult } | { id, error }]` in pair order, the shape `python -I oracle/tools/match_pairs.py pairs`
 * writes, so `match_pairs.py compare` can diff the two files.
 *
 * Each partner is computed under the pair's `calc` patch (the engine's validating merge; an invalid patch makes the pair
 * an error) with the case's `delta_t` (days) fixed in SE by `withUserDeltaT`:
 * - a known birth time as the cross-check dump computes a case (test/integration/dump-runner.ts):
 *   `computeChartForInstant`, the case's `delta_t` returned as the chart's ΔT;
 * - `"timeKnown": false` through the app's path for an unknown birth time (§8.2): `computeChart` of the case's UT-12
 *   civil date (`caseWindow`) at its place on its fixed offset, `timeKnown: false`; `jd_ut` is read for nothing else.
 * The match is `computeMatch(bride, groom, settings)` under the same settings (§6).
 *
 * §8.3 gate leg (`runGateLeg`, called by scripts/dump-ts.mjs after the canonical dump): for a dump case file with at
 * least two plain cases (objects with a string id and no `dump_settings`), the MatchResults of every §8.2 pair and then
 * of one random pair per plain case, written to the dump's match sidecar (`x.json` -> `x.match.json`), which
 * oracle/compare.py compares with oracle/dump.py's.
 */
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import type { CalcSettings, ChartInput, ChartResult, DeepPartial, MatchResult } from '@shared/types'
import { computeChart, computeChartForInstant, type InstantCase } from '@engine/chart'
import { initEphemeris, withUserDeltaT } from '@engine/ephemeris'
import { computeMatch } from '@engine/matching'
import { DEFAULT_CALC_SETTINGS, mergeCalcSettings } from '@engine/settings'
import { caseWindow } from '@engine/unknownTime'

export const PAIRS_FILE = resolve('oracle/variants/match-pairs.json')

/** A §8.2 partner: a dump case with `delta_t`; `timeKnown: false` marks an unknown birth time (absent: known). */
type PairCase = InstantCase & { delta_t: number; timeKnown?: false }
export interface MatchPair {
  id: string
  bride: PairCase
  groom: PairCase
  calc: Record<string, unknown>
}
/** A pair whose partners are not checked yet: §8.3 builds its random pairs from a case file, not through `parsePairs`. */
export interface MatchPairInput {
  id: string
  bride: unknown
  groom: unknown
  calc: Record<string, unknown>
}
export type MatchPairEntry = { id: string; match: MatchResult } | { id: string; error: string }

const NUM_KEYS = ['jd_ut', 'lat', 'lon', 'alt', 'tz_offset_hours', 'delta_t'] as const
const isObject = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x)

function isCase(x: unknown): x is PairCase {
  return (
    isObject(x) &&
    typeof x['id'] === 'string' &&
    NUM_KEYS.every((k) => typeof x[k] === 'number' && Number.isFinite(x[k])) &&
    (!('timeKnown' in x) || x['timeKnown'] === false)
  )
}

/** Parses a §8.2 pair document; every partner must be a dump case with `delta_t`, every `calc` an object. */
export function parsePairs(text: string): MatchPair[] {
  const raw: unknown = JSON.parse(text)
  if (!isObject(raw) || !Array.isArray(raw['pairs'])) throw new Error('pair document must hold { pairs: [...] }')
  return raw['pairs'].map((p: unknown, i: number) => {
    if (!isObject(p) || typeof p['id'] !== 'string') throw new Error(`pair #${i} has no string id`)
    if (!isCase(p['bride']) || !isCase(p['groom'])) throw new Error(`pair ${p['id']}: bride and groom must be dump cases with delta_t (timeKnown false or absent)`)
    const calc = p['calc'] ?? {}
    if (!isObject(calc)) throw new Error(`pair ${p['id']}: calc must be an object`)
    return { id: p['id'], bride: p['bride'], groom: p['groom'], calc }
  })
}

/** §8.2: the app input of an unknown-time partner (its UT-12 civil date at its place, on its fixed offset). */
export function unknownTimeInput(c: PairCase, settings: CalcSettings): ChartInput {
  const d = caseWindow(c, settings).date
  return {
    name: c.id,
    dateTime: { year: d.year, month: d.month, day: d.day, hour: 12, minute: 0, second: 0 },
    place: { name: c.id, lat: c.lat, lon: c.lon, elevation: c.alt, tz: 'UTC' },
    timeMode: 'fixedOffset',
    fixedOffsetMinutes: c.tz_offset_hours * 60,
    timeKnown: false,
  }
}

function chartOf(c: PairCase, settings: CalcSettings): ChartResult {
  return withUserDeltaT(c.delta_t, () =>
    c.timeKnown === false ? computeChart(unknownTimeInput(c, settings), settings, { sensitivity: false }) : computeChartForInstant(c, settings, () => c.delta_t * 86400),
  )
}

/** The §8.2 MatchResult of one pair; a partner that is not a dump case with `delta_t` makes the pair an error. */
export function matchOfPair(p: MatchPairInput): MatchResult {
  const { bride, groom } = p
  if (!isCase(bride) || !isCase(groom)) throw new Error(`pair ${p.id}: bride and groom must be dump cases with delta_t (timeKnown false or absent)`)
  const settings = mergeCalcSettings(p.calc as DeepPartial<CalcSettings>, DEFAULT_CALC_SETTINGS)
  return computeMatch(chartOf(bride, settings), chartOf(groom, settings), settings)
}

export function matchPairs(pairs: readonly MatchPairInput[]): MatchPairEntry[] {
  initEphemeris(resolve('resources/ephe'))
  return pairs.map((p) => {
    try {
      return { id: p.id, match: matchOfPair(p) }
    } catch (e) {
      return { id: p.id, error: e instanceof Error ? `${e.name}: ${e.message}` : String(e) }
    }
  })
}

export function runMatchPairsFile(pairsPath: string, outPath: string): { pairs: number; errors: number } {
  const out = matchPairs(parsePairs(readFileSync(pairsPath, 'utf8')))
  writeFileSync(outPath, JSON.stringify(out, null, 1))
  return { pairs: out.length, errors: out.filter((e) => 'error' in e).length }
}

// ---------------------------------------------------------------------------------------------------
// §8.3 gate leg: the pair results in the cross-check pipeline
// ---------------------------------------------------------------------------------------------------

/** §8.3: the match sidecar of a dump output path (a final `.json` becomes `.match.json`, else `.match.json` is appended). */
export function matchSidecarPath(out: string): string {
  return out.endsWith('.json') ? `${out.slice(0, -'.json'.length)}.match.json` : `${out}.match.json`
}

type PlainCase = Record<string, unknown> & { id: string }

/** §8.3: the cases of a dump case file, in file order, that are objects with a string id and no `dump_settings`. */
export function plainCases(cases: readonly unknown[]): PlainCase[] {
  return cases.filter((c): c is PlainCase => isObject(c) && typeof c['id'] === 'string' && !('dump_settings' in c))
}

/**
 * §8.3 random pairs: with P = `plainCases(cases)` and n = |P| ≥ 2, pair k (k = 0 … n − 1) is
 * `{ id: 'XP:' + P[k].id + '+' + P[(k + 1) mod n].id, bride: P[k], groom: P[(k + 1) mod n], calc: {} }`; none when n < 2.
 */
export function randomPairs(cases: readonly unknown[]): MatchPairInput[] {
  const p = plainCases(cases)
  const n = p.length
  if (n < 2) return []
  return p.map((bride, k) => {
    const groom = p[(k + 1) % n] as PlainCase
    return { id: `XP:${bride.id}+${groom.id}`, bride, groom, calc: {} }
  })
}

/**
 * §8.3: the gate leg of a case file: every §8.2 pair, then `randomPairs(cases)`; empty when `randomPairs` is. Pair ids
 * are unique in a leg, because the comparison matches pairs by id: a case id may contain '+', so two different pairs
 * can build the same id ('a+b' with 'c', and 'a' with 'b+c', both give 'XP:a+b+c'). A leg whose ids repeat is refused
 * with an error naming the first repeated id.
 */
export function gatePairs(cases: readonly unknown[], pairsFile: string = PAIRS_FILE): MatchPairInput[] {
  const random = randomPairs(cases)
  if (random.length === 0) return []
  const leg = [...parsePairs(readFileSync(pairsFile, 'utf8')), ...random]
  const seen = new Set<string>()
  for (const p of leg) {
    if (seen.has(p.id)) throw new Error(`compatibility §8.3: pair id ${p.id} occurs more than once in the gate leg`)
    seen.add(p.id)
  }
  return leg
}

export interface GateLegReport {
  path: string
  pairs: number
  fromFile: number
  random: number
  errors: number
}

/**
 * §8.3: computes the gate leg of the case file at `casesPath` and writes it to the match sidecar of `outPath`. A sidecar
 * left there by an earlier run is removed first, so an empty leg (which writes nothing and returns null) and a leg that
 * `gatePairs` refuses (it throws) both leave none.
 */
export function runGateLeg(casesPath: string, outPath: string): GateLegReport | null {
  const path = matchSidecarPath(outPath)
  if (existsSync(path)) rmSync(path)
  const raw: unknown = JSON.parse(readFileSync(casesPath, 'utf8'))
  const cases = Array.isArray(raw) ? (raw as unknown[]) : []
  const pairs = gatePairs(cases)
  if (pairs.length === 0) return null
  const out = matchPairs(pairs)
  writeFileSync(path, JSON.stringify(out, null, 1))
  const random = randomPairs(cases).length
  return { path, pairs: out.length, fromFile: out.length - random, random, errors: out.filter((e) => 'error' in e).length }
}
