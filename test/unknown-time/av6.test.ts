/**
 * AV6 (docs/spec/redesign/IR-AV.md §6, §10.5, §11): the per-contributor unknown-time keys `ashtakavarga.prastara.<C>`
 * and, under ruling C9 (§6.5), the per-cell keys `ashtakavarga.prastara.<P>.<C>.<s>`.
 * The §10.5 vectors (test/fixtures/external/IR-AV.json, derived with pyswisseph); soundness and completeness on 23
 * unknown-time charts (the six vector dates, the two other date-line slivers of E15 and 15 random ones, polar included)
 * against the prastāra columns of `computeAshtakavarga` at 30-s steps over the window; `As` listed exactly when the
 * Lagna takes two signs, always in a window longer than its longest stay in one sign (§6.3 item 2), and so on each
 * tzdata day §6.3 item 2 dates, whose window in the engine is checked against the length stated under both
 * `lmtPolicy` values, on the shorter LMT-era windows it names near the pole, and on the dates beside the 1844 date-line
 * jump at Asia/Manila, Guam, Palau and Kosrae (§6.4); §6.3 item 1's Moon caveat at U1; the record key
 * `ashtakavarga` listed iff some `ashtakavarga.*` key is, and a node's change of sign moving the record with no column
 * (§6.1); and §6.2's lemma by enumeration. The cells (§6.5): the vectors' cells, a cell listed iff its bindu takes both
 * values at the 30-s samples and iff §6.5's rule says so from the signs sampled, the per-contributor key as their
 * union, the Moon caveat at U1, and the tables' row sizes and run counts.
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import type { AvContributor, CalcSettings, ChartInput, ChartResult, PlanetId, SevenPlanetId, StrengthSettings } from '@shared/types'
import { PLANET_IDS, SEVEN_PLANET_IDS } from '@shared/types'
import { computeChart } from '@engine/index'
import { AV_CONTRIBUTORS, bavTable, computeAshtakavarga, type AshtakavargaSigns } from '@engine/ashtakavarga'
import { lagnaAndMc, siderealPosition } from '@engine/ephemeris'
import { placeGeo } from '@engine/math'
import { utcMsToJd } from '@engine/time/civil'
import { mulberry32, S, unknownInput, vector, ZONES, type FixturePlace } from './helpers'

interface Av6Vector {
  id: string
  input: { place: FixturePlace; date: string }
  /**
   * `graha`: §10.5's sign-change column (a change as `<graha> <from> → <to> at <hh:mm:ss.s> <zone>`).
   * `cells`: per contributor with a listed cell, per target, the listed sign indices (§10.5: computed from strength
   * §A1's table by §6.5's rule).
   */
  expected: { listed: AvContributor[]; graha: string; lagnaSigns?: number[]; cells: Partial<Record<AvContributor, Record<SevenPlanetId, number[]>>> }
}
const VECTORS = (JSON.parse(readFileSync(resolve('test/fixtures/external/IR-AV.json'), 'utf8')) as { vectors: { id: string }[] }).vectors.filter((v) =>
  v.id.startsWith('AV6-'),
) as Av6Vector[]

const KEY = 'ashtakavarga.prastara.'
/** §6.3 item 2: the Lagna's longest stay in one sidereal sign at any latitude, in days (13.80 h at 84.09°, rounded up). */
const LONGEST_STAY_DAYS = 13.81 / 24
/** UT-5's root tolerance (panchanga §9.1), 10 ms in days. */
const TEN_MS_DAYS = 0.01 / 86400
const chartOf = (input: ChartInput, s: CalcSettings = S()): ChartResult => computeChart(input, s, { sensitivity: false })
/** The contributors whose `ashtakavarga.prastara.<C>` key the chart lists, in CONTRIB order. */
const listed = (c: ChartResult): AvContributor[] => AV_CONTRIBUTORS.filter((C) => (c.indeterminate ?? []).includes(`${KEY}${C}`))
/** §6.5's spelling of a cell key: target, contributor, sign index without padding. */
const CELL = /^ashtakavarga\.prastara\.(Su|Mo|Ma|Me|Ju|Ve|Sa)\.(Su|Mo|Ma|Me|Ju|Ve|Sa|As)\.([0-9]|1[01])$/
/** The cell keys `ashtakavarga.prastara.<T>.<C>.<s>` the chart lists, sorted. */
const cellKeys = (c: ChartResult): string[] => (c.indeterminate ?? []).filter((k) => CELL.test(k)).sort()
const cellKey = (T: SevenPlanetId, C: AvContributor, s: number): string => `${KEY}${T}.${C}.${s}`
/** The contributor a cell key names. */
const cellOf = (k: string): string => k.split('.')[3] as string
/** §6.1's spelling of a contributor's key. */
const CONTRIB_KEY = /^ashtakavarga\.prastara\.(Su|Mo|Ma|Me|Ju|Ve|Sa|As)$/

/** The D1 signs of the nine grahas and the Lagna at instant t (the chart's settings, geocentric, the birthplace's Lagna). */
function signsAt(c: ChartResult, t: number): AshtakavargaSigns {
  const out = {} as AshtakavargaSigns
  for (const p of PLANET_IDS) out[p] = Math.floor(siderealPosition(t, p, c.settings, null).lon / 30) % 12
  out.As = Math.floor(lagnaAndMc(t, placeGeo(c.input.place), c.settings).lagna / 30) % 12
  return out
}

/** The window sampled at 30-s steps from U0, and U1 − 1e-9 d. */
function samples(c: ChartResult): number[] {
  const w = c.unknownTime?.window
  if (w === undefined) throw new Error('no window')
  const out: number[] = []
  for (let k = 0; w.start + (k * 30) / 86400 < w.end; k++) out.push(w.start + (k * 30) / 86400)
  out.push(w.end - 1e-9)
  return out
}

/**
 * Per contributor, the distinct 7 × 12 columns `[P[T][C] for T in SEVEN]` over the samples (by their JSON) and the signs
 * each took; and the distinct (Rāhu, Ketu) sign pairs.
 */
function walk(c: ChartResult): { columns: Record<AvContributor, Map<string, readonly (readonly number[])[]>>; signs: Record<AvContributor, Set<number>>; nodes: Set<string> } {
  const columns = Object.fromEntries(AV_CONTRIBUTORS.map((C) => [C, new Map<string, readonly (readonly number[])[]>()])) as Record<
    AvContributor,
    Map<string, readonly (readonly number[])[]>
  >
  const signs = Object.fromEntries(AV_CONTRIBUTORS.map((C) => [C, new Set<number>()])) as Record<AvContributor, Set<number>>
  const nodes = new Set<string>()
  const seen = new Set<string>()
  for (const t of samples(c)) {
    const s = signsAt(c, t)
    for (const C of AV_CONTRIBUTORS) signs[C].add(s[C])
    nodes.add(`${s.Ra} ${s.Ke}`)
    const key = JSON.stringify(s)
    if (seen.has(key)) continue
    seen.add(key)
    const av = computeAshtakavarga(s, c.settings)
    for (const C of AV_CONTRIBUTORS) {
      const column = SEVEN_PLANET_IDS.map((T) => av.prastara[T][C])
      columns[C].set(JSON.stringify(column), column)
    }
  }
  return { columns, signs, nodes }
}

/** The cells whose bindu takes both values among the sampled columns, as keys, sorted. */
function movedCells(columns: Record<AvContributor, Map<string, readonly (readonly number[])[]>>): string[] {
  const out: string[] = []
  for (const C of AV_CONTRIBUTORS) {
    const cols = [...columns[C].values()]
    SEVEN_PLANET_IDS.forEach((T, i) => {
      for (let s = 0; s < 12; s++) if (new Set(cols.map((col) => col[i]?.[s])).size > 1) out.push(cellKey(T, C, s))
    })
  }
  return out.sort()
}

/**
 * §6.5's rule from the signs alone: the cell (T, C, s) is listed iff the houses ((s − σ) mod 12) + 1, σ in the signs C
 * takes, fall both in and outside H[T][C] (the chart's `bavVariant`), as keys, sorted.
 */
function byRule(c: ChartResult, signs: Record<AvContributor, Set<number>>): string[] {
  const t = bavTable(c.settings.strength.ashtakavarga.bavVariant)
  const out: string[] = []
  for (const C of AV_CONTRIBUTORS) {
    for (const T of SEVEN_PLANET_IDS) {
      for (let s = 0; s < 12; s++) if (new Set([...signs[C]].map((g) => t[T][C].includes(((s - g + 12) % 12) + 1))).size > 1) out.push(cellKey(T, C, s))
    }
  }
  return out.sort()
}

/** The `ashtakavarga` record key and every `ashtakavarga.*` key the chart lists. */
const family = (c: ChartResult): string[] => (c.indeterminate ?? []).filter((k) => k === 'ashtakavarga' || k.startsWith('ashtakavarga.'))

/** The 23 unknown-time charts of §11: the six vector dates, the E15-V25 and V26 slivers, 11 random dates at the UT test zones and 4 polar ones. */
const POLAR: readonly FixturePlace[] = [
  { lat: 69.6492, lon: 18.9553, elevation: 10, tz: 'Europe/Oslo' },
  { lat: 78.2232, lon: 15.6267, elevation: 10, tz: 'Europe/Oslo' },
  { lat: 71.2906, lon: -156.7886, elevation: 5, tz: 'America/Anchorage' },
  { lat: -77.8419, lon: 166.6863, elevation: 10, tz: 'Pacific/Auckland' },
]
const CASES: readonly { label: string; input: ChartInput }[] = (() => {
  const r = mulberry32(6_2_0_2_6)
  const date = (): string => {
    const y = 1900 + Math.floor(r() * 200)
    const m = 1 + Math.floor(r() * 12)
    const d = 1 + Math.floor(r() * 28)
    return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`
  }
  const out = VECTORS.map((v) => ({ label: v.id, input: unknownInput(v.input.place, v.input.date, v.id) }))
  for (const id of ['E15-V25', 'E15-V26']) {
    const e = vector(id)
    if (e.input.place === undefined || e.input.date === undefined) throw new Error(`${id}: no place or date`)
    out.push({ label: `${id} sliver`, input: unknownInput(e.input.place, e.input.date, id) })
  }
  for (let i = 0; i < 11; i++) {
    const [tz, lat, lon] = ZONES[Math.floor(r() * ZONES.length)] as [string, number, number]
    const d = date()
    out.push({ label: `${tz} ${d}`, input: unknownInput({ lat, lon, elevation: 0, tz }, d, `random ${i}`) })
  }
  for (const p of POLAR) {
    const d = date()
    out.push({ label: `polar ${p.lat} ${d}`, input: unknownInput(p, d, `polar ${p.lat}`) })
  }
  return out
})()

describe('AV6 vectors (IR-AV §10.5)', () => {
  it.each(VECTORS.map((v) => [v.id, v] as const))('%s: the listed contributors', (_id, v) => {
    const c = chartOf(unknownInput(v.input.place, v.input.date, v.id))
    expect(listed(c).sort()).toEqual([...v.expected.listed].sort())
    // the record key is listed iff some ashtakavarga.* key is (§6.1)
    const keys = family(c)
    expect(keys.includes('ashtakavarga')).toBe(keys.some((k) => k.startsWith('ashtakavarga.')))
    if (v.expected.lagnaSigns !== undefined) expect([...walk(c).signs.As].sort((a, b) => a - b)).toEqual(v.expected.lagnaSigns)
  })

  it.each(VECTORS.map((v) => [v.id, v] as const))('%s: the listed cells (§6.5, ruling C9), and each contributor key their union', (_id, v) => {
    const c = chartOf(unknownInput(v.input.place, v.input.date, v.id))
    const want: string[] = []
    for (const [C, rows] of Object.entries(v.expected.cells) as [AvContributor, Record<SevenPlanetId, number[]>][]) {
      for (const T of SEVEN_PLANET_IDS) for (const s of rows[T]) want.push(cellKey(T, C, s))
    }
    const cells = cellKeys(c)
    expect(cells).toEqual(want.sort())
    expect(listed(c)).toEqual(AV_CONTRIBUTORS.filter((C) => cells.some((k) => cellOf(k) === C)))
    for (const k of (c.indeterminate ?? []).filter((x) => x.startsWith(KEY))) expect(CELL.test(k) || CONTRIB_KEY.test(k), k).toBe(true)
  })

  it('§10.5 counts: listed cells, and fixed cells with a point all day, per contributor', () => {
    const chart = (id: string): ChartResult => {
      const v = VECTORS.find((x) => x.id === id) as Av6Vector
      return chartOf(unknownInput(v.input.place, v.input.date, v.id))
    }
    /** [cells listed, cells fixed, fixed cells holding a point all day] of contributor C (a fixed cell's value is the chart's own). */
    const counts = (c: ChartResult, C: AvContributor): [number, number, number] => {
      const cells = new Set(cellKeys(c))
      const on = cellKeys(c).filter((k) => cellOf(k) === C).length
      const points = SEVEN_PLANET_IDS.reduce((n, T) => n + c.ashtakavarga.prastara[T][C].filter((b, s) => b === 1 && !cells.has(cellKey(T, C, s))).length, 0)
      return [on, 84 - on, points]
    }
    const chn16 = chart('AV6-CHN16')
    expect([counts(chn16, 'Mo'), counts(chn16, 'As')[0]]).toEqual([[50, 34, 12], 84])
    const chn15 = chart('AV6-CHN15')
    expect([counts(chn15, 'Sa'), counts(chn15, 'As')[0]]).toEqual([[40, 44, 22], 84])
    for (const id of ['AV6-DEL', 'AV6-TRO']) expect([counts(chart(id), 'Mo'), counts(chart(id), 'As')[0]], id).toEqual([[50, 34, 12], 84])
    expect(cellKeys(chart('AV6-REF')).length).toBe(84)
    expect(cellKeys(chart('AV6-GUAM'))).toEqual([])
    // §6.5 item 1's example: Dhanu is the 11th house from Aq and the 10th from Pi, both in H[Su][Mo] = {3, 6, 10, 11}, so
    // the Moon's bindu in the Sun's prastāra in Dhanu is a point at every sample and its key is not listed
    expect(cellKeys(chn16)).not.toContain(`${KEY}Su.Mo.8`)
    expect([...walk(chn16).columns.Mo.values()].map((col) => col[0]?.[8])).toEqual([1, 1])
  })

  // §10.5 prints each sign change as a civil time, UTC plus the zone's offset, rounded to 0.1 s. Through the engine's own
  // conversion (`utcToJd`, astro-core §4.1: civil UTC to UT1) the graha is in its old sign 50 ms before the printed time
  // and in its new sign 50 ms after it. The UT1 Julian date read as a clock is later by SE's UT1 − UTC (0.125 s to
  // 0.467 s on these dates), so a time printed that way fails here.
  const CHANGE = /^(Sun|Moon|Mars|Mercury|Jupiter|Venus|Saturn) (\w\w) → (\w\w) at (\d\d):(\d\d):(\d\d\.\d) (IST|CEST)\b/
  const GRAHA: Record<string, SevenPlanetId> = { Sun: 'Su', Moon: 'Mo', Mars: 'Ma', Mercury: 'Me', Jupiter: 'Ju', Venus: 'Ve', Saturn: 'Sa' }
  const SIGNS = ['Ar', 'Ta', 'Ge', 'Cn', 'Le', 'Vi', 'Li', 'Sc', 'Sg', 'Cp', 'Aq', 'Pi']
  /** The zones §10.5 names, as minutes east of UTC on its dates. */
  const OFFSET_MIN: Record<string, number> = { IST: 330, CEST: 120 }
  const changes = VECTORS.filter((v) => CHANGE.test(v.expected.graha))
  it('§10.5 prints a sign change for four vectors', () => {
    expect(changes.map((v) => v.id)).toEqual(['AV6-CHN15', 'AV6-CHN16', 'AV6-DEL', 'AV6-TRO'])
  })
  it.each(changes.map((v) => [v.id, v] as const))('%s: the printed sign change is the civil time, rounded to 0.1 s', (_id, v) => {
    const [, name, from, to, hh, mm, ss, zone] = CHANGE.exec(v.expected.graha) as RegExpExecArray
    const [y, mo, d] = v.input.date.split('-').map(Number) as [number, number, number]
    const utcMs = Date.UTC(y, mo - 1, d, Number(hh), Number(mm)) + Math.round(Number(ss) * 1000) - (OFFSET_MIN[zone as string] as number) * 60_000
    const s = S()
    expect(s.core.time.jdConversion).toBe('utcToJd')
    const sign = (ms: number): string => SIGNS[Math.floor(siderealPosition(utcMsToJd(ms, s.core.time.jdConversion).jdUt, GRAHA[name as string] as SevenPlanetId, s, null).lon / 30) % 12] as string
    expect([sign(utcMs - 50), sign(utcMs + 50)]).toEqual([from, to])
  })

  it('AV6-GUAM: a 2-s date-line sliver lists no ashtakavarga key at all', () => {
    const v = VECTORS.find((x) => x.id === 'AV6-GUAM') as Av6Vector
    const c = chartOf(unknownInput(v.input.place, v.input.date, v.id))
    const w = c.unknownTime?.window
    expect(w === undefined ? null : Math.round((w.end - w.start) * 86400)).toBe(2)
    expect(family(c)).toEqual([])
    expect(walk(c).nodes.size).toBe(1)
    expect(c.indeterminate ?? []).toContain('lagna')
  })

  it('six vectors, and a known birth time lists no prastāra key', () => {
    expect(VECTORS.map((v) => v.id)).toEqual(['AV6-REF', 'AV6-CHN15', 'AV6-CHN16', 'AV6-DEL', 'AV6-TRO', 'AV6-GUAM'])
    const v = VECTORS[0] as Av6Vector
    const known = { ...unknownInput(v.input.place, v.input.date), timeKnown: true }
    expect((chartOf(known).indeterminate ?? []).filter((k) => k.startsWith(KEY))).toEqual([])
  })
})

/** The window's length U1 − U0 in hours, to 0.01 h. */
function windowHours(c: ChartResult): number {
  const w = c.unknownTime?.window
  if (w === undefined) throw new Error('no window')
  return Math.round((w.end - w.start) * 24 * 100) / 100
}

describe("IR-AV §6.3 item 2: the days it dates, in the engine's windows (the tzdata days under both LMT policies)", () => {
  // [zone, its zone.tab coordinates, the date, the window in hours (U1 − U0, to 0.01 h) under the default
  // 'birthplaceLongitude', and under 'zoneLmt']. The policies differ only on the days that end a '-00' line (Macquarie
  // 1899, Casey 1969, Davis 1957, Vostok 1957, Mawson 1954): there the default reads the birthplace mean time 4λ before
  // the line's end, and 'zoneLmt' the line's offset 0 (astro-core §4.4 LM-3 step 4, LM-5). The 'zoneLmt' lengths are
  // tzdata's, the same as Python zoneinfo's (§6.3 item 2).
  const DAYS: readonly (readonly [string, number, number, string, number, number])[] = [
    ['Antarctica/Macquarie', -54.5, 158.95, '1899-11-01', 24.6, 14],
    ['Antarctica/Macquarie', -54.5, 158.95, '1948-03-25', 14, 14],
    ['Antarctica/Casey', -66.2833, 110.5167, '1969-01-01', 23.37, 16],
    ['Antarctica/Casey', -66.2833, 110.5167, '2009-10-18', 21, 21],
    ['Antarctica/Casey', -66.2833, 110.5167, '2011-10-28', 21, 21],
    ['Antarctica/Casey', -66.2833, 110.5167, '2016-10-22', 21, 21],
    ['Antarctica/Casey', -66.2833, 110.5167, '2018-10-07', 21, 21],
    ['Antarctica/Casey', -66.2833, 110.5167, '2019-10-04', 21, 21],
    ['Antarctica/Casey', -66.2833, 110.5167, '2020-10-04', 21, 21],
    ['Antarctica/Casey', -66.2833, 110.5167, '2021-10-03', 21, 21],
    ['Antarctica/Casey', -66.2833, 110.5167, '2022-10-02', 21, 21],
    ['Antarctica/Casey', -66.2833, 110.5167, '2010-03-05', 27, 27],
    ['Antarctica/Casey', -66.2833, 110.5167, '2023-03-09', 27, 27],
    ['Antarctica/Davis', -68.5833, 77.9667, '1957-01-13', 22.2, 17],
    ['Antarctica/Davis', -68.5833, 77.9667, '1969-02-01', 17, 17],
    ['Antarctica/Vostok', -78.4, 106.9, '1957-12-16', 24.13, 17],
    ['Antarctica/Vostok', -78.4, 106.9, '1994-11-01', 17, 17],
    ['Antarctica/Mawson', -67.6, 62.8833, '1954-02-13', 22.19, 18],
    ['America/Danmarkshavn', 76.7667, -18.6667, '1996-01-01', 21, 21],
    ['Asia/Ust-Nera', 64.5603, 143.2267, '1981-04-01', 21, 21],
    ['Asia/Yangon', 16.7833, 96.1667, '1942-05-01', 21.5, 21.5],
    ['Indian/Cocos', -12.1667, 96.9167, '1942-05-01', 21.5, 21.5],
    ['Pacific/Nauru', -0.5167, 166.9167, '1945-09-08', 21.5, 21.5],
    ['Antarctica/Troll', -72.0114, 2.535, '2024-03-31', 22, 22],
    ['Antarctica/Troll', -72.0114, 2.535, '2024-10-27', 26, 26],
    ['America/St_Johns', 47.5667, -52.7167, '1988-04-03', 22, 22],
    ['America/St_Johns', 47.5667, -52.7167, '1988-10-30', 26, 26],
  ]
  it.each(DAYS)('%s %s %s %s: the window lasts %s h (zoneLmt %s h), longer than the longest stay, and As is listed', (tz, lat, lon, date, bLon, zLmt) => {
    const input = unknownInput({ lat, lon, elevation: 0, tz }, date, `${tz} ${date}`)
    for (const [lmtPolicy, hours] of [['birthplaceLongitude', bLon], ['zoneLmt', zLmt]] as const) {
      const c = chartOf(input, S({ core: { time: { lmtPolicy } } }))
      expect(windowHours(c), lmtPolicy).toBe(hours)
      expect(hours / 24, lmtPolicy).toBeGreaterThan(LONGEST_STAY_DAYS)
      expect(listed(c), lmtPolicy).toContain('As')
    }
  })

  // §6.3 item 2: an LMT-era window under the default, at a birthplace west of its zone's meridian. New Zealand's LMT
  // (+11:39:04) ends at 1868-11-01 12:20:56 UT, when the clock goes to +11:30. At lon 0 the birthplace mean time is UT,
  // so the clock reads 1868-11-01 from 00:00 UT, reaches noon, and jumps to 23:50:56: the date ends at 12:30 UT. At lon
  // 10 the window starts 40 min earlier. Both windows are shorter than 13.8 h, the Lagna's longest stay at any latitude
  // (at 84.09° its stay itself is 13.80 h), and the Lagna still takes two signs in each (a flip falls inside), so As is
  // listed. Under 'zoneLmt' the day is 24.15 h.
  const LMT_ERA: readonly (readonly [number, number, number])[] = [
    [-89.99, 0, 12.5],
    [-84.09, 10, 13.17],
  ]
  it.each(LMT_ERA)('Antarctica/South_Pole (%s, %s) 1868-11-01: a %s-h window under the default, As listed iff the Lagna takes two signs', (lat, lon, hours) => {
    const input = unknownInput({ lat, lon, elevation: 0, tz: 'Antarctica/South_Pole' }, '1868-11-01', 'South_Pole 1868')
    const c = chartOf(input)
    expect(windowHours(c)).toBe(hours)
    expect(hours / 24).toBeLessThan(LONGEST_STAY_DAYS)
    expect(walk(c).signs.As.size).toBeGreaterThan(1)
    expect(listed(c)).toContain('As')
    expect(windowHours(chartOf(input, S({ core: { time: { lmtPolicy: 'zoneLmt' } } })))).toBe(24.15)
  })
  // §6.3 item 2, §6.4: the date-line change of Asia/Manila under the default, west of the zone's meridian (120°58′ E).
  // TZDB's −15:56:08 LMT line ends at 1844-12-31T15:56:08Z; LM-4 reads 4λ − 24 h before it and 4λ after it for λ in
  // (−59.03°, 120.97°), so the clock jumps a whole day at 15:56:08 + 4λ. 1844-12-31 runs from the jump to 24:00:
  // 8:03:52 − 4λ, minutes near the meridian (E15-V25: 712 s at 118° E), 1 h 23 min 52 s at 100° E, 8.06 h at lon 0 and
  // 11.93 h at lon −58. 1844-12-30 runs from 00:00 to the jump: 15:56:08 + 4λ, 12.07 h at lon −58. West of −59.03°
  // LM-4 reads 4λ before the change and 4λ + 24 h after it: the clock leaves 1844-12-31 before its noon (UT-4.1
  // refuses the date), and 1845-01-01 runs from the jump to 24:00 with its noon kept, again 8:03:52 − 4λ: 12.06 h at
  // lon −60 and 13.73 h at lon −85. Guam (−14:21 to +9:39), Palau (−15:02:04 to +8:57:56) and Kosrae (−13:08:04 to
  // +10:51:56) changed on the same date: west of their cutoffs 1845-01-01 lasts the new offset less 4λ. Each window is
  // shorter than 13.8 h, and As is listed iff the Lagna takes two signs (it does in all of them).
  const DATE_LINE: readonly (readonly [string, number, number, string, number])[] = [
    ['Asia/Manila', 14.6, 100, '1844-12-31', 1.4],
    ['Asia/Manila', 14.6, 0, '1844-12-31', 8.06],
    ['Asia/Manila', 14.6, -58, '1844-12-31', 11.93],
    ['Asia/Manila', 14.6, -58, '1844-12-30', 12.07],
    ['Asia/Manila', 14.6, -60, '1845-01-01', 12.06],
    ['Asia/Manila', 14.6, -85, '1845-01-01', 13.73],
    ['Pacific/Guam', 13.47, -40, '1845-01-01', 12.32],
    ['Pacific/Palau', 7.5, -70, '1845-01-01', 13.63],
    ['Pacific/Kosrae', 5.3167, -30, '1845-01-01', 12.87],
  ]
  it.each(DATE_LINE)('%s (%s, %s) %s: a %s-h window under the default, As listed iff the Lagna takes two signs', (tz, lat, lon, date, hours) => {
    const c = chartOf(unknownInput({ lat, lon, elevation: 0, tz }, date, `${tz} ${date}`))
    expect(windowHours(c)).toBe(hours)
    expect(hours / 24).toBeLessThan(LONGEST_STAY_DAYS)
    const { signs } = walk(c)
    expect(listed(c).includes('As')).toBe(signs.As.size > 1)
    expect(listed(c)).toContain('As')
    // §6.5: the cells follow the rule from the signs sampled
    expect(cellKeys(c)).toEqual(byRule(c, signs))
  })
  it.each([
    ['Asia/Manila', 14.6, -60],
    ['Pacific/Guam', 13.47, -40],
  ] as const)('%s (%s, %s) 1844-12-31: the clock leaves the date before its noon, and UT-4.1 refuses it', (tz, lat, lon) => {
    expect(() => chartOf(unknownInput({ lat, lon, elevation: 0, tz }, '1844-12-31', `${tz} 1844-12-31`))).toThrow(/The date 1844-12-31 did not reach noon at this place/)
  })
})

describe('IR-AV §6.3 on 23 unknown-time charts (30-s steps over the window)', () => {
  it('23 charts, three of them date-line slivers shorter than the longest stay', () => {
    expect(CASES.length).toBe(23)
    const short = CASES.map((x) => chartOf(x.input).unknownTime?.window).filter((w) => w !== undefined && w.end - w.start < LONGEST_STAY_DAYS)
    expect(short.length).toBe(3) // AV6-GUAM, E15-V25, E15-V26
  })

  it.each(CASES.map((x) => [x.label, x] as const))('%s: sound, complete, As listed iff the Lagna takes two signs, the record key iff any key of the family', (_label, x) => {
    const c = chartOf(x.input)
    const { columns, signs, nodes } = walk(c)
    const on = listed(c)
    const flagged = new Set(c.indeterminate ?? [])
    // the premise of the iff below for the Moon (§6.3 item 1's second caveat): no Moon sign boundary lies in the last
    // 10 ms of the window, where UT-5's root tolerance can drop it from bodies.Mo.sign
    const w = c.unknownTime?.window
    if (w === undefined) throw new Error('no window')
    expect(signsAt(c, w.end - TEN_MS_DAYS).Mo, 'a Moon sign boundary in the last 10 ms').toBe(signsAt(c, w.end - 1e-9).Mo)
    for (const C of AV_CONTRIBUTORS) {
      // soundness: an absent key's column is one value over the window
      if (!on.includes(C)) expect(columns[C].size, `${C} absent but its column moves`).toBe(1)
      else {
        // completeness: a listed contributor's sign and column move, and a graha's sign key is listed too
        expect(signs[C].size, `${C} listed`).toBeGreaterThan(1)
        expect(columns[C].size, `${C} listed`).toBeGreaterThan(1)
      }
      if (C !== 'As') expect(on.includes(C), `prastara.${C} iff bodies.${C}.sign`).toBe(flagged.has(`bodies.${C as PlanetId}.sign`))
    }
    // item 2: As is listed iff the Lagna takes two signs, and it does in every window longer than its longest stay
    expect(on.includes('As'), 'As listed iff the Lagna takes two signs').toBe(signs.As.size > 1)
    if (w.end - w.start > LONGEST_STAY_DAYS) expect(on).toContain('As')
    // §6.1: the record key is listed iff some ashtakavarga.* key is; with no column moving and no node changing sign,
    // no key of the family is listed
    const keys = family(c)
    expect(keys.includes('ashtakavarga'), 'the record key iff some ashtakavarga.* key').toBe(keys.some((k) => k.startsWith('ashtakavarga.')))
    if (on.length === 0 && nodes.size === 1) expect(keys).toEqual([])
    // §6.5: a cell is listed iff its bindu takes both values at the samples (sound and complete per cell), which is
    // the rule from the signs sampled; a contributor's key is the union of its cells; every key has one spelling
    const cells = cellKeys(c)
    expect(cells, 'the cells listed are those that move at the samples').toEqual(movedCells(columns))
    expect(cells, "the cells listed are §6.5's rule from the signs sampled").toEqual(byRule(c, signs))
    expect(on, 'prastara.<C> iff one of its cells').toEqual(AV_CONTRIBUTORS.filter((C) => cells.some((k) => cellOf(k) === C)))
    for (const k of flagged) if (k.startsWith(KEY)) expect(CELL.test(k) || CONTRIB_KEY.test(k), k).toBe(true)
  })
})

describe("IR-AV §6.3 item 1's second caveat: a Moon sign boundary less than 10 ms before U1", () => {
  // UT-5 finds the Moon's sign boundaries with panchanga §9.1's root finder, which returns an instant at or after the
  // boundary and less than 10 ms after it, and cuts a moonSigns segment only before U1. A boundary less than 10 ms
  // before U1 can so leave moonSigns one entry and bodies.Mo.sign unlisted, while the state walk sees the new sign and
  // lists prastara.Mo: a known limit (ruling C6), measured at 0.5 to 5 ms. This pins it, so a change of UT-5 that
  // closes it fails here together with the item. The window is a day of Asia/Kolkata's LMT era (+5:53:28 until 1854)
  // under the default lmtPolicy, whose clock is the birthplace mean time 4λ; the longitude puts U1, the mean midnight
  // that ends 1850-03-13, d after the Moon's Kumbha → Mīna ingress that evening.
  const s = S()
  const moonSign = (t: number): number => Math.floor(siderealPosition(t, 'Mo', s, null).lon / 30) % 12
  /** The first Moon ingress after JD 2396830.3 (1850-03-13 19:12 UT), bisected to 1e-9 d, and the signs on its sides. */
  const ingress = (() => {
    let a = 2396830.3
    const from = moonSign(a)
    while (moonSign(a + 0.01) === from) a += 0.01
    let [lo, hi] = [a, a + 0.01]
    while (hi - lo > 1e-9) {
      const m = (lo + hi) / 2
      if (moonSign(m) === from) lo = m
      else hi = m
    }
    return { at: hi, from, to: moonSign(hi) }
  })()
  /** The chart whose window ends d ms after the ingress (its U1, checked to 0.1 ms) and its listed Moon keys. */
  const endingAfter = (dMs: number): { moonSigns: number[]; prastara: boolean; sign: boolean; cells: number } => {
    const u1 = ingress.at + dMs / 86_400_000
    const timeOfDay = u1 + 0.5 - Math.floor(u1 + 0.5) // U1's UT time of day, in days
    const lon = (1 - timeOfDay) * 360 // 4λ = 24 h less that time, so the birthplace mean time reads 24:00 at U1
    const c = chartOf(unknownInput({ lat: 22.57, lon, elevation: 0, tz: 'Asia/Kolkata' }, '1850-03-13', `Moon ingress ${dMs} ms before U1`))
    const ut = c.unknownTime
    if (ut === undefined) throw new Error('no window')
    expect(Math.abs(ut.window.end - u1) * 86_400_000, 'U1 placed d after the ingress (ms)').toBeLessThan(0.1)
    // the boundary lies inside the window: the Moon is in Kumbha at U0 and in Mīna just before U1
    expect([moonSign(ut.window.start), moonSign(ut.window.end - 1e-9)]).toEqual([10, 11])
    const ind = c.indeterminate ?? []
    return { moonSigns: ut.moonSigns.map((m) => m.value), prastara: ind.includes(`${KEY}Mo`), sign: ind.includes('bodies.Mo.sign'), cells: cellKeys(c).filter((k) => cellOf(k) === 'Mo').length }
  }

  it('the ingress is Kumbha → Mīna on 1850-03-13 (UT)', () => {
    expect([ingress.from, ingress.to]).toEqual([10, 11])
    expect(Math.floor(ingress.at + 0.5)).toBe(2396830) // the Julian day number of 1850-03-13
  })
  // the Moon in Aq and Pi: 50 of its cells move (§6.5 item 1), listed with prastara.Mo (§6.5 item 3)
  it('1 ms before U1: prastara.Mo and 50 Moon cells listed, bodies.Mo.sign not (moonSigns keeps one entry)', () => {
    expect(endingAfter(1)).toEqual({ moonSigns: [10], prastara: true, sign: false, cells: 50 })
  })
  it('20 ms before U1, outside the tolerance: both listed', () => {
    expect(endingAfter(20)).toEqual({ moonSigns: [10, 11], prastara: true, sign: true, cells: 50 })
  })
})

describe('IR-AV §6.1: the nodes as occupants move the record without a prastāra column', () => {
  it("a node's change of sign alone changes an ekādhipatya row under planetsLagnaNodes and planetsNodes, never a column", () => {
    // AV-V1 (strength §A8.7): Ketu alone in Sc; then both nodes one sign back (Ra Ar, Ke Li), every other sign kept
    const before: AshtakavargaSigns = { Su: 3, Mo: 3, Ma: 2, Me: 3, Ju: 6, Ve: 3, Sa: 3, Ra: 1, Ke: 7, As: 1 }
    const after: AshtakavargaSigns = { ...before, Ra: 0, Ke: 6 }
    const moved: string[] = []
    for (const occupants of ['planetsLagnaNodes', 'planetsLagna', 'planetsNodes', 'planetsOnly'] as const) {
      const s = S({ strength: { ashtakavarga: { ekadhipatya: { occupants } } } })
      const [a, b] = [computeAshtakavarga(before, s), computeAshtakavarga(after, s)]
      expect(b.prastara, occupants).toEqual(a.prastara)
      expect([b.bav, b.sav, b.trikona], occupants).toEqual([a.bav, a.sav, a.trikona])
      if (JSON.stringify(b.ekadhipatya) !== JSON.stringify(a.ekadhipatya)) moved.push(occupants)
    }
    expect(moved).toEqual(['planetsLagnaNodes', 'planetsNodes'])
  })
})

describe('IR-AV §6.2 lemma by enumeration', () => {
  const VARIANTS: readonly StrengthSettings['ashtakavarga']['bavVariant'][] = ['bphs', 'varahamihira', 'bphsLiteralText']
  /** The set of signs offset 0..11 from the contributor that row `houses` marks, rotated by d. */
  const rotated = (houses: readonly number[], d: number): string =>
    houses
      .map((h) => (h - 1 + d) % 12)
      .sort((a, b) => a - b)
      .join()

  it('rotating a contributor by d ∈ 1..11 signs changes its 7 × 12 column: 8 contributors × 3 variants × 11 rotations', () => {
    let cases = 0
    for (const v of VARIANTS) {
      const t = bavTable(v)
      for (const C of AV_CONTRIBUTORS) {
        for (let d = 1; d < 12; d++) {
          expect(
            SEVEN_PLANET_IDS.some((T) => rotated(t[T][C], d) !== rotated(t[T][C], 0)),
            `${v} ${C} by ${d}`,
          ).toBe(true)
          cases++
        }
      }
    }
    expect(cases).toBe(264)
  })

  it('the single rows invariant under a rotation: Sa←Ju by 6 in every variant, Ve←Ma by 6 under varahamihira, no other', () => {
    const found: string[] = []
    for (const v of VARIANTS) {
      const t = bavTable(v)
      for (const T of SEVEN_PLANET_IDS) {
        for (const C of AV_CONTRIBUTORS) for (let d = 1; d < 12; d++) if (rotated(t[T][C], d) === rotated(t[T][C], 0)) found.push(`${v} ${T}←${C} ${d}`)
      }
    }
    expect(found).toEqual(['bphs Sa←Ju 6', 'varahamihira Ve←Ma 6', 'varahamihira Sa←Ju 6', 'bphsLiteralText Sa←Ju 6'])
  })

  it('so a column names its sign: the 12 columns of each contributor are distinct, in every variant', () => {
    for (const v of VARIANTS) {
      const settings = S({ strength: { ashtakavarga: { bavVariant: v } } })
      for (const C of AV_CONTRIBUTORS) {
        const cols = new Set<string>()
        for (let sign = 0; sign < 12; sign++) {
          const signs = { Su: 0, Mo: 0, Ma: 0, Me: 0, Ju: 0, Ve: 0, Sa: 0, Ra: 0, Ke: 6, As: 0, [C]: sign } as AshtakavargaSigns
          const av = computeAshtakavarga(signs, settings)
          cols.add(JSON.stringify(SEVEN_PLANET_IDS.map((T) => av.prastara[T][C])))
        }
        expect(cols.size, `${v} ${C}`).toBe(12)
      }
    }
  })
})

describe('IR-AV §6.5 from the tables: row sizes and the cells of two adjacent signs', () => {
  const VARIANTS: readonly StrengthSettings['ashtakavarga']['bavVariant'][] = ['bphs', 'varahamihira', 'bphsLiteralText']
  /** The maximal runs of consecutive houses of H, read around the circle (12 next to 1). */
  const runs = (H: readonly number[]): number => H.filter((h) => !H.includes(((h + 10) % 12) + 1)).length

  it('every row of the three variants has 3 to 9 houses, so a Lagna in 10 signs or more lists all 84 of its cells', () => {
    for (const v of VARIANTS) {
      const t = bavTable(v)
      for (const T of SEVEN_PLANET_IDS) for (const C of AV_CONTRIBUTORS) expect(t[T][C].length, `${v} ${T}←${C}`).toBeGreaterThanOrEqual(3)
      for (const T of SEVEN_PLANET_IDS) for (const C of AV_CONTRIBUTORS) expect(t[T][C].length, `${v} ${T}←${C}`).toBeLessThanOrEqual(9)
      // the 66 sets of 10 signs: in every one, every Lagna cell takes both values
      for (let a = 0; a < 12; a++) {
        for (let b = a + 1; b < 12; b++) {
          const lambda = [...Array(12).keys()].filter((g) => g !== a && g !== b)
          for (const T of SEVEN_PLANET_IDS) {
            for (let s = 0; s < 12; s++) expect(new Set(lambda.map((g) => t[T].As.includes(((s - g + 12) % 12) + 1))).size, `${v} ${T} ${s} without ${a}, ${b}`).toBe(2)
          }
        }
      }
    }
  })

  it('a contributor in two adjacent signs lists 2 × runs(H[T][C]) cells in row T: computeAshtakavarga at σ and σ + 1, all variants', () => {
    let cases = 0
    for (const v of VARIANTS) {
      const settings = S({ strength: { ashtakavarga: { bavVariant: v } } })
      const t = bavTable(v)
      for (const C of AV_CONTRIBUTORS) {
        for (let sigma = 0; sigma < 12; sigma++) {
          const at = (g: number): AshtakavargaSigns => ({ Su: 0, Mo: 0, Ma: 0, Me: 0, Ju: 0, Ve: 0, Sa: 0, Ra: 0, Ke: 6, As: 0, [C]: g })
          const [a, b] = [computeAshtakavarga(at(sigma), settings), computeAshtakavarga(at((sigma + 1) % 12), settings)]
          for (const T of SEVEN_PLANET_IDS) {
            const moved = a.prastara[T][C].filter((x, s) => x !== b.prastara[T][C][s]).length
            expect(moved, `${v} ${T}←${C} from ${sigma}`).toBe(2 * runs(t[T][C]))
            cases++
          }
        }
      }
    }
    expect(cases).toBe(3 * 8 * 12 * 7)
  })

  it("bphs runs: the Moon's rows 3, 4, 3, 5, 5, 2, 3 (50 cells), Saturn's 3, 3, 3, 3, 3, 2, 3 (40), the Lagna's 3, 3, 4, 5, 3, 3, 4 (50)", () => {
    const t = bavTable('bphs')
    const row = (C: AvContributor): number[] => SEVEN_PLANET_IDS.map((T) => runs(t[T][C]))
    expect([row('Mo'), row('Sa'), row('As')]).toEqual([
      [3, 4, 3, 5, 5, 2, 3],
      [3, 3, 3, 3, 3, 2, 3],
      [3, 3, 4, 5, 3, 3, 4],
    ])
  })
})
