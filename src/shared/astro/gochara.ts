/**
 * Gocara from the natal Moon (docs/spec/transits.md §5; Phaladīpikā ch. 26; plan E13 item 3). D24: the one
 * implementation, imported by the engine (src/engine/transits.ts re-exports it) and by the renderer's view model.
 * Pure and DOM-safe: no sweph, no Node; invalid input throws a plain RangeError. W1 owner E13a.
 *
 * The result is a classification only (favourable house, vedha house, obstructors), never interpretation text.
 */
import type { GocharaRow, NatalRef, PlanetId, SevenPlanetId, SignIndex, TransitSettings } from '../types'
import { PLANET_IDS } from '../types'
import { houseFrom } from './houseFrom'

/** transits §5.2: favourable houses from the natal Moon (PD 26.2: every graha is good in the 11th, upānta). */
export const GOCHARA_FAVOURABLE: Readonly<Record<SevenPlanetId, readonly number[]>> = {
  Su: [3, 6, 10, 11],
  Mo: [1, 3, 6, 7, 10, 11],
  Ma: [3, 6, 11],
  Me: [2, 4, 6, 8, 10, 11],
  Ju: [2, 5, 7, 9, 11],
  Ve: [1, 2, 3, 4, 5, 8, 9, 11, 12],
  Sa: [3, 6, 11],
}

/** transits §5.3: vedha pairs, favourable house → obstructing house, from the natal Moon. */
export const GOCHARA_VEDHA: Readonly<Record<SevenPlanetId, Readonly<Record<number, number>>>> = {
  Su: { 11: 5, 3: 9, 10: 4, 6: 12 }, // PD 26.3
  Mo: { 7: 2, 1: 5, 6: 12, 11: 8, 10: 4, 3: 9 }, // PD 26.4
  Ma: { 3: 12, 11: 5, 6: 9 }, // PD 26.5
  Sa: { 3: 12, 11: 5, 6: 9 }, // PD 26.5 gives Saturn the pairs of Mars
  Me: { 2: 5, 4: 3, 6: 9, 8: 1, 10: 8, 11: 12 }, // PD 26.6
  Ju: { 2: 12, 11: 8, 9: 10, 5: 4, 7: 3 }, // PD 26.7
  Ve: { 1: 8, 2: 7, 3: 1, 4: 10, 5: 9, 8: 5, 9: 11, 12: 6, 11: 3 }, // PD 26.8 (12→6, 11→3; NORTH-STAR §2.23 differs, §5.5)
}

const isNode = (p: PlanetId): boolean => p === 'Ra' || p === 'Ke'

function checkSign(x: unknown, what: string): SignIndex {
  if (typeof x !== 'number' || !Number.isInteger(x) || x < 0 || x > 11) throw new RangeError(`${what} must be a sign index 0..11`)
  return x
}

/** transits §5.4 exemptions, both directions: Sun–Saturn (PD 26.3, 26.5) and Moon–Mercury (PD 26.4, 26.6). */
function exempt(x: SevenPlanetId, y: SevenPlanetId): boolean {
  return (x === 'Su' && y === 'Sa') || (x === 'Sa' && y === 'Su') || (x === 'Mo' && y === 'Me') || (x === 'Me' && y === 'Mo')
}

/**
 * T(p) of transits §5.4: the graha whose table a body uses (Rāhu and Ketu: the Sun under the DEFAULT 'asSun', PD 26.2;
 * Saturn under the DISPUTED 'asSaturn').
 */
function tableOf(p: PlanetId, t: TransitSettings): SevenPlanetId {
  if (isNode(p)) return t.gochara.nodes === 'asSun' ? 'Su' : 'Sa'
  return p as SevenPlanetId
}

/**
 * transits §5.4: gocara of the nine grahas from the natal Moon sign, in graha order. `transitSigns` are the signs
 * (0..11) of the transiting grahas. A sign that is not an integer 0..11 throws a RangeError.
 */
export function gochara(
  natal: Pick<NatalRef, 'moonSign' | 'lagnaSign'>,
  transitSigns: Readonly<Record<PlanetId, SignIndex>>,
  settings: { transits: TransitSettings },
): GocharaRow[] {
  const moon = checkSign(natal.moonSign, 'natal.moonSign')
  const lagna = checkSign(natal.lagnaSign, 'natal.lagnaSign')
  const t = settings.transits
  const signs = {} as Record<PlanetId, SignIndex>
  for (const p of PLANET_IDS) signs[p] = checkSign(transitSigns[p], `transitSigns.${p}`)
  const nodesVedha = t.vedha.nodes === 'included'
  const subject = (p: PlanetId): boolean => !isNode(p) || nodesVedha
  return PLANET_IDS.map((p): GocharaRow => {
    const T = tableOf(p, t)
    const h = houseFrom(signs[p], moon) // transits §0.1 h(moonSign, S), the counted sign first (IR-SKY §5.1)
    const favourable = GOCHARA_FAVOURABLE[T].includes(h)
    let vedhaHouse: number | null = null
    if (favourable && subject(p)) {
      const v = GOCHARA_VEDHA[T][h]
      if (v === undefined) throw new Error(`unreachable: no vedha house for ${T} in house ${h}`)
      vedhaHouse = v
    }
    const vedhaBy =
      vedhaHouse === null
        ? []
        : PLANET_IDS.filter(
            (q) =>
              q !== p &&
              subject(q) &&
              !(isNode(p) && isNode(q)) &&
              houseFrom(signs[q], moon) === vedhaHouse &&
              !exempt(T, tableOf(q, t)),
          )
    return {
      body: p,
      sign: signs[p],
      houseFromMoon: h,
      houseFromLagna: houseFrom(signs[p], lagna),
      favourable,
      vedhaHouse,
      vedhaBy,
      obstructed: vedhaBy.length > 0,
    }
  })
}
