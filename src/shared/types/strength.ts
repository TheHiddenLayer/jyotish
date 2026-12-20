/** Strength: ashtakavarga, shadbala, bhava bala (strength.md) and the `strength` settings unit. Unit file: types/strength (W1 owner E7b). */
import type { SevenPlanetId, SignIndex, Twelve } from './core'
import type { YuddhaDecidingRule } from './dignity'

/** strength §B11 — keys of the `strength` unit (DEFAULT first in the spec; `shadbala.yuddha` is in the yuddha unit). */
export interface StrengthCoreSettings {
  ashtakavarga: {
    /** DEFAULT 'bphs' (strength §A2). */
    bavVariant: 'bphs' | 'varahamihira' | 'bphsLiteralText'
    /** DEFAULT false; `true` is reserved/unspecified (strength §A2.3). */
    savIncludesLagna: boolean
    ekadhipatya: {
      /** DEFAULT 'makeEqual' (strength §A5). */
      emptyGreaterRule: 'makeEqual' | 'subtractOccupied'
      /** DEFAULT 'emptyToZero'. */
      equalOneOccupied: 'emptyToZero' | 'noChange'
      /** DEFAULT 'planetsLagnaNodes'. */
      occupants: 'planetsLagnaNodes' | 'planetsLagna' | 'planetsNodes' | 'planetsOnly'
    }
    /** DEFAULT 5 / 5 (strength §A6). */
    rasiMultiplier: { virgo: 5 | 6; capricorn: 5 | 6 }
    /** DEFAULT 'table' (strength §A6). */
    grahaMultiplierSet: 'table' | 'verseText'
    /** DEFAULT 'noChange' (strength §A4). */
    trikona: { twoZerosRule: 'noChange' | 'zeroThird' }
  }
  common: {
    /** DEFAULT 'bphsDefault' (strength §B0.1). */
    moolatrikonaRanges: 'bphsDefault'
    /** DEFAULT 'majority' (strength §B0.3). */
    mercuryRule: 'majority' | 'anyMalefic'
    /** DEFAULT 'nearest'. */
    mercuryTieRule: 'nearest' | 'benefic' | 'malefic'
    /** DEFAULT true. */
    nodesCountForMercury: boolean
  }
  /** DISPUTED. DEFAULT 'bphsAdditive' (strength §B0.4). */
  drishti: { specialModel: 'bphsAdditive' | 'bphsVerse' | 'pvrOverride' }
  shadbala: {
    saptavargaja: {
      /** DEFAULT 'bphs'. */
      points: 'bphs' | 'raman'
      /** DEFAULT 'd1Degrees'. */
      moolatrikonaScope: 'd1Degrees' | 'd1Sign' | 'allVargasSign'
      /** DEFAULT 'd1'. */
      temporalBasis: 'd1' | 'eachVarga'
    }
    /** DEFAULT 'rasi'. */
    kendradi: { houseBasis: 'rasi' | 'bhava' }
    /** DEFAULT 'bphs'. */
    drekkanaOrder: 'bphs' | 'raman'
    /** DEFAULT 'cusps'. */
    dig: { reference: 'cusps' | 'equalHouse' }
    /** DEFAULT 'apparent'. */
    natonnata: { timeBasis: 'apparent' | 'localMean' }
    /** DEFAULT 'bphs'. */
    sunMoonCheshta: 'bphs' | 'raman'
    /**
     * DISPUTED (strength §B3.2). DEFAULT 'alwaysBenefic' (the Moon takes her phase value x = fold(Mo − Su)/3 in both
     * pakṣas; plan D1′); 'ramanAshtami' is Raman §53 (benefic iff 84° ≤ Mo − Su < 264°). Settings stored before the
     * defaults epoch keep 'byNature' until the user adopts the change (D21).
     */
    paksha: { moonMode: 'alwaysBenefic' | 'ramanAshtami' | 'byNature' }
    /** DISPUTED. DEFAULT 'elapsed'. */
    abdaMasa: { aharganaCount: 'elapsed' | 'inclusive' }
    /** DEFAULT 'equal'. */
    hora: { mode: 'equal' | 'unequal' }
    /** DEFAULT 'ramanTable24'. */
    ayana: { method: 'ramanTable24' | 'bphsKhanda' | 'trueDeclination' }
    cheshta: {
      /** DEFAULT 'meeus' ('suryaSiddhanta' reserved). */
      meanModel: 'meeus' | 'suryaSiddhanta'
      /** DEFAULT 'kendra' ('motionState' reserved). */
      method: 'kendra' | 'motionState'
    }
    /** DEFAULT true. */
    drik: { jupiterMercuryFull: boolean }
    /** DEFAULT 'bphs'. */
    required: 'bphs' | 'sun5'
  }
  /** DEFAULT 'geometric' (strength §B8). */
  ishtaKashta: { method: 'geometric' | 'bphsRashmi' }
  bhavaBala: {
    /** DEFAULT 'sripati' (strength §B9.1). */
    bhavaSystem: 'sripati' | 'equalFromLagna' | 'wholeSign'
    /** DEFAULT 'dual'. */
    twilightSigns: 'dual' | 'ubhayodaya'
    /** DEFAULT 24. */
    twilightMinutes: number
  }
}

/** Settings unit `strength`: its fragment of CalcSettings. */
export interface StrengthSettingsUnit {
  strength: StrengthCoreSettings
}

/** Ashtakavarga contributor: the seven grahas and the Lagna (strength §A1; spec writes `La`). */
export type AvContributor = SevenPlanetId | 'As'

export interface AshtakavargaResult {
  /** BAV per target planet, indexed by sign (0..8 each). */
  bav: Record<SevenPlanetId, Twelve<number>>
  /** SAV = Σ BAV (0..56 per sign, total 337). */
  sav: Twelve<number>
  /** prastara[target][contributor][sign] ∈ {0,1}. */
  prastara: Record<SevenPlanetId, Record<AvContributor, Twelve<number>>>
  /** After Trikona shodhana (strength §A4). */
  trikona: Record<SevenPlanetId, Twelve<number>>
  /** After Ekadhipatya shodhana (strength §A5). */
  ekadhipatya: Record<SevenPlanetId, Twelve<number>>
  /** Shodhya pinda (strength §A6). */
  pinda: Record<SevenPlanetId, { rasi: number; graha: number; shodhya: number }>
  /** Invariant check results (strength §A3); false raises an INVARIANT_VIOLATION warning. */
  invariantsOk: boolean
  /**
   * Row totals the BAV table in force must give (strength §A2.2): BPHS 48/49/39/54/56/52/39 = SAV 337, or Ju 54 =
   * SAV 335 under `bavVariant = bphsLiteralText`. The display asserts against these (display §8.4a).
   */
  expectedTotals: { bav: Record<SevenPlanetId, number>; sav: number }
  /**
   * AV2 (IR-AV §3): per target in SEVEN order, 12 records in sign order; branch ids of §3.2–§3.3; absent when the birth
   * time is unknown (§3.5). `nodes`: the pair's branch and value without the nodes as occupants, where that differs
   * (S §A5 UNVERIFIED; IR-AV §3.4).
   */
  shodhanaTrace?: Record<
    string,
    {
      sign: number
      trikona: { branch: string; before: number; after: number }
      ekadhipatya: { branch: string; before: number; after: number; nodes?: { counted: ('Ra' | 'Ke')[]; branch: string; after: number } }
    }[]
  >
  /**
   * AV3 (IR-AV §4): target → contributor → houses: the table in force, houses ascending; rotated by each contributor's
   * sign it is `prastara`.
   */
  bavOffsets?: { variant: 'bphs' | 'varahamihira' | 'bphsLiteralText'; table: Record<string, Record<string, number[]>> }
  /**
   * AV3 (IR-AV §4.1, ruling C92): true iff every `bavOffsets.table[T][C]` is strictly ascending houses in 1…12 and,
   * turned by C's sign, is exactly `prastara[T][C]`, for every target and contributor. Set wherever `bavOffsets` is;
   * the Kakṣyā Field offers its Stamp only where it is true.
   */
  bavOffsetsHold?: boolean
  /** AV4: the classical sources of the kakṣyā order (IR-AV §5). */
  kakshyaSource?: string
}

/** Shadbala components in virupas (strength §B1–B7). */
export interface ShadbalaPlanet {
  uchcha: number
  saptavargaja: number
  /** Per-varga points in the order D1, D2, D3, D7, D9, D12, D30. */
  saptavargajaByVarga: number[]
  ojayugma: number
  kendradi: number
  drekkana: number
  sthana: number
  dig: number
  natonnata: number
  paksha: number
  tribhaga: number
  abda: number
  masa: number
  vara: number
  hora: number
  ayana: number
  yuddha: number
  kala: number
  cheshta: number
  naisargika: number
  drik: number
  total: number
  rupas: number
  /** Required total (virupas) per `strength.shadbala.required`. */
  required: number
  /** total / required. */
  ratio: number
  ishta: number
  kashta: number
  /** Cheshta kendra in degrees (Ma..Sa), else null. */
  cheshtaKendra: number | null
}

export interface BhavaBalaRow {
  bhava: number
  madhya: number
  sign: SignIndex
  digClass: 'nara' | 'chatushpada' | 'keeta' | 'jalachara'
  adhipati: number
  dig: number
  drishti: number
  occupation: number
  dayNight: number
  total: number
}

/** One planetary war as Shadbala applied it (strength §B3.6), in the order of `DignityResult.yuddha`. */
export interface ShadbalaYuddha {
  victor: SevenPlanetId
  loser: SevenPlanetId
  /** Δ in virupas (≥ 0): added to the victor's Yuddha bala, subtracted from the loser's. */
  amount: number
  /** Echo of `YuddhaPair.rule`: the astro-core §7.4 step that decided the victor. */
  rule: YuddhaDecidingRule
}

export interface StrengthResult {
  /**
   * null when strength §B3.0 does not define the birth's Vedic-day context (no sunrise or sunset, or a night birth with
   * no next sunrise): one `SUNRISE_POLAR` warning says which event is missing. Day births need no next sunrise.
   */
  shadbala: Record<SevenPlanetId, ShadbalaPlanet> | null
  bhavaBala: BhavaBalaRow[] | null
  /** Context values used (strength §B12 "Derived" rows); null exactly when `shadbala` is null. */
  context: {
    abdaLord: SevenPlanetId | null
    masaLord: SevenPlanetId | null
    varaLord: SevenPlanetId | null
    horaLord: SevenPlanetId | null
    birthTimeClass: 'day' | 'night' | 'twilight' | null
    /** Creation ahargana A (strength §B3.4, "elapsed" count) of the civil date at the place. */
    ahargana?: number
    /**
     * Benefic (+1) / malefic (−1) nature (strength §B0.3) used by Drik bala, Bhava drishti and the Paksha bala of every
     * planet but the Moon, whose own Paksha bala follows `moonPakshaBenefic` (§B3.2).
     */
    nature?: Record<SevenPlanetId, 1 | -1>
    /** Tribhaga period and part index 0..2 (strength §B3.3). */
    tribhaga?: { period: 'day' | 'night'; part: number } | null
    /** Hora index k counted from the Vedic-day sunrise (strength §B3.4). */
    horaIndex?: number | null
    /** Planetary wars (strength §B3.6), taken from `DignityResult.yuddha`; empty when there is none. */
    yuddha?: ShadbalaYuddha[]
    /** Echo of `strength.shadbala.paksha.moonMode` used for the Moon's own Paksha bala (strength §B3.2). */
    moonPakshaMode?: StrengthCoreSettings['shadbala']['paksha']['moonMode']
    /**
     * Whether that mode gave the Moon x rather than 60 − x for its own Paksha bala (strength §B3.2); always true under
     * 'alwaysBenefic'. Not the Moon's nature for aspects or for Mercury (`nature.Mo`, §B0.3).
     */
    moonPakshaBenefic?: boolean
  } | null
}

/** Warning codes owned by the strength unit (none yet; the union is the extension point for this unit). */
export type StrengthWarningCode = never
