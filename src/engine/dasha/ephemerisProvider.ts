/**
 * Swiss-Ephemeris-backed `DashaEphemeris` (Moon for `dasha.balanceMethod = "time"` and the seed speed, Sun for
 * `yearLength = "trueSolarSidereal"`, Lagna for the Lagna seed's sensitivity; spec dashas preamble, §1.2, §1.3, §1.8).
 * Positions come from `siderealPosition` (astro-core §2: SEFLG_SWIEPH | SEFLG_SIDEREAL | SEFLG_SPEED, flag checked
 * there; Moshier is a hard error; under TRUE_CITRA, TRUE_REVATI and TRUE_PUSHYA the tropical position less the
 * ayanāṃśa taken with SEFLG_NOGDEFL, without SEFLG_SIDEREAL: astro-core §2.2.1, Port-C ruling C1) and `lagnaPosition`
 * (astro-core §5).
 */
import type { CalcSettings, GeoPosition } from '@shared/types'
import { lagnaPosition, siderealPosition } from '@engine/ephemeris'
import type { DashaEphemeris } from './common'

/**
 * `geo` is used for the Moon and Sun only when `core.positions.topocentric` is on, so that the Moon function matches
 * the chart's λ_MO (astro-core §2.1); geocentric otherwise. The Lagna function needs `geo` and is absent without it.
 */
export function seDashaEphemeris(settings: CalcSettings, geo: GeoPosition | null = null): DashaEphemeris {
  const g = settings.core.positions.topocentric ? geo : null
  const eph: DashaEphemeris = {
    moon: (jd) => {
      const r = siderealPosition(jd, 'Mo', settings, g)
      return { lon: r.lon, speed: r.speedLon }
    },
    sun: (jd) => {
      const r = siderealPosition(jd, 'Su', settings, g)
      return { lon: r.lon, speed: r.speedLon }
    },
  }
  if (geo !== null) eph.lagna = (jd) => lagnaPosition(jd, geo, settings).lon
  return eph
}
