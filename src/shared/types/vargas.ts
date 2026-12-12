/** Divisional charts (vargas.md), varga dignity (vargas §1.5) and the `vargas` settings unit. Unit file: types/vargas (W1 owner E7a). */
import type { PlanetId, PointId, SevenPlanetId, SignIndex } from './core'
import type { VargaDignity } from './dignity'
import type { SpecialPointCode } from './jaimini'

/** vargas.md keys. */
export type VargaKey =
  | 'D1'
  | 'D2'
  | 'D3'
  | 'D4'
  | 'D7'
  | 'D9'
  | 'D10'
  | 'D12'
  | 'D16'
  | 'D20'
  | 'D24'
  | 'D27'
  | 'D30'
  | 'D40'
  | 'D45'
  | 'D60'
  | 'D5'
  | 'D6'
  | 'D8'
  | 'D11'
  | 'D81'
  | 'D108'
  | 'D144'
  | 'D150'

/** BPHS ch. 6 vv. 2–4 Shodashavarga (vargas §2). */
export const SHODASHAVARGA_KEYS: readonly VargaKey[] = [
  'D1', 'D2', 'D3', 'D4', 'D7', 'D9', 'D10', 'D12', 'D16', 'D20', 'D24', 'D27', 'D30', 'D40', 'D45', 'D60',
]
/** Optional extras, not in BPHS ch. 6 (vargas §4). D150 is experimental. */
export const EXTRA_VARGA_KEYS: readonly VargaKey[] = ['D5', 'D6', 'D8', 'D11', 'D81', 'D108', 'D144', 'D150']
/**
 * Extras whose rules rest on secondary sources only (vargas §4, §12 items 4–5): PVR-VA for D5/D6/D8/D11, PyJHora or a
 * secondary citation for D81/D108/D144. Charted by default, but flagged UNVERIFIED (D150 is flagged EXPERIMENTAL instead).
 */
export const SECONDARY_SOURCE_VARGA_KEYS: readonly VargaKey[] = ['D5', 'D6', 'D8', 'D11', 'D81', 'D108', 'D144']

export type D2Method = 'parashara' | 'parivritti' | 'pvrEvenReverse' | 'kashinatha' | 'suprajarama'
export type D3Method = 'parashara' | 'jagannatha' | 'parivritti' | 'somanatha'
export type VimshopakaScheme = 'shadvarga' | 'saptavarga' | 'dasavarga' | 'shodasavarga'

export interface VargaSettings {
  /** DEFAULT 'parashara' (vargas §3.1). */
  d2: { method: D2Method }
  /** DEFAULT 'parashara' (vargas §3.2). 'somanatha' is UNVERIFIED and only shown when `experimental`. */
  d3: { method: D3Method }
  /**
   * `vargas.dN.method = "parivritti"` (vargas §3.3): the generic cyclic method `(N·s + p) mod 12` applied to the
   * listed vargas (UNVERIFIED generalisation). DEFAULT [] (BPHS rules for all).
   */
  parivrittiOverride: VargaKey[]
  /** DEFAULT 'sign' (vargas §3.6). */
  d60: { countFrom: 'sign' | 'aries' }
  /** DEFAULT 'd9ThenD12' (vargas §4, UNVERIFIED). */
  d108: { method: 'd9ThenD12' | 'd12ThenD9' | 'parivritti' }
  /** DEFAULT 'd12ThenD12' (vargas §4, UNVERIFIED). */
  d144: { method: 'd12ThenD12' | 'parivritti' }
  /** DEFAULT 'ownSignForward' (vargas §4, UNVERIFIED, experimental). */
  d150: { method: 'ownSignForward' }
  /** Gate for UNVERIFIED "experimental" methods/vargas (D150, Somanatha D3), vargas §3.2/§4. DEFAULT false. */
  experimental: boolean
  /** DEFAULT ['D9'] (vargas §6). Other vargas = modern extension, UNVERIFIED. */
  vargottama: { charts: VargaKey[] }
  vimshopaka: {
    /** DISPUTED. DEFAULT 'santhanamTable' (vargas §7.1). */
    saptavargaWeights: 'santhanamTable' | 'chapter6Order'
    /** DEFAULT 'ownOrRelationship' (vargas §7.2). */
    dignityMode: 'ownOrRelationship' | 'exaltMtOwnFull'
    /** DEFAULT false (vargas §7.2). */
    includeNodes: boolean
    /** DEFAULT false (vargas §7.2, UNVERIFIED). */
    horaSpecial: boolean
    /** DEFAULT 'bphs4' (vargas §7.3), display only. */
    grading: 'bphs4' | 'santhanam8'
  }
  /** DEFAULT 'ownExaltMt' (vargas §8). */
  amsa: { goodVarga: 'ownExaltMt' | 'bphsWithArudha' }
  /** DEFAULT 'santhanam' (vargas §5.1); 'phaladeepika' = PD 3.5 list (UNVERIFIED OCR). */
  shashtiamsa: { natureSource: 'santhanam' | 'phaladeepika' }
}

/** Settings unit `vargas`: its fragment of CalcSettings. */
export interface VargaSettingsUnit {
  vargas: VargaSettings
}

/** Warning codes owned by the vargas unit (none yet; the union is the extension point for this unit). */
export type VargasWarningCode = never

/** Points that are mapped into vargas (vargas §1.4: planets, lagna, upagrahas, special lagnas). */
export type VargaPointId = PointId | SpecialPointCode

/** vargas §1.4 output record. */
export interface VargaPosition {
  varga: VargaKey
  /** Method in use, e.g. "parashara", "parivritti" (must be shown in the chart header, vargas §10). */
  method: string
  sign: SignIndex
  /** 0-based part index p. For D30 the segment index 0..4. */
  part: number
  /** N (5 segments for D30). */
  partCount: number
  /** Deity / amsa name where BPHS ch. 6 gives one (vargas §5). */
  deity?: string
  /** D30 segment lord, D2 hora lord (vargas §2.1, §2). */
  lord?: PlanetId
  /** App-convention position inside the varga sign, [0,30) (vargas §1.4; display sort key, never used in rules). */
  vargaDeg?: number
  /**
   * vargas §1.4, §1.5: the dignity of a graha in this varga sign. `computeVargas` sets it for the nine grahas in every
   * varga it charts (D1 included) and sets null for every other point (Lagna, upagrahas, special lagnas). Optional in
   * the type only for positions built outside `computeVargas` (`vargaPosition` alone does not set it).
   */
  dignity?: VargaDignity | null
}

/** D60 Shashtiamsa (vargas §5.1). */
export interface ShashtiamsaInfo {
  /** 1..60 (number in the odd-sign list). */
  number: number
  name: string
  nature: 'benefic' | 'malefic'
}

export interface VargaChart {
  key: VargaKey
  method: string
  /** True for UNVERIFIED experimental vargas/methods (vargas §3.2, §4). */
  experimental: boolean
  /** True for extras with secondary sources only (`SECONDARY_SOURCE_VARGA_KEYS`, vargas §4, §12). */
  unverified: boolean
  positions: Partial<Record<VargaPointId, VargaPosition>>
  /** Lagna sign of this varga (= positions.As.sign). */
  lagnaSign: SignIndex
}

export interface VimshopakaContribution {
  varga: VargaKey
  weight: number
  sign: SignIndex
  signLord: PlanetId
  /** Varga vishwa points 5..20 (vargas §7.2). */
  vishwa: number
  /** weight × vishwa / 20 (vargas §7.3). */
  points: number
}

export interface VimshopakaPlanet {
  /** Score in [5, 20] (vargas §7.3). */
  score: number
  /** 'bphs4' grade names or 'santhanam8' names per `vargas.vimshopaka.grading`. */
  grade: string
  contributions: VimshopakaContribution[]
}

export interface AmsaGroupPlanet {
  goodCount: number
  /** Name from vargas §8 for that count, or null for counts 0..1 / beyond the table. */
  name: string | null
  goodVargas: VargaKey[]
}

export interface VargasResult {
  charts: Partial<Record<VargaKey, VargaChart>>
  /** Vargottama per point for each varga in `vargas.vargottama.charts` (D1 sign == Dn sign; vargas §6). */
  vargottama: Partial<Record<VargaKey, Partial<Record<PointId, boolean>>>>
  shashtiamsa: Partial<Record<PointId, ShashtiamsaInfo>>
  vimshopaka: Record<VimshopakaScheme, Partial<Record<PlanetId, VimshopakaPlanet>>>
  amsaGroups: Record<VimshopakaScheme, Partial<Record<SevenPlanetId, AmsaGroupPlanet>>>
}
