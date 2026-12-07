/**
 * Calculation-settings defaults, schema and validation.
 *
 * Every key of every spec's settings table is here with its DEFAULT (the first value listed in the spec, or the value
 * the spec marks DEFAULT). DISPUTED items use the stated default; the alternative stays selectable.
 * Display settings (display §3) are defined in @shared/constants (`DEFAULT_DISPLAY_SETTINGS`) because the renderer
 * cannot import engine code; they are re-exported here and validated by `validateDisplaySettings`.
 */
import type { CalcSettings, DeepPartial, DisplaySettings, VargaKey } from '@shared/types'
import { AYANAMSA_MODES, DEFAULT_DISPLAY_SETTINGS } from '@shared/constants'

export { DEFAULT_DISPLAY_SETTINGS }

const ALL_VARGAS: readonly VargaKey[] = [
  'D1', 'D2', 'D3', 'D4', 'D7', 'D9', 'D10', 'D12', 'D16', 'D20', 'D24', 'D27', 'D30', 'D40', 'D45', 'D60',
  'D5', 'D6', 'D8', 'D11', 'D81', 'D108', 'D144', 'D150',
]

/** Defaults. Each group cites the settings table of its spec. */
export const DEFAULT_CALC_SETTINGS: CalcSettings = {
  schemaVersion: 1,
  // spec astro-core §10 (settings summary)
  core: {
    ayanamsa: {
      mode: 'LAHIRI', // astro-core §2.3
      display: 'true', // astro-core §2.2
      // USER mode only (SE-PRG 11.1). App convention (no spec default): t0 = 1956-03-21 0h TT (IAE CRC epoch) and
      // ayan_t0 = 23.250182778° (≈ 23°15′00.66″, the CRC published value region) so a fresh USER mode starts near Lahiri.
      userT0JdTt: 2435553.5,
      userAyanT0Deg: 23.250182778,
    },
    nodes: { type: 'mean', alwaysRetrograde: true }, // astro-core §3.2
    positions: { topocentric: false }, // astro-core §2.1
    time: {
      mode: 'zone', // astro-core §4.1
      lmtPolicy: 'birthplaceLongitude', // astro-core §4.4
      ambiguityResolution: 'ask', // astro-core §4.3
      jdConversion: 'utcToJd', // astro-core §4.1
      indiaHistoricalWarning: true, // astro-core §4.5
    },
    houses: { rasiChart: 'wholeSign', bhavaSystem: 'sripati', chalitSystem: 'sameAsBhavaSystem' }, // astro-core §5.2–5.3
    kp: { enabled: false }, // astro-core §5.3
    sunrise: {
      definition: 'hinduGeometric', // astro-core §6.1
      pressureHPa: 1013.25,
      temperatureC: 15,
      useElevation: false,
      polarFallback: 'none', // astro-core §6.2
    },
    motion: { stationaryFraction: 0.05 }, // astro-core §7.1
    combustion: {
      measure: 'longitude', // astro-core §7.2
      useRetrogradeOrbs: true,
      saturnOrb: 15,
      // astro-core §7.2 orb table (SS 9.6–9.9 / PD): Mo 12; Ma 17; Me 14 direct / 12 retro; Ju 11; Ve 10 / 8.
      orbs: {
        Mo: { direct: 12, retrograde: 12 },
        Ma: { direct: 17, retrograde: 17 },
        Me: { direct: 14, retrograde: 12 },
        Ju: { direct: 11, retrograde: 11 },
        Ve: { direct: 10, retrograde: 8 },
      },
    },
    declination: { mode: 'true' }, // astro-core §7.3
    grahaYuddha: { maxSeparationDeg: 1.0, victorRule: 'northernLatitude', venusAlwaysWins: false }, // astro-core §7.4
    boundaryWarningArcmin: 2, // astro-core §1.4
  },
  // spec vargas §3–§8
  vargas: {
    d2: { method: 'parashara' },
    d3: { method: 'parashara' },
    parivrittiOverride: [],
    d60: { countFrom: 'sign' },
    d108: { method: 'd9ThenD12' },
    d144: { method: 'd12ThenD12' },
    d150: { method: 'ownSignForward' },
    experimental: false,
    vargottama: { charts: ['D9'] },
    vimshopaka: {
      saptavargaWeights: 'santhanamTable', // DISPUTED, vargas §7.1
      dignityMode: 'ownOrRelationship',
      includeNodes: false,
      horaSpecial: false,
      grading: 'bphs4',
    },
    amsa: { goodVarga: 'ownExaltMt' },
    shashtiamsa: { natureSource: 'santhanam' },
  },
  // spec jaimini-misc §0.3
  jaimini: {
    dignity: { exaltationScope: 'bphsSplit', nodeScheme: 'bphs47', relationshipMode: 'panchadha' },
    drishti: { nodes: 'seventhOnly' },
    karaka: { scheme: 'eight', tiePrecision: 'full' },
    arudha: { exceptions: 'bphs', coLord: 'pvrStrength', upapadaHouse: 'twelfth' },
    specialLagna: { ghatiUnit: 'civil24min' },
    varnada: { addSubBy: 'signParity', finalCountBy: 'lagnaParity' }, // finalCountBy DISPUTED
    pranapada: { sunAt: 'birth' },
    upagraha: { portionLordless: 'bphsEighth', gulikaPoint: 'start', mandiPoint: 'start', kalaVelaPoint: 'middle' },
    yuddha: { maxSeparationDeg: 1.0, winnerRule: 'northernLatitude' },
  },
  // spec dashas §0.3
  dasha: {
    dasha: {
      yearLength: 'sidereal',
      customYearDays: 365.256363004,
      balanceMethod: 'longitude',
      displayTimeZone: 'birthPlace',
      maxAgeYears: 120,
    },
    vimshottari: { levels: 5, seed: 'moon', startStar: 1 },
    yogini: { levels: 3, subdivision: 'proportional' },
    ashtottari: { applicability: 'rahuFromLagnaLord', nakshatraScheme: 'arc27', antardashaStart: 'dashaLord', levels: 3 },
    chara: { variant: 'knrao', secondCycle: 'twelveMinusFirst', ketuInSeedReverses: false, levels: 2 },
  },
  // spec panchanga §2.1
  panchanga: {
    karana: { fixedOrder: 'shakuniChatushpadaNaga' },
    masa: { display: 'both' },
    year: { startsAtAdhikaChaitra: true },
    samvatsara: { north: 'jovianAtMeshaSankranti' },
    ritu: { system: 'lunar' },
    ayana: { system: 'sidereal' },
    hora: { system: 'unequal' },
    abhijit: { wednesday: 'none' },
    choghadiya: { enabled: true },
    nearBoundarySeconds: 60,
  },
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
    common: { moolatrikonaRanges: 'bphsDefault', mercuryRule: 'majority', mercuryTieRule: 'nearest', nodesCountForMercury: true },
    drishti: { specialModel: 'bphsAdditive' }, // DISPUTED
    shadbala: {
      saptavargaja: { points: 'bphs', moolatrikonaScope: 'd1Degrees', temporalBasis: 'd1' },
      kendradi: { houseBasis: 'rasi' },
      drekkanaOrder: 'bphs',
      dig: { reference: 'cusps' },
      natonnata: { timeBasis: 'apparent' },
      sunMoonCheshta: 'bphs',
      paksha: { moonMode: 'byNature' }, // DISPUTED
      abdaMasa: { aharganaCount: 'elapsed' }, // DISPUTED
      hora: { mode: 'equal' },
      ayana: { method: 'ramanTable24' },
      yuddha: { victor: 'northernLatitude', venusAlwaysWins: false, method: 'bphs' },
      cheshta: { meanModel: 'meeus', method: 'kendra' },
      drik: { jupiterMercuryFull: true },
      required: 'bphs',
    },
    ishtaKashta: { method: 'geometric' },
    bhavaBala: { bhavaSystem: 'sripati', twilightSigns: 'dual', twilightMinutes: 24 },
  },
}

// ---------------------------------------------------------------------------------------------------
// Schema
// ---------------------------------------------------------------------------------------------------

type Leaf =
  | { kind: 'enum'; values: readonly (string | number)[] }
  | { kind: 'number'; min: number; max: number; integer?: boolean }
  | { kind: 'boolean' }
  | { kind: 'enumArray'; values: readonly string[]; minLength: number }
  | { kind: 'literal'; value: string | number }
type SchemaNode = Leaf | { kind: 'group'; children: Record<string, SchemaNode> }

const e = (...values: (string | number)[]): Leaf => ({ kind: 'enum', values })
const num = (min: number, max: number, integer = false): Leaf => ({ kind: 'number', min, max, integer })
const bool: Leaf = { kind: 'boolean' }
const g = (children: Record<string, SchemaNode>): SchemaNode => ({ kind: 'group', children })
const orb = g({ direct: num(0, 30), retrograde: num(0, 30) })

const BHAVA_SYSTEMS = ['sripati', 'equalMadhya', 'placidus', 'porphyry'] as const

export const CALC_SETTINGS_SCHEMA: SchemaNode = g({
  schemaVersion: { kind: 'literal', value: 1 },
  core: g({
    ayanamsa: g({
      mode: e(...AYANAMSA_MODES),
      display: e('true', 'mean'),
      userT0JdTt: num(2378496.548, 2597641.493),
      userAyanT0Deg: num(-360, 360),
    }),
    nodes: g({ type: e('mean', 'true'), alwaysRetrograde: bool }),
    positions: g({ topocentric: bool }),
    time: g({
      mode: e('zone', 'fixedOffset', 'lmt'),
      lmtPolicy: e('birthplaceLongitude', 'zoneLmt'),
      ambiguityResolution: e('ask', 'earlier', 'later'),
      jdConversion: e('utcToJd', 'julday'),
      indiaHistoricalWarning: bool,
    }),
    houses: g({
      rasiChart: e('wholeSign'),
      bhavaSystem: e(...BHAVA_SYSTEMS),
      chalitSystem: e(...BHAVA_SYSTEMS, 'sameAsBhavaSystem'),
    }),
    kp: g({ enabled: bool }),
    sunrise: g({
      definition: e('hinduGeometric', 'discCentreRefracted', 'upperLimbRefracted'),
      pressureHPa: num(0, 1100),
      temperatureC: num(-100, 100),
      useElevation: bool,
      polarFallback: e('none'),
    }),
    motion: g({ stationaryFraction: num(0, 1) }),
    combustion: g({
      measure: e('longitude', 'kalamsha'),
      useRetrogradeOrbs: bool,
      saturnOrb: e(15, 16),
      orbs: g({ Mo: orb, Ma: orb, Me: orb, Ju: orb, Ve: orb }),
    }),
    declination: g({ mode: e('true', 'eclipticPoint') }),
    grahaYuddha: g({
      maxSeparationDeg: num(0, 30),
      victorRule: e('northernLatitude', 'lesserLongitude'),
      venusAlwaysWins: bool,
    }),
    boundaryWarningArcmin: num(0, 600),
  }),
  vargas: g({
    d2: g({ method: e('parashara', 'parivritti', 'pvrEvenReverse', 'kashinatha', 'suprajarama') }),
    d3: g({ method: e('parashara', 'jagannatha', 'parivritti', 'somanatha') }),
    parivrittiOverride: { kind: 'enumArray', values: ALL_VARGAS, minLength: 0 },
    d60: g({ countFrom: e('sign', 'aries') }),
    d108: g({ method: e('d9ThenD12', 'd12ThenD9', 'parivritti') }),
    d144: g({ method: e('d12ThenD12', 'parivritti') }),
    d150: g({ method: e('ownSignForward') }),
    experimental: bool,
    vargottama: g({ charts: { kind: 'enumArray', values: ALL_VARGAS, minLength: 0 } }),
    vimshopaka: g({
      saptavargaWeights: e('santhanamTable', 'chapter6Order'),
      dignityMode: e('ownOrRelationship', 'exaltMtOwnFull'),
      includeNodes: bool,
      horaSpecial: bool,
      grading: e('bphs4', 'santhanam8'),
    }),
    amsa: g({ goodVarga: e('ownExaltMt', 'bphsWithArudha') }),
    shashtiamsa: g({ natureSource: e('santhanam', 'phaladeepika') }),
  }),
  jaimini: g({
    dignity: g({
      exaltationScope: e('bphsSplit', 'wholeSign'),
      nodeScheme: e('bphs47', 'bphs47AltOwn', 'pvr', 'none'),
      relationshipMode: e('panchadha', 'naisargika'),
    }),
    drishti: g({ nodes: e('seventhOnly', 'none', 'jupiterLike') }),
    karaka: g({ scheme: e('eight', 'sevenNoPitri', 'sevenMatruPutraSame'), tiePrecision: e('full', 'arcsecond') }),
    arudha: g({
      exceptions: e('bphs', 'none'),
      coLord: e('pvrStrength', 'parashariSingle'),
      upapadaHouse: e('twelfth', 'byLagnaParity'),
    }),
    specialLagna: g({ ghatiUnit: e('civil24min', 'vedicDay') }),
    varnada: g({ addSubBy: e('signParity', 'countParity'), finalCountBy: e('lagnaParity', 'resultParity') }),
    pranapada: g({ sunAt: e('birth', 'sunrise') }),
    upagraha: g({
      portionLordless: e('bphsEighth', 'afterSaturn'),
      gulikaPoint: e('start', 'middle', 'end'),
      mandiPoint: e('start', 'middle', 'end'),
      kalaVelaPoint: e('middle', 'start', 'end'),
    }),
    yuddha: g({
      maxSeparationDeg: num(0, 30),
      winnerRule: e('northernLatitude', 'brightness', 'latitudeVenusAlwaysWins'),
    }),
  }),
  dasha: g({
    dasha: g({
      yearLength: e('sidereal', 'julian', 'gregorian', 'tropical', 'savana', 'trueSolarSidereal', 'custom'),
      customYearDays: num(300, 400),
      balanceMethod: e('longitude', 'time'),
      displayTimeZone: e('birthPlace', 'system', 'utc'),
      maxAgeYears: num(1, 250, true),
    }),
    vimshottari: g({ levels: num(1, 6, true), seed: e('moon', 'lagna'), startStar: e(1, 4, 5, 8) }),
    yogini: g({ levels: num(1, 5, true), subdivision: e('proportional', 'equal') }),
    ashtottari: g({
      applicability: e('rahuFromLagnaLord', 'pakshaDayNight', 'always'),
      nakshatraScheme: e('arc27', 'bphs28Abhijit'),
      antardashaStart: e('dashaLord', 'nextLord'),
      levels: num(1, 5, true),
    }),
    chara: g({
      variant: e('knrao', 'bphs'),
      secondCycle: e('twelveMinusFirst', 'repeatSame'),
      ketuInSeedReverses: bool,
      levels: num(1, 3, true),
    }),
  }),
  panchanga: g({
    karana: g({ fixedOrder: e('shakuniChatushpadaNaga', 'suryaSiddhanta') }),
    masa: g({ display: e('both', 'amanta', 'purnimanta') }),
    year: g({ startsAtAdhikaChaitra: bool }),
    samvatsara: g({ north: e('jovianAtMeshaSankranti', 'fixedOffset') }),
    ritu: g({ system: e('lunar', 'solarSidereal', 'solarTropical') }),
    ayana: g({ system: e('sidereal', 'tropical') }),
    hora: g({ system: e('unequal', 'equal60') }),
    abhijit: g({ wednesday: e('none', 'show') }),
    choghadiya: g({ enabled: bool }),
    nearBoundarySeconds: num(0, 3600),
  }),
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
      paksha: g({ moonMode: e('byNature', 'alwaysBenefic') }),
      abdaMasa: g({ aharganaCount: e('elapsed', 'inclusive') }),
      hora: g({ mode: e('equal', 'unequal') }),
      ayana: g({ method: e('ramanTable24', 'bphsKhanda', 'trueDeclination') }),
      yuddha: g({
        victor: e('northernLatitude', 'higherLongitude'),
        venusAlwaysWins: bool,
        method: e('bphs', 'ramanDiameter'),
      }),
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

export const DISPLAY_SETTINGS_SCHEMA: SchemaNode = g({
  schemaVersion: { kind: 'literal', value: 1 },
  chartStyle: e('north', 'south', 'east'),
  south: g({ variant: e('regular', 'mirrored'), lagnaMarker: e('corner-slash', 'full-diagonal', 'text-only') }),
  fixedSign: g({ showSignLabels: bool }),
  north: g({ signNumberPosition: e('inner', 'outer') }),
  east: g({ frame: bool }),
  labels: g({
    script: e('en', 'hi'),
    hiJupiter: e('गु', 'बृ'),
    planetStyle: e('abbr', 'full'),
    chartDegrees: e('none', 'deg', 'dm', 'dms'),
    order: e('longitude', 'canonical'),
  }),
  markers: g({
    retrograde: bool,
    combust: bool,
    exaltDebil: bool,
    vargottama: bool,
    ownMt: bool,
    nodesDignity: bool,
    nodesRetro: bool,
  }),
  format: g({
    longitude: e('sign-dms', 'jh', 'absolute-dms', 'decimal'),
    angleRounding: e('truncate', 'round-sec-keep-sign'),
    secondsDecimals: e(0, 1, 2),
    clock: e('24h', '12h'),
    pastMidnight: e('next-day-date', 'extended-24h'),
    date: e('iso', 'dmy', 'mdy'),
    timeZone: e('chart', 'system'),
    numerals: e('latin', 'devanagari'),
  }),
  theme: e('system', 'parchment-light', 'parchment-dark', 'hc-light', 'hc-dark'),
  aspects: g({ mode: e('off', 'hover', 'always'), kind: e('graha', 'rasi'), grades: e('full-only', 'all') }),
  sync: g({ selection: bool, houseMapping: e('own-lagna', 'same-sign') }),
  transit: g({ overlay: bool }),
  wheel: g({ orientation: e('aries-top', 'lagna-left'), direction: e('anticlockwise', 'clockwise') }),
  av: g({ pointGlyph: e('digit', 'rekha-bindu'), savBands: bool }),
  a11y: g({ chartArrowMode: e('sequential', 'spatial'), reducedMotion: e('system', 'on', 'off') }),
  avastha: g({ kind: e('baladi', 'jagradadi', 'deeptadi') }),
  nakshatra: g({ nameStyle: e('iast', 'simple', 'devanagari', 'short') }),
  table: g({ showKpSubLord: bool }),
})

// ---------------------------------------------------------------------------------------------------
// Validation and merge
// ---------------------------------------------------------------------------------------------------

export class SettingsError extends Error {
  readonly code = 'INVALID_SETTINGS' as const
  readonly issues: string[]
  constructor(issues: string[]) {
    super(`Invalid settings: ${issues.join('; ')}`)
    this.name = 'SettingsError'
    this.issues = issues
  }
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v)
}

function checkLeaf(leaf: Leaf, v: unknown, path: string, issues: string[]): void {
  switch (leaf.kind) {
    case 'enum':
      if (!leaf.values.includes(v as string | number)) {
        issues.push(`${path}: ${JSON.stringify(v)} is not one of ${leaf.values.map((x) => JSON.stringify(x)).join(', ')}`)
      }
      return
    case 'number':
      if (typeof v !== 'number' || !Number.isFinite(v)) issues.push(`${path}: expected a finite number`)
      else if (v < leaf.min || v > leaf.max) issues.push(`${path}: ${v} outside [${leaf.min}, ${leaf.max}]`)
      else if (leaf.integer && !Number.isInteger(v)) issues.push(`${path}: expected an integer`)
      return
    case 'boolean':
      if (typeof v !== 'boolean') issues.push(`${path}: expected a boolean`)
      return
    case 'literal':
      if (v !== leaf.value) issues.push(`${path}: expected ${JSON.stringify(leaf.value)}`)
      return
    case 'enumArray':
      if (!Array.isArray(v)) issues.push(`${path}: expected an array`)
      else {
        if (v.length < leaf.minLength) issues.push(`${path}: too few entries`)
        v.forEach((x, i) => {
          if (!leaf.values.includes(x as string)) issues.push(`${path}[${i}]: ${JSON.stringify(x)} is not allowed`)
        })
        if (new Set(v).size !== v.length) issues.push(`${path}: duplicate entries`)
      }
      return
  }
}

/** Validate a COMPLETE value against a schema; returns the list of issues (empty = valid). Unknown keys are issues. */
function validateNode(node: SchemaNode, v: unknown, path: string, issues: string[]): void {
  if (node.kind !== 'group') {
    checkLeaf(node, v, path, issues)
    return
  }
  if (!isRecord(v)) {
    issues.push(`${path || '(root)'}: expected an object`)
    return
  }
  for (const [k, child] of Object.entries(node.children)) {
    const p = path ? `${path}.${k}` : k
    if (!(k in v)) issues.push(`${p}: missing`)
    else validateNode(child, v[k], p, issues)
  }
  for (const k of Object.keys(v)) {
    if (!(k in node.children)) issues.push(`${path ? `${path}.` : ''}${k}: unknown key`)
  }
}

/** Merge a partial patch onto a base, validating every supplied leaf. Unknown keys are rejected. */
function mergeNode(node: SchemaNode, base: unknown, patch: unknown, path: string, issues: string[]): unknown {
  if (patch === undefined) return structuredClone(base)
  if (node.kind !== 'group') {
    checkLeaf(node, patch, path, issues)
    return Array.isArray(patch) ? [...patch] : patch
  }
  if (!isRecord(patch)) {
    issues.push(`${path || '(root)'}: expected an object`)
    return structuredClone(base)
  }
  const baseRec = isRecord(base) ? base : {}
  const out: Record<string, unknown> = {}
  for (const [k, child] of Object.entries(node.children)) {
    out[k] = mergeNode(child, baseRec[k], patch[k], path ? `${path}.${k}` : k, issues)
  }
  for (const k of Object.keys(patch)) {
    if (!(k in node.children)) issues.push(`${path ? `${path}.` : ''}${k}: unknown key`)
  }
  return out
}

/**
 * Tolerant counterpart of mergeNode for PERSISTED data written by another app version: a missing key keeps the base
 * (default) value, an unknown key is dropped and an invalid leaf keeps the base value. Every such case is reported in
 * `issues`; nothing is dropped or defaulted without a line there.
 */
function upgradeNode(node: SchemaNode, base: unknown, raw: unknown, path: string, issues: string[]): unknown {
  if (node.kind !== 'group') {
    const leafIssues: string[] = []
    checkLeaf(node, raw, path, leafIssues)
    if (leafIssues.length > 0) {
      issues.push(...leafIssues.map((i) => `${i} (default kept)`))
      return structuredClone(base)
    }
    return Array.isArray(raw) ? [...raw] : raw
  }
  const baseRec = isRecord(base) ? base : {}
  if (!isRecord(raw)) {
    issues.push(`${path || '(root)'}: expected an object (defaults kept)`)
    return structuredClone(base)
  }
  const out: Record<string, unknown> = {}
  for (const [k, child] of Object.entries(node.children)) {
    const p = path ? `${path}.${k}` : k
    if (!(k in raw)) {
      issues.push(`${p}: missing (default used)`)
      out[k] = structuredClone(baseRec[k])
    } else out[k] = upgradeNode(child, baseRec[k], raw[k], p, issues)
  }
  for (const k of Object.keys(raw)) {
    if (!(k in node.children)) issues.push(`${path ? `${path}.` : ''}${k}: unknown key (dropped)`)
  }
  return out
}

/**
 * Load persisted calculation settings that may predate or postdate this version's schema (settings file, chart-file
 * snapshot): known valid keys are kept, everything else comes from `base` (default: the defaults) and is listed in
 * `issues`. Use mergeCalcSettings for user input, which rejects instead.
 */
export function upgradeCalcSettings(raw: unknown, base: CalcSettings = DEFAULT_CALC_SETTINGS): { settings: CalcSettings; issues: string[] } {
  const issues: string[] = []
  const settings = upgradeNode(CALC_SETTINGS_SCHEMA, base, raw, '', issues) as CalcSettings
  return { settings, issues }
}

/** Display-settings counterpart of upgradeCalcSettings. */
export function upgradeDisplaySettings(raw: unknown, base: DisplaySettings = DEFAULT_DISPLAY_SETTINGS): { settings: DisplaySettings; issues: string[] } {
  const issues: string[] = []
  const settings = upgradeNode(DISPLAY_SETTINGS_SCHEMA, base, raw, '', issues) as DisplaySettings
  return { settings, issues }
}

/** Issues for a complete CalcSettings object (empty array = valid). */
export function validateCalcSettings(s: unknown): string[] {
  const issues: string[] = []
  validateNode(CALC_SETTINGS_SCHEMA, s, '', issues)
  return issues
}

/** Issues for a complete DisplaySettings object (empty array = valid). */
export function validateDisplaySettings(s: unknown): string[] {
  const issues: string[] = []
  validateNode(DISPLAY_SETTINGS_SCHEMA, s, '', issues)
  return issues
}

/** Fresh deep copy of the defaults. */
export function defaultCalcSettings(): CalcSettings {
  return structuredClone(DEFAULT_CALC_SETTINGS)
}

export function defaultDisplaySettings(): DisplaySettings {
  return structuredClone(DEFAULT_DISPLAY_SETTINGS)
}

/**
 * Apply a partial patch to `base` (default: the defaults). Throws SettingsError listing every invalid or unknown key;
 * never silently drops or coerces a value.
 */
export function mergeCalcSettings(patch: DeepPartial<CalcSettings> | undefined, base: CalcSettings = DEFAULT_CALC_SETTINGS): CalcSettings {
  const issues: string[] = []
  const merged = mergeNode(CALC_SETTINGS_SCHEMA, base, patch ?? {}, '', issues) as CalcSettings
  if (issues.length > 0) throw new SettingsError(issues)
  return merged
}

export function mergeDisplaySettings(
  patch: DeepPartial<DisplaySettings> | undefined,
  base: DisplaySettings = DEFAULT_DISPLAY_SETTINGS,
): DisplaySettings {
  const issues: string[] = []
  const merged = mergeNode(DISPLAY_SETTINGS_SCHEMA, base, patch ?? {}, '', issues) as DisplaySettings
  if (issues.length > 0) throw new SettingsError(issues)
  return merged
}

/** Throw SettingsError unless `s` is a complete, valid CalcSettings. */
export function assertCalcSettings(s: unknown): asserts s is CalcSettings {
  const issues = validateCalcSettings(s)
  if (issues.length > 0) throw new SettingsError(issues)
}

/**
 * KP preset (astro-core §5.3): ayanamsa KRISHNAMURTI + Placidus bhavas, each overridable afterwards. Applied by the
 * UI when the user toggles `kp.enabled`; never re-applied at compute time.
 */
export function applyKpPreset(s: CalcSettings): CalcSettings {
  const out = structuredClone(s)
  out.core.kp.enabled = true
  out.core.ayanamsa.mode = 'KRISHNAMURTI'
  out.core.houses.bhavaSystem = 'placidus'
  return out
}

/** Effective chalit system (astro-core §5.3: DEFAULT = houses.bhavaSystem). */
export function effectiveChalitSystem(s: CalcSettings): CalcSettings['core']['houses']['bhavaSystem'] {
  const c = s.core.houses.chalitSystem
  return c === 'sameAsBhavaSystem' ? s.core.houses.bhavaSystem : c
}

/** Dasha year length in days for the linear models (dashas §1.2); `trueSolarSidereal` reports the sidereal mean. */
export function dashaYearDays(s: CalcSettings): number {
  // spec dashas §1.2 year-length table
  switch (s.dasha.dasha.yearLength) {
    case 'sidereal':
    case 'trueSolarSidereal':
      return 365.256363004
    case 'julian':
      return 365.25
    case 'gregorian':
      return 365.2425
    case 'tropical':
      return 365.24219
    case 'savana':
      return 360
    case 'custom':
      return s.dasha.dasha.customYearDays
  }
}
