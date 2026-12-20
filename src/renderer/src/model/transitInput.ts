/**
 * The transit chart's input (the Transits view, the Kakṣyā Field and the Sūryāntara Dial): one module with no JSX, so
 * node-side unit tests import it (IN-kakshya §12). Formatting only (D24).
 */
import type { ChartInput, Place } from '@shared/types'
import { jdToMs } from './time'

/** The instant as a whole-second UTC clock reading at the place (fixed offset 0, no zone rules). */
export function transitInput(place: Place, jdUt: number): ChartInput {
  const d = new Date(jdToMs(jdUt))
  return {
    name: 'Transit',
    dateTime: {
      year: d.getUTCFullYear(),
      month: d.getUTCMonth() + 1,
      day: d.getUTCDate(),
      hour: d.getUTCHours(),
      minute: d.getUTCMinutes(),
      second: d.getUTCSeconds(),
    },
    place: { name: place.name, lat: place.lat, lon: place.lon, elevation: place.elevation, tz: place.tz },
    timeMode: 'fixedOffset',
    fixedOffsetMinutes: 0,
    offsetChoice: null,
  }
}
