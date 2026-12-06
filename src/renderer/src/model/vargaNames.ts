/**
 * Varga names exactly as vargas.md §2 (Shodashavarga, BPHS ch. 6 vv. 2–4) and §4 (optional extras) spell them.
 */
import type { VargaKey } from '@shared/types'

export const VARGA_NAMES: Readonly<Record<VargaKey, string>> = {
  D1: 'Rasi',
  D2: 'Hora',
  D3: 'Drekkana',
  D4: 'Chaturthamsa',
  D7: 'Saptamsa',
  D9: 'Navamsa',
  D10: 'Dasamsa',
  D12: 'Dvadasamsa',
  D16: 'Shodasamsa',
  D20: 'Vimsamsa',
  D24: 'Chaturvimsamsa',
  D27: 'Saptavimsamsa',
  D30: 'Trimsamsa',
  D40: 'Khavedamsa',
  D45: 'Akshavedamsa',
  D60: 'Shashtiamsa',
  D5: 'Panchamsa',
  D6: 'Shashthamsa',
  D8: 'Ashtamsa',
  D11: 'Rudramsa',
  D81: 'Nava-navamsa',
  D108: 'Ashtottaramsa',
  D144: 'Dvadasa-dvadasamsa',
  D150: 'Nadiamsa',
}

/** Display order: Shodashavarga first, then extras (vargas §2, §4). */
export const VARGA_ORDER: readonly VargaKey[] = [
  'D1', 'D2', 'D3', 'D4', 'D7', 'D9', 'D10', 'D12', 'D16', 'D20', 'D24', 'D27', 'D30', 'D40', 'D45', 'D60',
  'D5', 'D6', 'D8', 'D11', 'D81', 'D108', 'D144', 'D150',
]

export function vargaTitle(v: VargaKey): string {
  return `${v} ${VARGA_NAMES[v]}`
}
