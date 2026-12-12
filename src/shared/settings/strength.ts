/**
 * Settings unit `strength`: `strength.*` (strength §B11) except `strength.shadbala.yuddha` (unit `yuddha`).
 * W1 owner E7b.
 */
import type { StrengthSettingsUnit } from '../types'
import type { DefaultChange, RemovedKey, Upgrades } from './schema'
import { bool, e, g, num } from './schema'

export const DEFAULTS: StrengthSettingsUnit = {
  // spec strength §B11
  strength: {
    ashtakavarga: {
      bavVariant: 'bphs',
      savIncludesLagna: false,
      ekadhipatya: { emptyGreaterRule: 'makeEqual', equalOneOccupied: 'emptyToZero', occupants: 'planetsLagnaNodes' },
      rasiMultiplier: { virgo: 5, capricorn: 5 },
      grahaMultiplierSet: 'table',
      trikona: { twoZerosRule: 'noChange' },
    },
    common: {
      moolatrikonaRanges: 'bphsDefault',
      mercuryRule: 'majority', // DISPUTED
      mercuryTieRule: 'nearest',
      nodesCountForMercury: true,
    },
    drishti: { specialModel: 'bphsAdditive' }, // DISPUTED
    shadbala: {
      saptavargaja: { points: 'bphs', moolatrikonaScope: 'd1Degrees', temporalBasis: 'd1' },
      kendradi: { houseBasis: 'rasi' },
      drekkanaOrder: 'bphs',
      dig: { reference: 'cusps' },
      natonnata: { timeBasis: 'apparent' },
      sunMoonCheshta: 'bphs',
      paksha: { moonMode: 'alwaysBenefic' }, // DISPUTED; strength §B3.2 (existing settings keep 'byNature': DEFAULT_CHANGES)
      abdaMasa: { aharganaCount: 'elapsed' }, // DISPUTED
      hora: { mode: 'equal' },
      ayana: { method: 'ramanTable24' },
      cheshta: { meanModel: 'meeus', method: 'kendra' },
      drik: { jupiterMercuryFull: true }, // DISPUTED
      required: 'bphs',
    },
    ishtaKashta: { method: 'geometric' },
    bhavaBala: { bhavaSystem: 'sripati', twilightSigns: 'dual', twilightMinutes: 24 },
  },
}

export const SCHEMA = g({
  strength: g({
    ashtakavarga: g({
      bavVariant: e('bphs', 'varahamihira', 'bphsLiteralText'),
      savIncludesLagna: bool,
      ekadhipatya: g({
        emptyGreaterRule: e('makeEqual', 'subtractOccupied'),
        equalOneOccupied: e('emptyToZero', 'noChange'),
        occupants: e('planetsLagnaNodes', 'planetsLagna', 'planetsNodes', 'planetsOnly'),
      }),
      rasiMultiplier: g({ virgo: e(5, 6), capricorn: e(5, 6) }),
      grahaMultiplierSet: e('table', 'verseText'),
      trikona: g({ twoZerosRule: e('noChange', 'zeroThird') }),
    }),
    common: g({
      moolatrikonaRanges: e('bphsDefault'),
      mercuryRule: e('majority', 'anyMalefic'),
      mercuryTieRule: e('nearest', 'benefic', 'malefic'),
      nodesCountForMercury: bool,
    }),
    drishti: g({ specialModel: e('bphsAdditive', 'bphsVerse', 'pvrOverride') }),
    shadbala: g({
      saptavargaja: g({
        points: e('bphs', 'raman'),
        moolatrikonaScope: e('d1Degrees', 'd1Sign', 'allVargasSign'),
        temporalBasis: e('d1', 'eachVarga'),
      }),
      kendradi: g({ houseBasis: e('rasi', 'bhava') }),
      drekkanaOrder: e('bphs', 'raman'),
      dig: g({ reference: e('cusps', 'equalHouse') }),
      natonnata: g({ timeBasis: e('apparent', 'localMean') }),
      sunMoonCheshta: e('bphs', 'raman'),
      paksha: g({ moonMode: e('alwaysBenefic', 'ramanAshtami', 'byNature') }),
      abdaMasa: g({ aharganaCount: e('elapsed', 'inclusive') }),
      hora: g({ mode: e('equal', 'unequal') }),
      ayana: g({ method: e('ramanTable24', 'bphsKhanda', 'trueDeclination') }),
      cheshta: g({ meanModel: e('meeus', 'suryaSiddhanta'), method: e('kendra', 'motionState') }),
      drik: g({ jupiterMercuryFull: bool }),
      required: e('bphs', 'sun5'),
    }),
    ishtaKashta: g({ method: e('geometric', 'bphsRashmi') }),
    bhavaBala: g({
      bhavaSystem: e('sripati', 'equalFromLagna', 'wholeSign'),
      twilightSigns: e('dual', 'ubhayodaya'),
      twilightMinutes: num(0, 120),
    }),
  }),
})

export const UPGRADES: Upgrades = {}

/**
 * Epoch 1 (strength §B3.2, plan D1′): the Moon's own Pakṣa bala takes her phase value x in both pakṣas
 * ('alwaysBenefic') for fresh installs. A stored 'byNature' (the earlier default) is kept, and computes as before, until
 * the user adopts the change (D21).
 */
export const DEFAULT_CHANGES: readonly DefaultChange[] = [
  {
    key: 'strength.shadbala.paksha.moonMode',
    from: 'byNature',
    to: 'alwaysBenefic',
    epoch: 1,
    rationale:
      "The Moon's Pakṣa bala now follows her phase through the whole month: (Moon − Sun, folded to 180°) ÷ 3, greatest at Full Moon and least at New Moon. The previous default counted a waning Moon as a malefic and gave her 60 minus that value, so her Ṣaḍbala fell by 120 virūpas at every Full Moon and at every New Moon. Charts with a waning Moon (about half) change: just after Full Moon the Moon gains up to 120 virūpas, and just before New Moon she loses up to 120. The Bhāva bala of any house whose middle lies in Cancer, her sign, changes by the same amount. Her nature for aspects and for Mercury is unchanged: a waning Moon is still a malefic there.",
    // One `;` part per source (the notice's Technical details name each in full). The BPHS part is an inference, not a
    // statement of the rule, and is spelt out because only a bare `BPHS <verse>` part is expanded there (strength §B3.2).
    source:
      'strength §B3.2; B. V. Raman, Graha and Bhava Balas, ch. XI Summary, p. 106 (its section 53, p. 38, gives the Aṣṭamī rule); Bṛhat Parāśara Horā Śāstra 27.18 with 28.3–4 (inference); Anil Kumar Jain and B. R. Tamar, A Text Book on Shadbala (AIFAS), Table XV, p. 25, for the value it gives a waning Moon (its stated rule, pp. 18–19, is Aṣṭamī to Aṣṭamī)',
  },
]

export const REMOVED: readonly RemovedKey[] = []
