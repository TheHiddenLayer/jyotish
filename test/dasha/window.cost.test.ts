/**
 * IR-DA §11's cost guard for DA2 under `calendarYear` in a DST zone: the zone look-ups (`zoneOffsetMinutes`, the tz
 * seam) of 120-year New York envelopes at U = 6 h. The envelope reads the zone through one `ZoneClock` per request (§3.5
 * "Zone offsets under `calendarYear`"): one look-up per clock hour touched and a bisection per transition, whatever the
 * number of trial instants and boundaries. The look-ups are counted, not timed, so the guard does not depend on the
 * gate's load. Fix round 1's per-trial-instant models made 362276 (Viṃśottarī) and 522166 (Chara) for these requests.
 */
import { resolve } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import type { CalcSettings, ChartInput, DeepPartial, DashaSystem } from '@shared/types'
import { zoneOffsetMinutes } from '@shared/tz'
import { computeChart, initEphemeris } from '@engine/index'
import { dashaEnvelopeFrom } from '@engine/dasha/window'
import { mergeCalcSettings } from '@engine/settings'

vi.mock('@shared/tz', async (importOriginal) => {
  const m = await importOriginal<typeof import('@shared/tz')>()
  return { ...m, zoneOffsetMinutes: vi.fn(m.zoneOffsetMinutes) }
})
const lookups = vi.mocked(zoneOffsetMinutes)

initEphemeris(resolve('resources/ephe'))

const NEW_YORK = { name: 'New York', lat: 40.7128, lon: -74.006, elevation: 10, tz: 'America/New_York', countryCode: 'US', admin1: 'New York' }
/** DA2-D-11's birth: 2005-03-13 02:58 EST, the day New York springs forward. */
const INPUT: ChartInput = { name: 'DA2-D-11 New York 2005-03-13 02:58', dateTime: { year: 2005, month: 3, day: 13, hour: 2, minute: 58, second: 0 }, place: NEW_YORK, timeMode: 'zone', offsetChoice: null }
const SETTINGS: CalcSettings = mergeCalcSettings({ dasha: { dasha: { yearLength: 'calendarYear' } } } as DeepPartial<CalcSettings>)

/**
 * The most zone look-ups one of these requests may make. Each anniversary a counterpart reads is scanned over
 * ±(U + 74 h) of its wall time, one look-up per clock hour (2 × 80 + 1 = 161 at U = 6 h; the trial maps' ±36 h lie
 * inside), shared by every boundary and trial instant, and each transition met costs a bisection of about 22: about
 * 161 per anniversary read, whatever the number of boundaries. Measured 2026-12-11: 25564 (Chara, whose counterparts
 * in the trial trees across its 8 edges read anniversaries past the window) and 21972 (Viṃśottarī). The bound is about
 * 1.6 times the larger and under a ninth of fix round 1's counts.
 */
const MAX_LOOKUPS = 40_000

describe('DA2 cost guard (IR-DA §11): zone look-ups of 120-year New York envelopes under calendarYear', () => {
  const chart = computeChart(INPUT, SETTINGS, { sensitivity: false })
  const t0 = chart.time.jdUt
  for (const system of ['vimshottari', 'chara'] as const satisfies readonly DashaSystem[]) {
    it(`${system}, depth 3, U = 21600 s: at most ${MAX_LOOKUPS} look-ups`, () => {
      expect(chart.dashas[system].yearLength).toBe('calendarYear')
      lookups.mockClear()
      const r = dashaEnvelopeFrom(chart, { system, uncertaintySec: 21_600, depth: 3, startJdUt: t0, endJdUt: t0 + 120 * 365.25 })
      expect(r.envelope.boundaries.length).toBeGreaterThan(200)
      expect(lookups.mock.calls.length).toBeLessThanOrEqual(MAX_LOOKUPS)
    })
  }
})
