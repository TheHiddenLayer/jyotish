/**
 * Kakṣyā of a transit longitude (docs/spec/transits.md §6; plan E13 item 4; D24: the one implementation, imported by
 * the engine and the renderer). Pure and DOM-safe: no sweph, no Node. W1 owner E13a.
 *
 * Phaladīpikā 23.16–23.19 (Sastri pp. 300–302): a sign is split into 8 equal parts of 3°45′ in kakṣyā (orbit) order,
 * the first to Saturn, the second to Jupiter, then by orbit, the last to the Lagna; Sūrya Siddhānta 12.31 (Burgess)
 * gives the orbit order Saturn, Jupiter, Mars, Sun, Venus, Mercury, Moon.
 */
import type { AshtakavargaResult, AvContributor, KakshyaInfo, KakshyaRow, PlanetId, SevenPlanetId } from '../types'

/** transits §6.1: kakṣyā lords from 0° of a sign. 'As' is the Lagna (strength §A1 writes `La`). */
export const KAKSHYA_ORDER: readonly AvContributor[] = ['Sa', 'Ju', 'Ma', 'Su', 'Ve', 'Me', 'Mo', 'As']

/** Width of one kakṣyā: 30°/8 = 3°45′ (exact in binary). */
export const KAKSHYA_SPAN_DEG = 3.75

/**
 * astro-core §1.4 / vargas §1.2 `norm` and `splitLongitude`, the same float64 expressions as src/engine/math.ts (the
 * renderer cannot import the engine; test/transits/kakshya.test.ts checks the two agree bit for bit).
 */
function splitLongitude(lon: number): { sign: number; deg: number } {
  if (!Number.isFinite(lon)) throw new RangeError(`kakshyaOf: non-finite longitude ${lon}`)
  let x = lon % 360
  if (x < 0) x += 360
  if (x >= 360) x -= 360
  x += 0
  let s = Math.floor(x / 30)
  let d = x - 30 * s
  if (d < 0) {
    s -= 1
    d += 30
  }
  if (d >= 30) {
    s += 1
    d -= 30
  }
  return { sign: ((s % 12) + 12) % 12, deg: d }
}

/**
 * transits §6.1: the kakṣyā of a sidereal longitude. index = partIndex(deg, 8) = floor((deg·8)/30) (vargas §1.3,
 * multiply first), clamped to 0..7. Half-open: 3°45′ exactly is index 1 (Jupiter).
 */
export function kakshyaOf(lon: number): KakshyaInfo {
  const { sign, deg } = splitLongitude(lon)
  let index = Math.floor((deg * 8) / 30)
  if (index > 7) index = 7
  if (index < 0) index = 0
  const lord = KAKSHYA_ORDER[index]
  if (lord === undefined) throw new Error('unreachable: kakṣyā lord')
  return { sign, index, lord }
}

const SEVEN: ReadonlySet<PlanetId> = new Set<PlanetId>(['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa'])

function twelve(row: readonly number[], sign: number, what: string): number {
  const v = row[sign]
  if (v === undefined) throw new RangeError(`kakshyaRow: ${what} has no value for sign ${sign}`)
  return v
}

/**
 * transits §6.2: the kakṣyā row of transiting body `body` at longitude `lon` against the natal Aṣṭakavarga `av`
 * (strength §A3, the chart's bavVariant). bindu = prastāra[body][lord][sign] (lord 'As' reads the Lagna contributor
 * row); bav = raw BAV[body][sign] (never the reduced rows); sav = SAV[sign]. Rāhu and Ketu have no aṣṭakavarga of their
 * own: bindu and bav are null.
 */
export function kakshyaRow(body: PlanetId, lon: number, av: Pick<AshtakavargaResult, 'prastara' | 'bav' | 'sav'>): KakshyaRow {
  const k = kakshyaOf(lon)
  const sav = twelve(av.sav, k.sign, 'SAV')
  if (!SEVEN.has(body)) return { body, ...k, bindu: null, bav: null, sav }
  const p = body as SevenPlanetId
  return {
    body,
    ...k,
    bindu: twelve(av.prastara[p][k.lord], k.sign, `prastāra ${p}←${k.lord}`),
    bav: twelve(av.bav[p], k.sign, `BAV ${p}`),
    sav,
  }
}
