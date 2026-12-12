/** Places (gazetteer, chart input, nearest-place lookup). Unit file: types/place (W1 owner E16). */

/**
 * A geographic place. East longitude and north latitude are positive (SE-PRG 14.2, astro-core §5.1).
 *
 * A chart input stores `name`, `lat`, `lon`, `elevation`, `tz` and the optional `countryCode`, `admin1` and
 * `geonameId` (the main-process validator, src/main/validate/places.ts, keeps exactly these).
 *
 * Transitional: `Place` still declares the search-result annotations of `PlaceHit` (`country`, `population`, `altName`,
 * `matchedAlias`) because `searchPlaces` (src/shared/api.ts) is typed `Place[]` and the intake reads them through
 * that type (PlaceSearch, intakeView, BirthForm). They are never stored: a place read back from a saved chart has none
 * of them. Once `searchPlaces` returns `PlaceHit[]` and the intake takes `PlaceHit` where it shows a search result
 * (E16 request to C2/INT and I2), they are deleted from `Place`.
 */
export interface Place {
  name: string
  /** Degrees, north positive, [-90, 90]. */
  lat: number
  /** Degrees, east positive, [-180, 180]. */
  lon: number
  /**
   * Metres above sea level, or `null` when it is not known (a gazetteer row whose source gives none: GeoNames has no
   * elevation and its DEM has no data there). The engine reads `null` as 0 m (astro-core §4.1 PL-3); a reader that
   * shows the elevation writes "unknown", never "0 m", which would claim sea level. Used only if
   * `sunrise.useElevation` / topocentric positions are enabled.
   */
  elevation: number | null
  /** IANA zone id, e.g. "Asia/Kolkata" (astro-core §4.2). */
  tz: string
  /** Optional descriptive fields from the GeoNames-derived place database. */
  countryCode?: string
  admin1?: string
  geonameId?: number
  /** Transitional (see above): a `PlaceHit` field; absent on a stored place. */
  country?: string
  /** Transitional (see above): a `PlaceHit` field; absent on a stored place. */
  population?: number
  /** Transitional (see above): a `PlaceHit` field; absent on a stored place. */
  altName?: string
  /** Transitional (see above): a `PlaceHit` field; absent on a stored place. */
  matchedAlias?: string
}

/**
 * A gazetteer search result (`searchPlaces`, `nearestPlaces`, plan E16): a place plus display annotations that
 * describe the hit. They are never stored (the main-process validator drops them) and never feed a computation.
 */
export interface PlaceHit extends Place {
  /** The country's name as GeoNames writes it (countryInfo.txt), e.g. "India". */
  country?: string
  /** GeoNames population (a city's, or for some Chinese cities the prefecture's); absent if 0. */
  population?: number
  /**
   * The place's best-known alternate name from the curated alias table (scripts/geo-aliases.json), e.g. "Madras" for
   * Chennai, "Chhatrapati Sambhajinagar" for Aurangabad. Shown after the primary name when the query matched no alias
   * (`matchedAlias` takes precedence).
   */
  altName?: string
  /**
   * The historical / alternate name the search query matched when it was not the primary name, e.g. "Bombay" for
   * Mumbai (plan E16, D4). Always shown next to the primary name, never stored as the name.
   */
  matchedAlias?: string
}

/** One `nearestPlaces(lat, lon, k)` result (plan E16 item 4): a gazetteer place and its great-circle distance. */
export interface NearestPlace {
  /** The gazetteer place, with the search-result annotations (`country`, `population`, `altName`). */
  place: PlaceHit
  /** Great-circle distance from the query point (haversine, mean Earth radius 6371.0088 km), kilometres. */
  distanceKm: number
  /** IANA zone of `place` (= place.tz), repeated for the coordinates/zone plausibility check (plan I1/I2). */
  tz: string
}

/** Warning codes owned by the place unit (none yet; the union is the extension point for this unit). */
export type PlaceWarningCode = never
