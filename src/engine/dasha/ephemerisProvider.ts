/**
 * Swiss-Ephemeris-backed `DashaEphemeris` (Moon for `dasha.balanceMethod = "time"`, Sun for
 * `dasha.yearLength = "trueSolarSidereal"`; spec dashas preamble, §1.2, §1.3). Positions come from
 * `siderealPosition` (astro-core §2: SEFLG_SWIEPH | SEFLG_SIDEREAL, flag checked there; Moshier is a hard error).
 */
import type { CalcSettings, GeoPosition } from '@shared/types'
import { siderealPosition } from '@engine/ephemeris'
import type { DashaEphemeris } from './common'

/**
 * `geo` is used only when `core.positions.topocentric` is on, so that the Moon function matches the chart's λ_MO
 * (astro-core §2.1). Geocentric otherwise.
 */
export function seDashaEphemeris(settings: CalcSettings, geo: GeoPosition | null = null): DashaEphemeris {
  const g = settings.core.positions.topocentric ? geo : null
  return {
    moon: (jd) => {
      const r = siderealPosition(jd, 'Mo', settings, g)
      return { lon: r.lon, speed: r.speedLon }
    },
    sun: (jd) => {
      const r = siderealPosition(jd, 'Su', settings, g)
      return { lon: r.lon, speed: r.speedLon }
    },
  }
}
