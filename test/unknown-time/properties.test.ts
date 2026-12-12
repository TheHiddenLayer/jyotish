/**
 * Property tests of the unknown-time alternatives (docs/spec/unknown-time.md UT-13 T2, T3).
 * T2 (INV-057): over random (date, zone, place) cases, clock-change days included, the Moon lists and the daśā
 * candidates tile the window bit for bit and hold 1–2 signs, 1–3 nakṣatras (Vimśottarī, Yoginī) and 1–2 Aṣṭottarī
 * candidates (a date the clocks repeated lasts 48 h: up to 3 signs and 4 nakṣatras). T3: a known-time chart at any
 * instant of a candidate's span has that candidate's first-MD lord and a first-MD end within its bounds.
 * Counts: E15_T2_CASES (default 2000), E15_T3_CASES (default one case per settings variant).
 */
import { describe, expect, it } from 'vitest'
import type { CalcSettings, DashaPeriod, DashaSeedCandidate, DeepPartial, JdUt, UnknownTimeAlternative } from '@shared/types'
import { chartGeoSettings, elementsInWindow } from '@engine/panchanga'
import { TimeError } from '@engine/time/civil'
import { unknownTimeAlternatives, type UnknownTimeAlternatives } from '@engine/unknownTime'
import { knownChartAt, randomCases, S } from './helpers'

const T2_CASES = Number(process.env['E15_T2_CASES'] ?? 2000)
// UT-3 (a date no instant reads) and UT-4.1 (a date the clock left before its noon, fix round 5)
const SKIPPED_DAY =
  /^The date \d{4}-\d{2}-\d{2} (did not occur at this place: the clocks skipped it|did not reach noon at this place: the clocks went from \d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2} straight to \d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}, so it has no working moment for an unknown birth time)$/

/** UT-3 refuses a date the clocks skipped (E15-V12), UT-4.1 one they left before noon (E15-V24); every other error is a failure. */
function alternativesOrSkip(input: Parameters<typeof unknownTimeAlternatives>[0], s: CalcSettings): UnknownTimeAlternatives | null {
  try {
    return unknownTimeAlternatives(input, s)
  } catch (e) {
    if (e instanceof TimeError && e.code === 'INVALID_INPUT' && SKIPPED_DAY.test(e.message)) return null
    throw e
  }
}

/** Exact tiling of [U0, U1) (UT-5): first start U0, last end U1, each end the next start, each span non-empty. */
function expectTiles(list: readonly { start: JdUt; end: JdUt }[], U0: JdUt, U1: JdUt, label: string): void {
  expect(list.length, label).toBeGreaterThan(0)
  expect(list[0]?.start, label).toBe(U0)
  expect(list[list.length - 1]?.end, label).toBe(U1)
  for (let i = 0; i < list.length; i++) {
    const x = list[i] as { start: JdUt; end: JdUt }
    expect(x.start < x.end, `${label}: span ${i} is empty`).toBe(true)
    if (i + 1 < list.length) expect(x.end, label).toBe(list[i + 1]?.start)
  }
}

/** Consecutive values advance by one (the Moon never stops or regresses), so all values are distinct. */
function expectAdvancing(list: readonly UnknownTimeAlternative<number>[], count: number, label: string): void {
  for (let i = 0; i + 1 < list.length; i++) expect((list[i + 1] as { value: number }).value, label).toBe(((list[i] as { value: number }).value + 1) % count)
  expect(new Set(list.map((x) => x.value)).size, label).toBe(list.length)
}

describe(`T2 INV-057: ${T2_CASES} random unknown-time days`, () => {
  const base = S()
  const topo = S({ core: { positions: { topocentric: true } } })
  const cases = randomCases(T2_CASES, 57, base)
  const stats = { computed: 0, skipped: 0, repeatedDates: 0, transitionDays: 0, notOneDay: 0, twoSigns: 0, threeNaks: 0, twoAsh: 0, topocentric: 0 }

  it('tiling, counts and candidates (UT-5, UT-6)', { timeout: Math.max(60_000, 20 * T2_CASES) }, () => {
    cases.forEach(({ input, transitionDay }, i) => {
      const s = i % 5 === 4 ? topo : base
      const label = `case ${i} ${input.place.tz} ${input.timeMode} ${input.dateTime.year}-${input.dateTime.month}-${input.dateTime.day}`
      const a = alternativesOrSkip(input, s)
      if (a === null) {
        stats.skipped++
        return
      }
      stats.computed++
      if (transitionDay) stats.transitionDays++
      if (s === topo) stats.topocentric++
      const { U0, U1, windowSeconds } = a.day
      if (windowSeconds !== 86400) stats.notOneDay++
      // UT-3: a civil day lasts at most 26 h, except a date the clocks repeated (a date-line move that turned the clocks
      // back a day, such as Pacific/Apia 1892-07-04), whose noon occurred twice, about 24 h apart
      expect(windowSeconds, label).toBeGreaterThan(0)
      const repeated = windowSeconds > 26 * 3600
      if (repeated) {
        stats.repeatedDates++
        expect(a.day.noon.kind, label).toBe('firstOfTwo')
        const [n1, n2] = a.day.noon.at.candidates
        expect((n2?.jdUt as number) - (n1?.jdUt as number), label).toBeGreaterThan(23 / 24)
        expect(windowSeconds, label).toBeLessThanOrEqual(50 * 3600)
      }
      // INV-057 (UT-5): ≤ 2 signs and ≤ 3 nakshatras in a day of ≤ 26 h; ≤ 3 and ≤ 4 in a repeated date (≤ 31° of arc)
      const maxSigns = repeated ? 3 : 2
      const maxNaks = repeated ? 4 : 3

      // UT-5: Moon lists
      expectTiles(a.moonSigns, U0, U1, `${label} signs`)
      expectTiles(a.moonNakshatras, U0, U1, `${label} nakshatras`)
      expectAdvancing(a.moonSigns, 12, `${label} signs`)
      expectAdvancing(a.moonNakshatras, 27, `${label} nakshatras`)
      expect(a.moonSigns.length, label).toBeLessThanOrEqual(maxSigns)
      expect(a.moonNakshatras.length, label).toBeLessThanOrEqual(maxNaks)
      if (a.moonSigns.length === 2) stats.twoSigns++
      if (a.moonNakshatras.length === 3) stats.threeNaks++

      // UT-5: geocentric charts give the panchanga's own lists (same loop, same root finder), clipped to the window
      if (!s.core.positions.topocentric) {
        const G = chartGeoSettings(s)
        for (const [mine, el] of [
          [a.moonSigns, 'moonRashi'],
          [a.moonNakshatras, 'nakshatra'],
        ] as const) {
          const theirs = elementsInWindow(el, U0, U1, G)
          expect(mine.map((x) => x.value), `${label} ${el}`).toEqual(theirs.map((x) => x.index))
          for (let k = 0; k + 1 < mine.length; k++) expect(mine[k]?.end, `${label} ${el} boundary ${k}`).toBe(theirs[k]?.end)
        }
      }

      // UT-6: one candidate per segment (Ashtottari: one per lord run); each system tiles the window
      const sys = (x: DashaSeedCandidate['system']): DashaSeedCandidate[] => a.dashaCandidates.filter((d) => d.system === x)
      const vim = sys('vimshottari')
      const yog = sys('yogini')
      const ash = sys('ashtottari')
      expect(vim.length, label).toBe(a.moonNakshatras.length)
      expect(yog.length, label).toBe(a.moonNakshatras.length)
      expect(ash.length, label).toBeGreaterThanOrEqual(1)
      expect(ash.length, label).toBeLessThanOrEqual(2)
      if (ash.length === 2) stats.twoAsh++
      for (const list of [vim, yog, ash]) {
        expectTiles(
          list.map((d) => d.utWindow),
          U0,
          U1,
          `${label} ${list[0]?.system}`,
        )
        expect(new Set(list.map((d) => d.seedLord)).size, label).toBe(list.length)
      }
      expect(ash.flatMap((d) => d.nakshatras), label).toEqual(a.moonNakshatras.map((x) => x.value))
      vim.forEach((d, k) => {
        expect(d.utWindow, label).toEqual({ start: a.moonNakshatras[k]?.start, end: a.moonNakshatras[k]?.end })
        expect(d.nakshatras, label).toEqual([a.moonNakshatras[k]?.value])
      })
      // UT-6.3: with every built-in year length the bounds are the extremes, earliest ≤ latest
      for (const d of a.dashaCandidates) {
        expect(d.md1EndEarliest, label).not.toBeNull()
        expect(d.md1EndLatest, label).not.toBeNull()
        expect(d.md1EndEarliest as number, `${label} ${d.system} ${d.seedLord}`).toBeLessThanOrEqual(d.md1EndLatest as number)
      }
      expect(a.unavailable, label).toEqual([{ system: 'chara', reason: 'lagnaSeed' }])
    })
  })

  it('the sample covers clock-change days, both Moon-count extremes and topocentric charts', () => {
    // printed for the evidence log; the bounds only guard against a generator that stopped producing the cases
    console.info(`[E15 T2] ${JSON.stringify(stats)}`)
    expect(stats.computed + stats.skipped).toBe(T2_CASES)
    if (T2_CASES >= 1000) {
      expect(stats.transitionDays).toBeGreaterThan(T2_CASES / 10)
      expect(stats.notOneDay).toBeGreaterThan(T2_CASES / 20)
      expect(stats.twoSigns).toBeGreaterThan(0)
      expect(stats.threeNaks).toBeGreaterThan(0)
      expect(stats.twoAsh).toBeGreaterThan(0)
      expect(stats.topocentric).toBeGreaterThan(0)
    }
  })
})

// ---------------------------------------------------------------------------------------------------
// T3: first-MD bounds against known-time charts
// ---------------------------------------------------------------------------------------------------

/**
 * Settings variants: every built-in year length, the time balance, the Aṣṭottarī scheme, every startStar and a
 * topocentric Moon. `dasha.customYearDays` has the schema minimum 300 d, so UT-6.3's `< 1.14` exception cannot occur.
 */
const VARIANTS: DeepPartial<CalcSettings>[] = [
  {},
  { dasha: { dasha: { yearLength: 'julian' } } },
  { dasha: { dasha: { yearLength: 'gregorian' } } },
  { dasha: { dasha: { yearLength: 'tropical' } } },
  { dasha: { dasha: { yearLength: 'savana' } } },
  { dasha: { dasha: { yearLength: 'suryaSiddhanta' } } },
  { dasha: { dasha: { yearLength: 'calendarYear' } } },
  { dasha: { dasha: { yearLength: 'trueSolarSidereal' } } },
  { dasha: { dasha: { yearLength: 'custom', customYearDays: 300 } } },
  { dasha: { dasha: { balanceMethod: 'time' } } },
  { dasha: { ashtottari: { nakshatraScheme: 'bphs28Abhijit' } } },
  { dasha: { vimshottari: { startStar: 4 } } },
  { dasha: { vimshottari: { startStar: 5 }, dasha: { yearLength: 'calendarYear' } } },
  { dasha: { vimshottari: { startStar: 8 }, ashtottari: { nakshatraScheme: 'bphs28Abhijit' }, dasha: { balanceMethod: 'time' } } },
  { core: { positions: { topocentric: true } } },
]
const T3_CASES = Number(process.env['E15_T3_CASES'] ?? VARIANTS.length)
const QS = [0, 0.25, 0.5, 0.75, 0.999] as const
/** UT-13 T3 slack (≈ 86 ms). */
const EPS = 1e-6

/** The mahādaśā running at birth: the first level-1 period that ends after the birth. */
function runningMd(periods: readonly DashaPeriod[]): DashaPeriod | undefined {
  return periods.find((p) => p.level === 1 && !p.beforeBirth)
}

describe(`T3 first-MD bounds: ${T3_CASES} cases × ${QS.length} instants per candidate`, () => {
  const cases = randomCases(T3_CASES, 63)
  cases.forEach(({ input }, i) => {
    const variant = VARIANTS[i % VARIANTS.length] as DeepPartial<CalcSettings>
    const s = S(variant)
    const label = `case ${i} ${input.place.tz} ${input.timeMode} ${input.dateTime.year}-${input.dateTime.month}-${input.dateTime.day} ${JSON.stringify(variant)}`
    it(label, () => {
      const a = alternativesOrSkip(input, s)
      if (a === null) return
      for (const d of a.dashaCandidates) {
        const { start, end } = d.utWindow
        for (const q of QS) {
          const t = start + q * (end - start)
          const c = knownChartAt(input, s, t)
          const md = runningMd(c.dashas[d.system].periods)
          const where = `${d.system} ${d.seedLord} q=${q}`
          expect(md, where).toBeDefined()
          expect(md?.key, where).toBe(d.seedLord)
          if (d.md1EndEarliest !== null) expect(md?.endJdUt as number, where).toBeGreaterThanOrEqual(d.md1EndEarliest - EPS)
          if (d.md1EndLatest !== null) expect(md?.endJdUt as number, where).toBeLessThanOrEqual(d.md1EndLatest + EPS)
        }
      }
    })
  })
})
