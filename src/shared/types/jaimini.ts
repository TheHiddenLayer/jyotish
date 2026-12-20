/**
 * Jaimini: karakas, arudhas, special lagnas, upagrahas, tara, avasthas (jaimini-misc §6–11), and the `jaimini` and
 * `avastha` settings units. Unit file: types/jaimini (W1 owner E8; the avastha/Deeptadi contract is used by E7c).
 */
import type { JdUt, PlanetId, SignIndex } from './core'
import type { VargaKey } from './vargas'

/** jaimini-misc §0.3 keys of the `jaimini` unit (node type is consumed from `core.nodes.type`). */
export interface JaiminiCoreSettings {
  dignity: {
    /** DEFAULT 'bphsSplit' (jaimini-misc §2.4). */
    exaltationScope: 'bphsSplit' | 'wholeSign'
    /** DEFAULT 'bphs47' (jaimini-misc §2.3). */
    nodeScheme: 'bphs47' | 'bphs47AltOwn' | 'pvr' | 'none'
    /** DEFAULT 'panchadha' (jaimini-misc §2.4). */
    relationshipMode: 'panchadha' | 'naisargika'
  }
  /** DEFAULT 'seventhOnly' (jaimini-misc §4.1). */
  drishti: { nodes: 'seventhOnly' | 'none' | 'jupiterLike' }
  karaka: {
    /** DEFAULT 'eight' (jaimini-misc §6.1). */
    scheme: 'eight' | 'sevenNoPitri' | 'sevenMatruPutraSame'
    /** DEFAULT 'full' (jaimini-misc §6.1). */
    tiePrecision: 'full' | 'arcsecond'
  }
  arudha: {
    /** DEFAULT 'bphs' (jaimini-misc §7.1). */
    exceptions: 'bphs' | 'none'
    /** DEFAULT 'pvrStrength' (jaimini-misc §7.3). */
    coLord: 'pvrStrength' | 'parashariSingle'
    /** DEFAULT 'twelfth' (jaimini-misc §7). */
    upapadaHouse: 'twelfth' | 'byLagnaParity'
  }
  /** DEFAULT 'civil24min' (jaimini-misc §8). */
  specialLagna: { ghatiUnit: 'civil24min' | 'vedicDay' }
  varnada: {
    /** DEFAULT 'signParity' (jaimini-misc §8.4). */
    addSubBy: 'signParity' | 'countParity'
    /** DISPUTED. DEFAULT 'lagnaParity' (jaimini-misc §8.4 / review change 3). */
    finalCountBy: 'lagnaParity' | 'resultParity'
  }
  /** DEFAULT 'birth' (jaimini-misc §8.6). */
  pranapada: { sunAt: 'birth' | 'sunrise' }
  upagraha: {
    /** DEFAULT 'bphsEighth' (jaimini-misc §9.2). */
    portionLordless: 'bphsEighth' | 'afterSaturn'
    /** DEFAULT 'start' (BPHS 3.70; jaimini-misc §9.3.2). */
    gulikaPoint: 'start' | 'middle' | 'end'
    /**
     * DEFAULT 'middle', the Jagannātha Horā convention per secondary sources only (jaimini-misc §9.3.2–§9.3.3, §15
     * item 1; settings written before defaults epoch 1 keep 'start' until the user adopts the change).
     * 'keralaGhatiTable': Phaladīpikā 25.2 / Prasna Mārga. 'end': no source located (UNVERIFIED, §15 item 8).
     */
    mandiPoint: UpagrahaMandiPoint
    /**
     * DEFAULT 'middle' (PVR §4.3) — Kaala, Mrityu, Ardhaprahara, Yamaghantaka. 'start': PVR fn. 9. 'end': no source
     * located (UNVERIFIED, jaimini-misc §15 item 16).
     */
    kalaVelaPoint: 'middle' | 'start' | 'end'
  }
}

/** Where Māndi rises (jaimini-misc §9.3.1): a point of Saturn's part, or the Kerala ghaṭikā table. */
export type UpagrahaMandiPoint = 'middle' | 'start' | 'end' | 'keralaGhatiTable'

/**
 * A named (`gulikaPoint`, `mandiPoint`) pair (jaimini-misc §9.3.3). A preset is not a stored key: applying one sets
 * the two keys, and the current pair maps back to a preset or to none ("Custom").
 */
export type UpagrahaPreset = 'jhora' | 'pvrBook' | 'bphsSynonym'

/** Settings unit `jaimini`: its fragment of CalcSettings (`jaimini.yuddha` is in the yuddha unit, `jaimini.avastha` in the avastha unit). */
export interface JaiminiSettingsUnit {
  jaimini: JaiminiCoreSettings
}

/** Dīptādi rule set (plan E7 item 6): BPHS ch. 45 (nine states) or Phaladeepika ch. 3. */
export type DeeptadiScheme = 'bphs45' | 'phaladeepika3'

/** Settings unit `avastha` (src/shared/settings/avastha.ts): its fragment of CalcSettings. */
export interface AvasthaSettingsUnit {
  jaimini: {
    avastha: {
      /** DEFAULT 'bphs45' (plan E7 item 6). */
      deeptadiScheme: DeeptadiScheme
    }
  }
}

/** Warning codes owned by the jaimini unit. */
export type JaiminiWarningCode =
  | 'KARAKA_TIE' //                   two or more grahas tie for a chara karaka; every tied candidate is listed (jaimini-misc §6.1)
  | 'UPAGRAHA_CONVENTION' //          info: which point of Saturn's part Gulika and Māndi are (they differ; jaimini-misc §9.3.3)

export type KarakaCode = 'AK' | 'AmK' | 'BK' | 'MK' | 'PiK' | 'PK' | 'GK' | 'DK' | 'MK/PK'

export interface KarakaAssignment {
  karaka: KarakaCode
  /** null = vacant ("use sthira karaka", jaimini-misc §6.1). */
  planet: PlanetId | null
  /** Advancement used (degInSign; Rahu 30 − degInSign). */
  advancement: number | null
}

/**
 * Kārakāṃśa (jaimini-misc §6.2): the navāṃśa sign of the Ātmakāraka, from the same `vargaSign(lon, 'D9')` the vargas
 * module uses, with the graha's actual longitude (Rāhu included; his `30 − d` only ranks the kārakas). On an AK tie
 * every tied graha is a candidate, in the order Su Mo Ma Me Ju Ve Sa Ra (`ambiguous`, with a `KARAKA_TIE` warning of
 * severity `warning`); the list is never empty. Svāṃśa is not reported separately.
 */
export interface KarakamshaInfo {
  candidates: { planet: PlanetId; d9Sign: SignIndex }[]
  /** candidates.length > 1. */
  ambiguous: boolean
  /** 'jaimini.karakamsha.rath-pvr' (the tradition the definition comes from; no setting). */
  ruleId: string
}

export interface KarakasResult {
  scheme: JaiminiCoreSettings['karaka']['scheme']
  assignments: KarakaAssignment[]
  byPlanet: Partial<Record<PlanetId, KarakaCode>>
  /**
   * Always present in engine output (jaimini-misc §6.2; `charaKarakas` computes it). Optional in the type only because
   * a karaka ranking from advancements alone (`karakasFromAdvancement`) has no longitudes to place in the navāṃśa, and
   * the renderer mock does not fill it; consumers show "—" when it is absent.
   */
  karakamsha?: KarakamshaInfo
  /**
   * JA3 (IR-JA §4): the assignments under each other scheme, in enum order, from the same longitudes and tie precision;
   * set only for a known birth time.
   */
  alternates?: { scheme: KarakasResult['scheme']; assignments: KarakaAssignment[] }[]
}

export interface ArudhaPada {
  /** 1..12 (A1 = AL, A12 = UL under 'twelfth'). */
  house: number
  sign: SignIndex
  /** Lord used for the house sign (after co-lord resolution, jaimini-misc §7.3). */
  lordUsed: PlanetId
  /** True if the BPHS 29.4–5 "10th from" exception was applied. */
  exceptionApplied: boolean
}

/** Lord chosen for Scorpio (7) / Aquarius (10) in arudha computation (jaimini-misc §7.3). */
export interface CoLordResolution {
  sign: 7 | 10
  lord: PlanetId
  /** [Parashari single lord, co-lord]: [Ma, Ke] for Sc, [Sa, Ra] for Aq. */
  candidates: [PlanetId, PlanetId]
  /** Deciding PVR §15.5.1 rule 0..5, 'fallback' ([IMPL] single lord), or 'parashariSingle' (setting). */
  rule: 0 | 1 | 2 | 3 | 4 | 5 | 'fallback' | 'parashariSingle'
}

/** The twelve bhava arudhas of one chart (D1, or a varga with its own lagna and longitudes). */
export interface ArudhaSet {
  padas: ArudhaPada[]
  /** Arudha Lagna sign (A1). */
  al: SignIndex
  /** Upapada sign per `arudha.upapadaHouse`. */
  ul: SignIndex
  /** Which pada is the Upapada: 12 (A12) or 2 (A2, `byLagnaParity` with an even lagna). */
  ulHouse: 2 | 12
  /** Co-lord resolution for Scorpio and Aquarius (jaimini-misc §7.3). */
  coLords: { scorpio: CoLordResolution; aquarius: CoLordResolution }
}

export interface ArudhasResult extends ArudhaSet {
  /**
   * The ārūḍhas of every charted varga (jaimini-misc §7.4): one set per key of `vargas.charts`, from that varga's lagna
   * sign and the varga signs of the grahas (co-lord rule 5 reads `vargaDeg`). `byVarga.D1` deep-equals the top-level
   * set. Each set carries its own `ulHouse` (from that varga's lagna parity). Set by the chart pipeline once the vargas
   * exist (`computeVargaArudhas`); absent in a set computed without them.
   */
  byVarga?: Partial<Record<VargaKey, ArudhaSet>>
}

/** Chart-label codes for special points (display §2.5). */
export type SpecialPointCode =
  | 'HL'
  | 'GL'
  | 'BL'
  | 'SL'
  | 'PP'
  | 'Md'
  | 'Gk'
  | 'Dh'
  | 'Vy'
  | 'Pv'
  | 'IC'
  | 'UK'
  | 'Kl'
  | 'Mr'
  | 'Ap'
  | 'Yg'

export interface SpecialLagnasResult {
  /**
   * Sunrise that starts the Vedic day of birth (jaimini-misc §8), or null when the Vedic day has no usable sunrise
   * (`VedicDay.flags.ishta` false, §8.7).
   */
  sunriseJdUt: JdUt | null
  /** Elapsed minutes since that sunrise (null exactly when `sunriseJdUt` is). */
  elapsedMinutes: number | null
  /**
   * Ghatis elapsed under `specialLagna.ghatiUnit`. This and the four sunrise-based lagnas below are null when §8.7
   * says so: no usable sunrise, or `vedicDay` ghaṭīs on a day without a next sunrise.
   */
  ghatis: number | null
  bhava: number | null
  hora: number | null
  ghati: number | null
  /** Varnada lagna — sign only (jaimini-misc §8.4). */
  varnadaSign: SignIndex | null
  /** Sree lagna (PVR §5.7; UNVERIFIED classically). */
  sree: number | null
  /** Pranapada (BPHS 3.71–74). */
  pranapada: number | null
}

export interface TimeUpagraha {
  lon: number
  /** Instant whose ascendant gives the longitude. */
  instantJdUt: JdUt
  /** Portion number 1..8 within the day/night: the lord's portion (Māndi `keralaGhatiTable`: Saturn's, which holds it). */
  portion: number
  night: boolean
}

export interface UpagrahasResult {
  /** Sun-based aprakasha grahas (BPHS 3.61–64). */
  dhuma: number
  vyatipata: number
  parivesha: number
  indrachapa: number
  upaketu: number
  /**
   * Time-based (BPHS 3.66–70; PVR §4.3; jaimini-misc §9.3). null unless the birth is a day birth (sunrise and sunset
   * exist) or a night birth whose night has a next sunrise (§9.4).
   */
  gulika: TimeUpagraha | null
  mandi: TimeUpagraha | null
  kaala: TimeUpagraha | null
  mrityu: TimeUpagraha | null
  ardhaprahara: TimeUpagraha | null
  yamaghantaka: TimeUpagraha | null
  /**
   * `gulikaPoint === mandiPoint` (jaimini-misc §9.3.3): Gulika and Māndi are then the same point bit for bit (or both
   * null), and the UI shows one row. Reported for every chart, polar ones included. Optional in the type only because
   * the renderer mock does not fill it.
   */
  gulikaEqualsMandi?: boolean
}

export type TaraName =
  | 'Janma'
  | 'Sampat'
  | 'Vipat'
  | 'Kshema'
  | 'Pratyari'
  | 'Sadhana'
  | 'Naidhana'
  | 'Mitra'
  | 'ParamaMitra'

export interface TaraInfo {
  /** Inclusive count from the janma nakshatra, 1..27 (jaimini-misc §10.2). */
  count: number
  /** 1..9 */
  tara: number
  name: TaraName
}

export type BaladiAvastha = 'BALA' | 'KUMARA' | 'YUVA' | 'VRIDDHA' | 'MRITA'
export type JagradadiAvastha = 'JAGRAT' | 'SWAPNA' | 'SUSHUPTI' | 'UNDEFINED'

/** State keys of the BPHS ch. 45 Dīptādi scheme (display §2.5 names, keyed by value: `DEEPTADI_NAMES`). */
export type DeeptadiBphs45Key = 'dipta' | 'svastha' | 'pramudita' | 'shanta' | 'dina' | 'vikala' | 'duhkhita' | 'khala' | 'kopa'

/**
 * One graha's Dīptādi state (plan E7 item 6). Keys are value-keyed per scheme (the BPHS keys are
 * `DeeptadiBphs45Key`; the Phaladeepika ch. 3 keys are defined with that scheme's verified table, VER-014), and the
 * engine supplies the names so no renderer table has to track the scheme.
 */
export interface DeeptadiState {
  key: string
  iast: string
  devanagari: string
  /** Rule that assigned the state (precedence documented in the spec: combust/Kopa overrides). */
  ruleId: string
  /**
   * `phaladeepika3` only (jaimini-misc §11.3.1): the state rests on the UNVERIFIED varga test of Śānta and Khala
   * (§11.3.9 Q6): the other verdict would resolve to another state. Absent otherwise.
   */
  restsOnVargaTest?: true
}

export interface DeeptadiResult {
  scheme: DeeptadiScheme
  /** null for the nodes (UNDEFINED) and wherever an input is undefined. */
  byPlanet: Record<PlanetId, DeeptadiState | null>
}

export interface AvasthasResult {
  baladi: Record<PlanetId, BaladiAvastha>
  jagradadi: Record<PlanetId, JagradadiAvastha>
  /**
   * Dīptādi states under `jaimini.avastha.deeptadiScheme` (jaimini-misc §11.3.1). `computeChart` always sets it: the
   * Dīptādi seam (src/engine/deeptadi.ts `chartDeeptadi`) runs after the natures. The key stays optional because
   * `computeAvasthas` (src/engine/dignity.ts) builds this record before that seam can run (the seam reads the chart's
   * natures, combustion, relationships and graha yuddha), and because a result built without the seam (the renderer's
   * offline engine mock) has none. Display then leads with Bālādi (display §2.5).
   */
  deeptadi?: DeeptadiResult
}
