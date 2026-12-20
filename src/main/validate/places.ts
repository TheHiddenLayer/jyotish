/** Place payloads: chart places, place search and nearest places (plan E16). W1 owner E16. */
import type { NearestPlacesRequest, SearchPlacesRequest } from '@shared/api'
import type { Place } from '@shared/types'
import { fail, int, num, optional, record, str } from './core'

/** IANA zone ids are ASCII "Area/Location[/Sub]" (or "UTC"); the engine checks that the zone exists (time/zone.ts). */
const TZ_RE = /^[A-Za-z0-9_+\-/]{1,64}$/

/**
 * A place as stored in a chart input. The search-result annotations of `PlaceHit` (`country`, `population`, `altName`,
 * `matchedAlias`; plan E16) are never stored: they are dropped like every other unknown key.
 */
export function place(v: unknown, path = 'place'): Place {
  const r = record(v, path)
  const out: Place = {
    name: str(r['name'], `${path}.name`, 300),
    lat: num(r['lat'], `${path}.lat`, -90, 90),
    lon: num(r['lon'], `${path}.lon`, -180, 180),
    // null: not known (a gazetteer row with none; astro-core §4.1 PL-3 reads it as 0 m). The floor is the engine's,
    // −500 m (SCOPE C49; astro-core §6.2 "Observer range"): no place on land lies lower.
    elevation: r['elevation'] === null ? null : num(r['elevation'], `${path}.elevation`, -500, 9000),
    tz: str(r['tz'], `${path}.tz`, 64),
  }
  if (!TZ_RE.test(out.tz)) fail(`${path}.tz`, 'not an IANA zone id')
  const cc = optional(r['countryCode'], (x) => str(x, `${path}.countryCode`, 8, { allowEmpty: true }))
  const a1 = optional(r['admin1'], (x) => str(x, `${path}.admin1`, 200, { allowEmpty: true }))
  const gid = optional(r['geonameId'], (x) => int(x, `${path}.geonameId`, 0, Number.MAX_SAFE_INTEGER))
  if (cc !== undefined) out.countryCode = cc
  if (a1 !== undefined) out.admin1 = a1
  if (gid !== undefined) out.geonameId = gid
  return out
}

export function searchPlacesRequest(v: unknown): SearchPlacesRequest {
  const r = record(v, 'request')
  return { query: str(r['query'], 'request.query', 200, { allowEmpty: true }), limit: int(r['limit'], 'request.limit', 1, 100) }
}

export function nearestPlacesRequest(v: unknown): NearestPlacesRequest {
  const r = record(v, 'request')
  return { lat: num(r['lat'], 'request.lat', -90, 90), lon: num(r['lon'], 'request.lon', -180, 180), k: int(r['k'], 'request.k', 1, 20) }
}
