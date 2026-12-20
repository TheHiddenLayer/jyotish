/**
 * The chart's ayanāṃśa under an unknown birth time (unknown-time UT-8.1, SCOPE C149; U1 §10, Status bar and Chart
 * header): the status bar's item, the header chip and the inspector's birth Pañcāṅga print the working moment's value,
 * and the engine's `unknownTime.ayanamsaRange` holds its least and greatest over the birth date. A surface compares the
 * text it prints for the two; where they differ, the printed value takes the shared Varies mark and this title.
 * Formatting only (D24): the range is the engine's.
 */
import type { ChartResult } from '@shared/types'
import { VARIES_TITLE } from '../components/planetFacts'

/**
 * The Varies title of the chart's printed ayanāṃśa, `…; over the birth date it is between 23°30′27″ and 23°30′28″.`,
 * or null where the value is not marked: a known birth time, or a range whose two ends print the same `text`.
 */
export function ayanamsaVariesTitle(chart: Pick<ChartResult, 'unknownTime'>, text: (deg: number) => string): string | null {
  const range = chart.unknownTime?.ayanamsaRange
  if (!range) return null
  const lo = text(range.lo)
  const hi = text(range.hi)
  return lo === hi ? null : `${VARIES_TITLE.replace(/\.$/, '')}; over the birth date it is between ${lo} and ${hi}.`
}
