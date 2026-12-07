/**
 * Settings catalogue for the Settings view: every CalcSettings key (types.ts / src/engine/settings.ts) grouped by
 * spec, with a description and the spec section that defines it. DISPUTED / UNVERIFIED items are flagged exactly as
 * the specs flag them; the first option of each enum is the spec DEFAULT.
 */
import { AYANAMSA_MODES } from '@shared/constants'

export type SettingKind = 'enum' | 'number' | 'boolean' | 'enumArray' | 'fixed'

export interface SettingOption {
  value: string | number
  label: string
  note?: string
}

export interface SettingMeta {
  /** Dotted path inside CalcSettings, e.g. "core.ayanamsa.mode". */
  path: string
  label: string
  help: string
  cite: string
  kind: SettingKind
  options?: SettingOption[]
  min?: number
  max?: number
  step?: number
  integer?: boolean
  disputed?: boolean
  unverified?: boolean
  /** The UI shows but does not change it (e.g. ambiguityResolution is fixed to 'ask' in the UI, astro-core §4.3). */
  readOnly?: boolean
}

export interface SettingGroup {
  id: string
  title: string
  spec: string
  items: SettingMeta[]
}

type Opt = string | number | [string | number, string] | [string | number, string, string]

function opts(list: readonly Opt[]): SettingOption[] {
  return list.map((o) => {
    if (Array.isArray(o)) return { value: o[0], label: o[1], ...(o[2] ? { note: o[2] } : {}) }
    return { value: o, label: String(o) }
  })
}

function en(path: string, label: string, cite: string, help: string, options: readonly Opt[], flags: Partial<SettingMeta> = {}): SettingMeta {
  return { path, label, cite, help, kind: 'enum', options: opts(options), ...flags }
}
function nm(path: string, label: string, cite: string, help: string, min: number, max: number, step: number, flags: Partial<SettingMeta> = {}): SettingMeta {
  return { path, label, cite, help, kind: 'number', min, max, step, ...flags }
}
function bo(path: string, label: string, cite: string, help: string, flags: Partial<SettingMeta> = {}): SettingMeta {
  return { path, label, cite, help, kind: 'boolean', ...flags }
}
function fx(path: string, label: string, cite: string, help: string): SettingMeta {
  return { path, label, cite, help, kind: 'fixed', readOnly: true }
}

export const VARGA_OPTIONS = [
  'D1', 'D2', 'D3', 'D4', 'D7', 'D9', 'D10', 'D12', 'D16', 'D20', 'D24', 'D27', 'D30', 'D40', 'D45', 'D60',
  'D5', 'D6', 'D8', 'D11', 'D81', 'D108', 'D144', 'D150',
]

const orbItems: SettingMeta[] = (['Mo', 'Ma', 'Me', 'Ju', 'Ve'] as const).flatMap((p) => [
  nm(`core.combustion.orbs.${p}.direct`, `${p} orb (direct)`, 'astro-core §7.2', `Combustion orb in degrees for ${p} when direct (strict <). Default table SS 9.6–9.9 / Phaladeepika.`, 0, 30, 0.5),
  nm(`core.combustion.orbs.${p}.retrograde`, `${p} orb (retrograde)`, 'astro-core §7.2', `Orb used for ${p} when retrograde (only when "use retrograde orbs" is on).`, 0, 30, 0.5),
])

export const CALC_SETTING_GROUPS: readonly SettingGroup[] = [
  {
    id: 'core',
    title: 'Positions, time and houses',
    spec: 'astro-core.md',
    items: [
      en('core.ayanamsa.mode', 'Ayanāṃśa', 'astro-core §2.3–2.4', 'Sidereal zodiac reference (Swiss Ephemeris sidereal mode). Lahiri is the official Indian (Rashtriya Panchang) value.', AYANAMSA_MODES.map((m) => [m, m] as [string, string])),
      en('core.ayanamsa.display', 'Ayanāṃśa shown', 'astro-core §2.2', 'Which ayanāṃśa value is DISPLAYED. Never affects positions.', [['true', 'True (with nutation)'], ['mean', 'Mean']]),
      nm('core.ayanamsa.userT0JdTt', 'User ayanāṃśa epoch (JD TT)', 'SE-PRG 11.1', 'Reference epoch t0; used only with ayanāṃśa mode USER.', 2378496.548, 2597641.493, 0.5),
      nm('core.ayanamsa.userAyanT0Deg', 'User ayanāṃśa at epoch (°)', 'SE-PRG 11.1', 'Ayanāṃśa value at t0; used only with mode USER.', -360, 360, 0.000001),
      en('core.nodes.type', 'Lunar nodes', 'astro-core §3.2', 'Mean or true (osculating) Rāhu/Ketu.', [['mean', 'Mean'], ['true', 'True']]),
      bo('core.nodes.alwaysRetrograde', 'Nodes always retrograde', 'astro-core §3.2', 'Report Rāhu/Ketu as retrograde regardless of the sign of their speed.'),
      bo('core.positions.topocentric', 'Topocentric positions', 'astro-core §2.1', 'Default is geocentric. Topocentric charts are labelled as such.'),
      en('core.time.mode', 'Default time mode for new charts', 'astro-core §4.1', 'How wall time becomes UT. A saved chart keeps its own mode.', [['zone', 'IANA time zone'], ['fixedOffset', 'Fixed UTC offset'], ['lmt', 'Local Mean Time']]),
      en('core.time.lmtPolicy', 'LMT era policy', 'astro-core §4.4', 'When the IANA zone is in its LMT era: use the birthplace longitude (lon × 4 min) or keep the zone\'s LMT line.', [['birthplaceLongitude', 'Birthplace longitude'], ['zoneLmt', 'IANA zone LMT']]),
      en('core.time.ambiguityResolution', 'Ambiguous / skipped wall times', 'astro-core §4.3', 'The UI always asks the user to choose (never picks silently). Batch tools may use earlier/later.', [['ask', 'Ask'], ['earlier', 'Earlier'], ['later', 'Later']], { readOnly: true }),
      en('core.time.jdConversion', 'UTC → JD conversion', 'astro-core §4.1', 'utcToJd handles leap seconds / ΔT correctly; julday is the legacy path (adds a warning).', [['utcToJd', 'swe_utc_to_jd'], ['julday', 'swe_julday (legacy)']]),
      bo('core.time.indiaHistoricalWarning', 'Indian historical time warning', 'astro-core §4.5', 'Before 1956 offer Calcutta / Bombay / Madras / War-time offsets for Indian-subcontinent zones.'),
      fx('core.houses.rasiChart', 'Rāśi chart houses', 'astro-core §5.2', 'Fixed: whole-sign houses for chart placement.'),
      en('core.houses.bhavaSystem', 'Bhāva system', 'astro-core §5.3', 'Cusp system for bhāva madhya/sandhi tables.', [['sripati', 'Śrīpati'], ['equalMadhya', 'Equal from madhya'], ['placidus', 'Placidus'], ['porphyry', 'Porphyry']]),
      en('core.houses.chalitSystem', 'Bhāva chalit system', 'astro-core §5.3', 'Defaults to the bhāva system.', [['sameAsBhavaSystem', 'Same as bhāva system'], ['sripati', 'Śrīpati'], ['equalMadhya', 'Equal from madhya'], ['placidus', 'Placidus'], ['porphyry', 'Porphyry']]),
      bo('core.kp.enabled', 'KP preset', 'astro-core §5.3', 'A preset: enabling sets ayanāṃśa = Krishnamurti and bhāva system = Placidus; each stays overridable.'),
      en('core.sunrise.definition', 'Sunrise definition', 'astro-core §6.1', 'Used by panchanga, vāra, upagrahas, special lagnas and shadbala.', [['hinduGeometric', 'Hindu (disc centre, no refraction)'], ['discCentreRefracted', 'Disc centre, refracted'], ['upperLimbRefracted', 'Upper limb, refracted']]),
      nm('core.sunrise.pressureHPa', 'Air pressure (hPa)', 'astro-core §6.1', 'Refracted sunrise variants only.', 0, 1100, 0.25),
      nm('core.sunrise.temperatureC', 'Temperature (°C)', 'astro-core §6.1', 'Refracted sunrise variants only.', -100, 100, 1),
      bo('core.sunrise.useElevation', 'Use place elevation', 'astro-core §6.1', 'Refracted sunrise definitions only: the horizon is lowered by the dip for the place elevation (earlier sunrise, later sunset). No effect with the Hindu geometric (geocentric) sunrise. Default: off.'),
      fx('core.sunrise.polarFallback', 'Polar day/night', 'astro-core §6.2', 'Fixed: sunrise-dependent values are UNDEFINED in the polar case, never extrapolated.'),
      nm('core.motion.stationaryFraction', 'Stationary threshold', 'astro-core §7.1', 'A graha is "stationary" when |speed| < fraction × mean speed (app convention).', 0, 1, 0.01),
      en('core.combustion.measure', 'Combustion measure', 'astro-core §7.2', 'Longitude difference or kālāṃśa.', [['longitude', 'Longitude'], ['kalamsha', 'Kālāṃśa']]),
      bo('core.combustion.useRetrogradeOrbs', 'Use retrograde orbs', 'astro-core §7.2', 'Use the retrograde column for Mercury and Venus when they are retrograde.'),
      en('core.combustion.saturnOrb', 'Saturn orb', 'astro-core §7.2', '15° per Sūrya Siddhānta 9.6; 16° is a possible Santhanam reading.', [[15, '15°'], [16, '16°', 'UNVERIFIED reading']]),
      ...orbItems,
      en('core.declination.mode', 'Declination', 'astro-core §7.3', 'True declination (includes ecliptic latitude) or of the ecliptic point.', [['true', 'True'], ['eclipticPoint', 'Ecliptic point']]),
      nm('core.grahaYuddha.maxSeparationDeg', 'Graha yuddha separation (°)', 'astro-core §7.4', 'Planetary war when separation is strictly less than this (SS 7.19).', 0, 30, 0.1),
      en('core.grahaYuddha.victorRule', 'Graha yuddha victor', 'astro-core §7.4', 'Northern latitude wins (default) or lesser longitude.', [['northernLatitude', 'Northern latitude'], ['lesserLongitude', 'Lesser longitude']]),
      bo('core.grahaYuddha.venusAlwaysWins', 'Venus always wins', 'astro-core §7.4', 'Burgess on SS 7.23.'),
      nm('core.boundaryWarningArcmin', 'Boundary warning (arcmin)', 'astro-core §1.4', 'Warn when Lagna or Moon is within this distance of a sign or nakṣatra boundary.', 0, 600, 0.5),
    ],
  },
  {
    id: 'vargas',
    title: 'Divisional charts (vargas)',
    spec: 'vargas.md',
    items: [
      en('vargas.d2.method', 'D2 Horā method', 'vargas §3.1', 'Parāśara Horā (Sun/Moon halves) or alternative schemes.', [['parashara', 'Parāśara'], ['parivritti', 'Parivṛtti'], ['pvrEvenReverse', 'PVR even-sign reverse'], ['kashinatha', 'Kāśīnātha'], ['suprajarama', 'Suprajarama']]),
      en('vargas.d3.method', 'D3 Drekkāṇa method', 'vargas §3.2', 'Somanātha is UNVERIFIED and shown only with experimental vargas.', [['parashara', 'Parāśara'], ['jagannatha', 'Jagannātha'], ['parivritti', 'Parivṛtti'], ['somanatha', 'Somanātha', 'UNVERIFIED, experimental']]),
      { path: 'vargas.parivrittiOverride', label: 'Parivṛtti override', cite: 'vargas §3.3', help: 'Apply the generic cyclic method (N·s + p) mod 12 to the selected vargas instead of the BPHS rule.', kind: 'enumArray', options: opts(VARGA_OPTIONS), unverified: true },
      en('vargas.d60.countFrom', 'D60 counted from', 'vargas §3.6', 'Shashtiamsa counted from the sign itself (default) or from Aries.', [['sign', 'The sign'], ['aries', 'Aries']]),
      en('vargas.d108.method', 'D108 method', 'vargas §4', 'Composition order for the 108th division.', [['d9ThenD12', 'D9 then D12'], ['d12ThenD9', 'D12 then D9'], ['parivritti', 'Parivṛtti']], { unverified: true }),
      en('vargas.d144.method', 'D144 method', 'vargas §4', 'Composition for the 144th division.', [['d12ThenD12', 'D12 then D12'], ['parivritti', 'Parivṛtti']], { unverified: true }),
      fx('vargas.d150.method', 'D150 method', 'vargas §4', 'Own-sign forward (only method; experimental, UNVERIFIED).'),
      bo('vargas.experimental', 'Show experimental vargas/methods', 'vargas §3.2, §4', 'Gate for UNVERIFIED methods (D150, Somanātha D3).', { unverified: true }),
      { path: 'vargas.vargottama.charts', label: 'Vargottama charts', cite: 'vargas §6', help: 'Vargas compared with D1 for vargottama. D9 is classical; others are a modern extension.', kind: 'enumArray', options: opts(VARGA_OPTIONS.filter((v) => v !== 'D1')) },
      en('vargas.vimshopaka.saptavargaWeights', 'Saptavarga weights', 'vargas §7.1', 'Santhanam\'s table vs the chapter-6 order reading.', [['santhanamTable', 'Santhanam table'], ['chapter6Order', 'Chapter 6 order']], { disputed: true }),
      en('vargas.vimshopaka.dignityMode', 'Viṃśopaka dignity mode', 'vargas §7.2', 'How a varga position is scored.', [['ownOrRelationship', 'Own or relationship'], ['exaltMtOwnFull', 'Exalted/MT/own full']]),
      bo('vargas.vimshopaka.includeNodes', 'Include nodes in viṃśopaka', 'vargas §7.2', 'Score Rāhu and Ketu too.'),
      bo('vargas.vimshopaka.horaSpecial', 'Special horā scoring', 'vargas §7.2', 'Alternative scoring for the D2 horā.', { unverified: true }),
      en('vargas.vimshopaka.grading', 'Viṃśopaka grading', 'vargas §7.3', 'Display-only grade names.', [['bphs4', 'BPHS (4 grades)'], ['santhanam8', 'Santhanam (8 grades)']]),
      en('vargas.amsa.goodVarga', 'Good varga rule (amśa groups)', 'vargas §8', 'Which positions count as "good" for Pārijāta etc.', [['ownExaltMt', 'Own / exalted / MT'], ['bphsWithArudha', 'BPHS with ārūḍha']]),
      en('vargas.shashtiamsa.natureSource', 'Ṣaṣṭyaṃśa nature source', 'vargas §5.1', 'Benefic/malefic nature list for D60 divisions.', [['santhanam', 'Santhanam'], ['phaladeepika', 'Phaladeepika 3.5', 'UNVERIFIED OCR']]),
    ],
  },
  {
    id: 'jaimini',
    title: 'Dignity, aspects, Jaimini',
    spec: 'jaimini-misc.md',
    items: [
      en('jaimini.dignity.exaltationScope', 'Exaltation scope', 'jaimini-misc §2.4', 'BPHS split (deep exaltation degree then MT) or the whole sign.', [['bphsSplit', 'BPHS split'], ['wholeSign', 'Whole sign']]),
      en('jaimini.dignity.nodeScheme', 'Node dignity scheme', 'jaimini-misc §2.3', 'Exaltation/own signs for Rāhu and Ketu.', [['bphs47', 'BPHS 47'], ['bphs47AltOwn', 'BPHS 47 (alt. own)'], ['pvr', 'PVR'], ['none', 'None']]),
      en('jaimini.dignity.relationshipMode', 'Relationship', 'jaimini-misc §2.4', 'Compound (pañcadhā, BPHS 3.57–58) or natural only.', [['panchadha', 'Pañcadhā (compound)'], ['naisargika', 'Naisargika (natural)']]),
      en('jaimini.drishti.nodes', 'Node aspects', 'jaimini-misc §4.1', 'Graha dṛṣṭi of Rāhu/Ketu.', [['seventhOnly', '7th only'], ['none', 'None'], ['jupiterLike', 'Like Jupiter (5, 7, 9)']]),
      en('jaimini.karaka.scheme', 'Chara kāraka scheme', 'jaimini-misc §6.1', '8 kārakas (with Rāhu) or 7 (BPHS 32.1–2 notes both).', [['eight', '8 kārakas'], ['sevenNoPitri', '7, no Pitṛkāraka'], ['sevenMatruPutraSame', '7, MK = PK']]),
      en('jaimini.karaka.tiePrecision', 'Kāraka tie precision', 'jaimini-misc §6.1', 'Compare full-precision degrees or whole arcseconds.', [['full', 'Full precision'], ['arcsecond', 'Arcsecond']]),
      en('jaimini.arudha.exceptions', 'Ārūḍha exceptions', 'jaimini-misc §7.1', 'BPHS 29.4–5 "10th from" exception when the pada falls in the house or the 7th.', [['bphs', 'BPHS'], ['none', 'None']]),
      en('jaimini.arudha.coLord', 'Scorpio/Aquarius co-lord', 'jaimini-misc §7.3', 'Which lord to count from for dual-lord signs.', [['pvrStrength', 'Stronger (PVR)'], ['parashariSingle', 'Parāśarī single lord']]),
      en('jaimini.arudha.upapadaHouse', 'Upapada', 'jaimini-misc §7', 'Ārūḍha of the 12th, or by lagna parity.', [['twelfth', '12th house'], ['byLagnaParity', 'By lagna parity']]),
      en('jaimini.specialLagna.ghatiUnit', 'Ghaṭī unit', 'jaimini-misc §8', 'Civil 24-minute ghaṭī or 1/60 of the Vedic day.', [['civil24min', '24 minutes'], ['vedicDay', '1/60 Vedic day']]),
      en('jaimini.varnada.addSubBy', 'Varṇada add/subtract by', 'jaimini-misc §8.4', '', [['signParity', 'Sign parity'], ['countParity', 'Count parity']]),
      en('jaimini.varnada.finalCountBy', 'Varṇada final count by', 'jaimini-misc §8.4', 'Review change 3: the readings disagree.', [['lagnaParity', 'Lagna parity'], ['resultParity', 'Result parity']], { disputed: true }),
      en('jaimini.pranapada.sunAt', 'Prāṇapada Sun', 'jaimini-misc §8.6', 'Sun longitude at birth or at sunrise (BPHS 3.71–74).', [['birth', 'At birth'], ['sunrise', 'At sunrise']]),
      en('jaimini.upagraha.portionLordless', 'Lordless 8th portion', 'jaimini-misc §9.2', 'How the 8th portion of day/night is handled.', [['bphsEighth', 'BPHS (8th)'], ['afterSaturn', 'After Saturn']]),
      en('jaimini.upagraha.gulikaPoint', 'Gulika point', 'BPHS 3.70; jaimini-misc §9', 'Rising degree at the start, middle or end of Saturn\'s portion.', ['start', 'middle', 'end']),
      en('jaimini.upagraha.mandiPoint', 'Māndi point', 'PVR §4.3; jaimini-misc §9', '', ['start', 'middle', 'end']),
      en('jaimini.upagraha.kalaVelaPoint', 'Kāla/Mṛtyu/Ardhaprahara/Yamaghaṇṭaka point', 'PVR §4.3', '', ['middle', 'start', 'end']),
      nm('jaimini.yuddha.maxSeparationDeg', 'Yuddha separation (°)', 'jaimini-misc §12', 'Overlaps astro-core graha yuddha; defaults agree.', 0, 30, 0.1),
      en('jaimini.yuddha.winnerRule', 'Yuddha winner', 'jaimini-misc §12', '', [['northernLatitude', 'Northern latitude'], ['brightness', 'Brightness'], ['latitudeVenusAlwaysWins', 'Latitude, Venus always wins']]),
    ],
  },
  {
    id: 'dasha',
    title: 'Daśā systems',
    spec: 'dashas.md',
    items: [
      en('dasha.dasha.yearLength', 'Daśā year length', 'dashas §1.2', 'Days per daśā year.', [['sidereal', 'Sidereal (365.256363 d)'], ['julian', 'Julian (365.25)'], ['gregorian', 'Gregorian (365.2425)'], ['tropical', 'Tropical'], ['savana', 'Sāvana (360)'], ['trueSolarSidereal', 'True solar return'], ['custom', 'Custom']]),
      nm('dasha.dasha.customYearDays', 'Custom year (days)', 'dashas §1.2', 'Used only with "custom".', 300, 400, 0.000001),
      en('dasha.dasha.balanceMethod', 'Balance at birth', 'dashas §1.3', 'Elapsed fraction by Moon longitude or by time (bhayāt/bhabhog).', [['longitude', 'Longitude'], ['time', 'Time']]),
      en('dasha.dasha.displayTimeZone', 'Daśā time zone', 'dashas §1.6', 'Zone used to print daśā dates.', [['birthPlace', 'Birth place'], ['system', 'This computer'], ['utc', 'UTC']]),
      nm('dasha.dasha.maxAgeYears', 'Generate up to age', 'dashas §1.5', 'Years of periods generated.', 1, 360, 1, { integer: true }),
      nm('dasha.vimshottari.levels', 'Viṃśottarī levels', 'dashas §2.4', '1..6 (5 = Prāṇa, 6 = Deha).', 1, 6, 1, { integer: true }),
      en('dasha.vimshottari.seed', 'Viṃśottarī seed', 'dashas §2.6', 'Moon (default) or Lagna.', [['moon', 'Moon'], ['lagna', 'Lagna']]),
      en('dasha.vimshottari.startStar', 'Start star', 'dashas §2.6', 'Janma (1) or the 4th/5th/8th star variants.', [[1, '1 (janma)'], [4, '4'], [5, '5 (utpanna)'], [8, '8 (ādhāna)']]),
      nm('dasha.yogini.levels', 'Yoginī levels', 'dashas §3', '', 1, 5, 1, { integer: true }),
      en('dasha.yogini.subdivision', 'Yoginī subdivision', 'dashas §3', 'Proportional (BPHS 51.1) or equal (PyJHora).', [['proportional', 'Proportional'], ['equal', 'Equal']]),
      en('dasha.ashtottari.applicability', 'Aṣṭottarī applicability', 'dashas §4.4', 'A flag only; never hides data.', [['rahuFromLagnaLord', 'Rāhu from lagna lord'], ['pakshaDayNight', 'Pakṣa + day/night'], ['always', 'Always']]),
      en('dasha.ashtottari.nakshatraScheme', 'Aṣṭottarī nakṣatra scheme', 'dashas §4.2', '27 equal arcs (PVR) or BPHS 28 with Abhijit.', [['arc27', '27 arcs'], ['bphs28Abhijit', 'BPHS 28 (Abhijit)']]),
      en('dasha.ashtottari.antardashaStart', 'Aṣṭottarī antardaśā start', 'dashas §4.3', '', [['dashaLord', 'Daśā lord'], ['nextLord', 'Next lord']]),
      nm('dasha.ashtottari.levels', 'Aṣṭottarī levels', 'dashas §4', '', 1, 5, 1, { integer: true }),
      en('dasha.chara.variant', 'Chara daśā variant', 'dashas §5.1', 'K.N. Rao or BPHS.', [['knrao', 'K.N. Rao'], ['bphs', 'BPHS']]),
      en('dasha.chara.secondCycle', 'Chara second cycle', 'dashas §5.5', '', [['twelveMinusFirst', '12 − first'], ['repeatSame', 'Repeat']]),
      bo('dasha.chara.ketuInSeedReverses', 'Ketu in seed reverses', 'dashas §5.9', 'Possible Ketu reversal.', { unverified: true }),
      nm('dasha.chara.levels', 'Chara levels', 'dashas §5.6', '', 1, 3, 1, { integer: true }),
    ],
  },
  {
    id: 'panchanga',
    title: 'Pañcāṅga',
    spec: 'panchanga.md',
    items: [
      en('panchanga.karana.fixedOrder', 'Fixed karaṇa order', 'panchanga §6', 'Order of the 4 fixed karaṇas.', [['shakuniChatushpadaNaga', 'Śakuni, Catuṣpada, Nāga'], ['suryaSiddhanta', 'Sūrya Siddhānta']]),
      en('panchanga.masa.display', 'Lunar month shown', 'panchanga §12', '', [['both', 'Amānta and pūrṇimānta'], ['amanta', 'Amānta'], ['purnimanta', 'Pūrṇimānta']]),
      bo('panchanga.year.startsAtAdhikaChaitra', 'Year starts at adhika Caitra', 'panchanga §13.1', ''),
      en('panchanga.samvatsara.north', 'Northern saṃvatsara', 'panchanga §13.4', 'Jovian year at Meṣa saṅkrānti or a fixed offset.', [['jovianAtMeshaSankranti', 'Jovian at Meṣa saṅkrānti'], ['fixedOffset', 'Fixed offset']]),
      en('panchanga.ritu.system', 'Ṛtu system', 'panchanga §14.2', '', [['lunar', 'Lunar'], ['solarSidereal', 'Solar sidereal'], ['solarTropical', 'Solar tropical']]),
      en('panchanga.ayana.system', 'Ayana system', 'panchanga §14.1', '', [['sidereal', 'Sidereal'], ['tropical', 'Tropical']]),
      en('panchanga.hora.system', 'Horā system', 'panchanga §15.4', 'Unequal day/night twelfths (matches Drik) or equal hours.', [['unequal', 'Unequal'], ['equal60', 'Equal 60 min', 'UNVERIFIED as a tradition']]),
      en('panchanga.abhijit.wednesday', 'Abhijit on Wednesday', 'panchanga §15.3', 'Almanacs print "None" on Wednesday (classical source UNVERIFIED).', [['none', 'None'], ['show', 'Show']]),
      bo('panchanga.choghadiya.enabled', 'Choghaḍiyā', 'panchanga §15.5', 'Show day/night choghaḍiyā (no classical source; regional practice).'),
      nm('panchanga.nearBoundarySeconds', 'Near-sunrise boundary (s)', 'panchanga §9.4', 'Warn when an element changes within this many seconds of sunrise.', 0, 3600, 1, { integer: true }),
    ],
  },
  {
    id: 'strength',
    title: 'Aṣṭakavarga and Ṣaḍbala',
    spec: 'strength.md',
    items: [
      en('strength.ashtakavarga.bavVariant', 'BAV tables', 'strength §A2', 'BPHS ch. 66, Varāhamihira (BJ 9.1–9.7), or BPHS literal text (with errata).', [['bphs', 'BPHS'], ['varahamihira', 'Varāhamihira'], ['bphsLiteralText', 'BPHS literal text']]),
      bo('strength.ashtakavarga.savIncludesLagna', 'SAV includes Lagna', 'strength §A2.3', 'Reserved; true is unspecified.', { readOnly: true }),
      en('strength.ashtakavarga.ekadhipatya.emptyGreaterRule', 'Ekādhipatya: empty sign greater', 'strength §A5', '', [['makeEqual', 'Make equal'], ['subtractOccupied', 'Subtract occupied']]),
      en('strength.ashtakavarga.ekadhipatya.equalOneOccupied', 'Ekādhipatya: equal, one occupied', 'strength §A5', '', [['emptyToZero', 'Empty → 0'], ['noChange', 'No change']]),
      en('strength.ashtakavarga.ekadhipatya.occupants', 'Ekādhipatya occupants', 'strength §A5', 'Which bodies make a sign "occupied".', [['planetsLagnaNodes', 'Planets, Lagna, nodes'], ['planetsLagna', 'Planets, Lagna'], ['planetsNodes', 'Planets, nodes'], ['planetsOnly', 'Planets only']]),
      en('strength.ashtakavarga.rasiMultiplier.virgo', 'Rāśi multiplier: Virgo', 'strength §A6', '', [[5, '5'], [6, '6']]),
      en('strength.ashtakavarga.rasiMultiplier.capricorn', 'Rāśi multiplier: Capricorn', 'strength §A6', '', [[5, '5'], [6, '6']]),
      en('strength.ashtakavarga.grahaMultiplierSet', 'Graha multipliers', 'strength §A6', '', [['table', 'Table'], ['verseText', 'Verse text']]),
      en('strength.ashtakavarga.trikona.twoZerosRule', 'Trikoṇa: two zeros', 'strength §A4', '', [['noChange', 'No change'], ['zeroThird', 'Zero the third']]),
      fx('strength.common.moolatrikonaRanges', 'Mūlatrikoṇa ranges', 'strength §B0.1', 'BPHS ch. 3 default table.'),
      en('strength.common.mercuryRule', 'Mercury benefic/malefic', 'strength §B0.3', '', [['majority', 'Majority'], ['anyMalefic', 'Any malefic']]),
      en('strength.common.mercuryTieRule', 'Mercury tie', 'strength §B0.3', '', [['nearest', 'Nearest'], ['benefic', 'Benefic'], ['malefic', 'Malefic']]),
      bo('strength.common.nodesCountForMercury', 'Nodes count for Mercury', 'strength §B0.3', ''),
      en('strength.drishti.specialModel', 'Special aspect value', 'strength §B0.4', 'Santhanam\'s notes vs the verse vs PVR override.', [['bphsAdditive', 'BPHS additive'], ['bphsVerse', 'BPHS verse'], ['pvrOverride', 'PVR override']], { disputed: true }),
      en('strength.shadbala.saptavargaja.points', 'Saptavargaja points', 'strength §B1.2', '', [['bphs', 'BPHS'], ['raman', 'Raman']]),
      en('strength.shadbala.saptavargaja.moolatrikonaScope', 'Saptavargaja MT scope', 'strength §B1.2', '', [['d1Degrees', 'D1 degrees'], ['d1Sign', 'D1 sign'], ['allVargasSign', 'All vargas (sign)']]),
      en('strength.shadbala.saptavargaja.temporalBasis', 'Saptavargaja temporal basis', 'strength §B1.2', '', [['d1', 'D1'], ['eachVarga', 'Each varga']]),
      en('strength.shadbala.kendradi.houseBasis', 'Kendrādi house basis', 'strength §B1.4', '', [['rasi', 'Rāśi'], ['bhava', 'Bhāva']]),
      en('strength.shadbala.drekkanaOrder', 'Drekkāṇa bala order', 'strength §B1.5', '', [['bphs', 'BPHS'], ['raman', 'Raman']]),
      en('strength.shadbala.dig.reference', 'Dig bala reference', 'strength §B2', '', [['cusps', 'Cusps'], ['equalHouse', 'Equal house']]),
      en('strength.shadbala.natonnata.timeBasis', 'Natonnata time', 'strength §B3.1', '', [['apparent', 'Apparent'], ['localMean', 'Local mean']]),
      en('strength.shadbala.sunMoonCheshta', 'Sun/Moon cheṣṭā', 'strength §B4', '', [['bphs', 'BPHS'], ['raman', 'Raman']]),
      en('strength.shadbala.paksha.moonMode', 'Pakṣa bala: Moon', 'strength §B3.2', '', [['byNature', 'By nature'], ['alwaysBenefic', 'Always benefic']], { disputed: true }),
      en('strength.shadbala.abdaMasa.aharganaCount', 'Abda/Māsa ahargaṇa count', 'strength §B3.4', '', [['elapsed', 'Elapsed'], ['inclusive', 'Inclusive']], { disputed: true }),
      en('strength.shadbala.hora.mode', 'Horā bala horās', 'strength §B3.4', '', [['equal', 'Equal'], ['unequal', 'Unequal']]),
      en('strength.shadbala.ayana.method', 'Ayana bala', 'strength §B3.5', '', [['ramanTable24', 'Raman table (24°)'], ['bphsKhanda', 'BPHS khaṇḍa'], ['trueDeclination', 'True declination']]),
      en('strength.shadbala.yuddha.victor', 'Yuddha bala victor', 'strength §B3.6', '', [['northernLatitude', 'Northern latitude'], ['higherLongitude', 'Higher longitude']]),
      bo('strength.shadbala.yuddha.venusAlwaysWins', 'Yuddha: Venus always wins', 'strength §B3.6', 'Modifier.'),
      en('strength.shadbala.yuddha.method', 'Yuddha bala method', 'strength §B3.6', '', [['bphs', 'BPHS'], ['ramanDiameter', 'Raman (diameter)']]),
      en('strength.shadbala.cheshta.meanModel', 'Cheṣṭā mean model', 'strength §B4', 'Sūrya Siddhānta model is reserved.', [['meeus', 'Meeus'], ['suryaSiddhanta', 'Sūrya Siddhānta', 'reserved']]),
      en('strength.shadbala.cheshta.method', 'Cheṣṭā method', 'strength §B4', 'Motion-state method is reserved.', [['kendra', 'Cheṣṭā kendra'], ['motionState', 'Motion state', 'reserved']]),
      bo('strength.shadbala.drik.jupiterMercuryFull', 'Drik: Jupiter & Mercury full', 'strength §B6', ''),
      en('strength.shadbala.required', 'Required ṣaḍbala', 'strength §B7', '', [['bphs', 'BPHS'], ['sun5', 'Sun 5 rūpas']]),
      en('strength.ishtaKashta.method', 'Iṣṭa/kaṣṭa', 'strength §B8', '', [['geometric', 'Geometric mean'], ['bphsRashmi', 'BPHS raśmi']]),
      en('strength.bhavaBala.bhavaSystem', 'Bhāva bala houses', 'strength §B9.1', '', [['sripati', 'Śrīpati'], ['equalFromLagna', 'Equal from lagna'], ['wholeSign', 'Whole sign']]),
      en('strength.bhavaBala.twilightSigns', 'Twilight signs', 'strength §B9.4', '', [['dual', 'Dual'], ['ubhayodaya', 'Ubhayodaya']]),
      nm('strength.bhavaBala.twilightMinutes', 'Twilight (minutes)', 'strength §B9.4', '', 0, 120, 1),
    ],
  },
]

/** Read a dotted path. */
export function getPath(obj: unknown, path: string): unknown {
  let cur: unknown = obj
  for (const k of path.split('.')) {
    if (cur === null || typeof cur !== 'object') return undefined
    cur = (cur as Record<string, unknown>)[k]
  }
  return cur
}

/** Build a nested patch `{a: {b: value}}` from a dotted path. */
export function patchFromPath(path: string, value: unknown): Record<string, unknown> {
  const keys = path.split('.')
  const out: Record<string, unknown> = {}
  let cur = out
  keys.forEach((k, i) => {
    if (i === keys.length - 1) cur[k] = value
    else {
      const next: Record<string, unknown> = {}
      cur[k] = next
      cur = next
    }
  })
  return out
}

/** Immutable set of a dotted path. */
export function setPath<T>(obj: T, path: string, value: unknown): T {
  const keys = path.split('.')
  const rec = (o: unknown, i: number): unknown => {
    const k = keys[i] as string
    const base = (o && typeof o === 'object' ? o : {}) as Record<string, unknown>
    return { ...base, [k]: i === keys.length - 1 ? value : rec(base[k], i + 1) }
  }
  return rec(obj, 0) as T
}

/** Every leaf path of a plain object (arrays are leaves). */
export function leafPaths(obj: unknown, prefix = ''): string[] {
  if (obj === null || typeof obj !== 'object' || Array.isArray(obj)) return [prefix]
  return Object.entries(obj as Record<string, unknown>).flatMap(([k, v]) => leafPaths(v, prefix ? `${prefix}.${k}` : k))
}

export function allCalcSettingPaths(): string[] {
  return CALC_SETTING_GROUPS.flatMap((g) => g.items.map((i) => i.path))
}

/** display §3: every `display.*` key (paths relative to DisplaySettings). Display settings never change computed values. */
export const DISPLAY_SETTING_GROUPS: readonly SettingGroup[] = [
  {
    id: 'charts',
    title: 'Chart style',
    spec: 'display.md',
    items: [
      en('chartStyle', 'Chart style', 'display §5', 'North (bhāva-fixed diamond), South (rāśi-fixed grid), East (Bengal, rāśi-fixed).', [['south', 'South Indian'], ['north', 'North Indian'], ['east', 'East Indian']]),
      en('south.variant', 'South Indian variant', 'display §5.3', 'Mirrored = PyJHora "South Indian Irregular" (regional usage UNVERIFIED).', [['regular', 'Regular (Aries 2nd cell)'], ['mirrored', 'Mirrored', 'UNVERIFIED regional usage']]),
      en('south.lagnaMarker', 'South lagna marker', 'display §5.3', 'A diagonal line in the lagna cell (WIKI-K) or the word "As" only.', [['corner-slash', 'Corner slash'], ['full-diagonal', 'Full diagonal'], ['text-only', 'Text only']]),
      bo('fixedSign.showSignLabels', 'Show sign names in South/East', 'display §5.3', 'Traditional charts do not write sign names; useful for learners.'),
      en('north.signNumberPosition', 'North sign-number position', 'display §5.1', 'Which position is traditional is UNVERIFIED.', [['inner', 'Inner'], ['outer', 'Outer']], { unverified: true }),
      bo('east.frame', 'East chart frame', 'display §5.4', 'PyJHora EAST_INDIAN_WITH_FRAME / NO_FRAME.'),
    ],
  },
  {
    id: 'labels',
    title: 'Labels and markers',
    spec: 'display.md',
    items: [
      en('labels.script', 'Script', 'display §2', 'Chart abbreviations in Latin or Devanagari.', [['en', 'Latin'], ['hi', 'Devanagari']]),
      en('labels.hiJupiter', 'Devanagari Jupiter', 'display §2.1', 'गु (task brief) or बृ (PyJHora).', [['गु', 'गु'], ['बृ', 'बृ']]),
      en('labels.planetStyle', 'Planet names in tables', 'display §2.1', '', [['abbr', 'Abbreviation'], ['full', 'Full name']]),
      en('labels.chartDegrees', 'Degrees in charts', 'display §6.1', 'Traditional charts list grahas without degrees (D1 only here).', [['none', 'None'], ['deg', 'Degrees'], ['dm', 'Deg + min'], ['dms', 'Deg + min + sec']]),
      en('labels.order', 'Order inside a cell', 'display §6.3', 'As first, then by longitude (vargas: engine vargaDeg) or canonical order.', [['longitude', 'Longitude'], ['canonical', 'Canonical']]),
      en('nakshatra.nameStyle', 'Nakṣatra names', 'display §2.3', '', [['iast', 'IAST'], ['simple', 'Simple English'], ['devanagari', 'Devanagari'], ['short', 'Short']]),
      bo('markers.retrograde', 'Retrograde marker (R)', 'display §6.1', ''),
      bo('markers.combust', 'Combust marker (C)', 'display §6.1', ''),
      bo('markers.exaltDebil', 'Exalted / debilitated markers', 'display §6.1', 'Vector triangles (glyphs are not in the bundled fonts).'),
      bo('markers.vargottama', 'Vargottama marker', 'display §6.1', 'D1 sign = D9 sign (BPHS 36.38–39 note); D1 and D9 charts only.'),
      bo('markers.ownMt', 'Own / MT markers', 'display §6.1', ''),
      bo('markers.nodesDignity', 'Node dignity markers', 'display §6.1', 'Rāhu/Ketu dignity is disputed.'),
      bo('markers.nodesRetro', 'Node retrograde marker', 'display §6.1', 'Mean nodes are always retrograde, so the marker carries no information.'),
      en('avastha.kind', 'Avasthā shown', 'display §2.5', 'Dīptādi is hidden until an engine spec defines it.', [['baladi', 'Bālādi'], ['jagradadi', 'Jāgradādi']]),
      bo('table.showKpSubLord', 'KP sub-lord column', 'display §8.1', 'Optional column (needs engine sub-lord data).'),
    ],
  },
  {
    id: 'format',
    title: 'Numbers, dates and times',
    spec: 'display.md',
    items: [
      en('format.longitude', 'Longitude format', 'display §4.4', '', [['sign-dms', '16°30′56″ Sg'], ['jh', '16 Sg 30′ 56″', 'UNVERIFIED JH style'], ['absolute-dms', '256°30′56″'], ['decimal', '256.515696']]),
      en('format.angleRounding', 'Angle rounding', 'display §4.1', 'Truncation is the Swiss Ephemeris default and never shows the next sign.', [['truncate', 'Truncate'], ['round-sec-keep-sign', 'Round seconds (keep sign)']]),
      en('format.secondsDecimals', 'Decimals on seconds', 'display §4.4', '', [[0, '0'], [1, '1'], [2, '2']]),
      en('format.clock', 'Clock', 'display §9.6', '', [['24h', '24-hour'], ['12h', '12-hour']]),
      en('format.pastMidnight', 'Times past midnight', 'display §8.3', '"04:12, Dec 08" (Drik) or 28:12 (traditional, UNVERIFIED).', [['next-day-date', 'Next-day date'], ['extended-24h', 'Extended 24 h', 'UNVERIFIED']]),
      en('format.date', 'Date format', 'display §3', '', [['iso', 'YYYY-MM-DD'], ['dmy', 'DD-MM-YYYY'], ['mdy', 'MM-DD-YYYY']]),
      en('format.timeZone', 'Time zone for times', 'display §3', 'Birth-place time is what panchangas print.', [['chart', 'Chart place'], ['system', 'This computer']]),
      en('format.numerals', 'Numerals', 'display §4.4', '', [['latin', 'Latin 0-9'], ['devanagari', 'Devanagari ०-९']]),
    ],
  },
  {
    id: 'interaction',
    title: 'Theme, aspects and interaction',
    spec: 'display.md',
    items: [
      en('theme', 'Theme', 'display §11', '', [['system', 'Follow system'], ['parchment-light', 'Parchment light'], ['parchment-dark', 'Parchment dark'], ['hc-light', 'High contrast light'], ['hc-dark', 'High contrast dark']]),
      en('aspects.mode', 'Aspect lines', 'display §9.2', '', [['hover', 'On hover/selection'], ['always', 'Always (selected graha)'], ['off', 'Off']]),
      en('aspects.kind', 'Aspect kind', 'display §9.2', 'Graha dṛṣṭi (BPHS 26) or rāśi dṛṣṭi (BPHS 8).', [['graha', 'Graha dṛṣṭi'], ['rasi', 'Rāśi dṛṣṭi']]),
      en('aspects.grades', 'Aspect grades', 'display §9.2', 'Full aspects only, or every quarter grade.', [['full-only', 'Full only'], ['all', 'All grades']]),
      bo('sync.selection', 'Synchronise selection', 'display §9.3', 'Highlight a selection in every visible chart.'),
      en('sync.houseMapping', 'House sync mapping', 'display §9.3', 'Same house from each chart\'s lagna, or the same sign.', [['own-lagna', 'Own lagna'], ['same-sign', 'Same sign']]),
      bo('transit.overlay', 'Transit overlay', 'display §9.4', 'Draw transits inside the natal cells.'),
      en('wheel.orientation', 'Wheel orientation', 'display §9.5', '', [['aries-top', 'Aries at top'], ['lagna-left', 'Lagna at left']]),
      en('wheel.direction', 'Wheel direction', 'display §9.5', '', [['anticlockwise', 'Anticlockwise'], ['clockwise', 'Clockwise']]),
      en('av.pointGlyph', 'Prastāra glyph', 'display §8.4', '', [['digit', 'Digit 1'], ['rekha-bindu', 'Rekhā | and bindu •']]),
      bo('av.savBands', 'SAV bands', 'display §8.4', 'BPHS 72.3–5 bands (interpretive; off by default).'),
      en('a11y.chartArrowMode', 'Chart arrow keys', 'display §9.7', 'Spatial applies to South charts only.', [['sequential', 'Sequential (zodiacal)'], ['spatial', 'Spatial (South grid)']]),
      en('a11y.reducedMotion', 'Reduced motion', 'display §12', '', [['system', 'Follow system'], ['on', 'On'], ['off', 'Off']]),
    ],
  },
]
