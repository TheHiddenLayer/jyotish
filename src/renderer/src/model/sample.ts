/**
 * Sample birth data shown on first launch: display §13.3 Chart A (2000-01-01 17:30:00 IST, New Delhi). Input only;
 * every value shown for it is computed by the engine (or, in a plain browser, by the mock).
 */
import type { ChartInput } from '@shared/types'

export const SAMPLE_INPUT: ChartInput = {
  name: 'Chart A (display §13.3)',
  dateTime: { year: 2000, month: 1, day: 1, hour: 17, minute: 30, second: 0 },
  place: { name: 'New Delhi', lat: 28.6139, lon: 77.209, elevation: 216, tz: 'Asia/Kolkata', countryCode: 'IN', admin1: 'Delhi' },
  timeMode: 'zone',
  offsetChoice: null,
}
