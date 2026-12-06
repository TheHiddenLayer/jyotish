/**
 * MOCK ONLY: the fixture chart — display §13.3 Chart A (2000-01-01 12:00:00 UT = 17:30:00 IST, New Delhi). Its body
 * and lagna longitudes are the spec's published values, so the renderer tests and screenshots exercise the same
 * vectors as the spec (Ju vargottama in Aries, Saturn debilitated + retrograde, Me before Su in Sagittarius, …).
 */
import type { ChartInput, ChartResult } from '@shared/types'
import { MOCK_DEFAULT_CALC_SETTINGS } from './defaults'
import { buildMockChart } from './engineLite'
import { mockResolveTime } from './mockApi'
import { SAMPLE_INPUT } from '../model/sample'

export const FIXTURE_INPUT: ChartInput = SAMPLE_INPUT

export function fixtureChart(input: ChartInput = FIXTURE_INPUT): ChartResult {
  const r = mockResolveTime(input, MOCK_DEFAULT_CALC_SETTINGS)
  if (r.status !== 'ok' || r.jdUt === null || r.jdTt === null || r.offsetMinutes === null) throw new Error('fixture time unresolved')
  return buildMockChart(input, MOCK_DEFAULT_CALC_SETTINGS, {
    jdUt: r.jdUt,
    offsetMinutes: r.offsetMinutes,
    resolution: { ...r, status: 'ok', jdUt: r.jdUt, jdTt: r.jdTt },
  })
}
