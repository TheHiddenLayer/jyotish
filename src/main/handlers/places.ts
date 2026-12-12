/**
 * Gazetteer channels (plan E16): `searchPlaces` (ranked name search, D4 aliases) and `nearestPlaces` (the k gazetteer
 * places nearest to a point). Both read the lazily loaded PlaceIndex (src/main/places.ts).
 */
import { IPC } from '@shared/api'
import * as V from '../validate'
import type { HandlerDeps, HandlerMap } from './index'

export function placeHandlers(deps: Pick<HandlerDeps, 'places'>): HandlerMap {
  return {
    [IPC.searchPlaces]: async (arg) => {
      const req = V.searchPlacesRequest(arg)
      return (await deps.places()).search(req.query, req.limit)
    },
    [IPC.nearestPlaces]: async (arg) => {
      const req = V.nearestPlacesRequest(arg)
      return (await deps.places()).nearest(req.lat, req.lon, req.k)
    },
  }
}
