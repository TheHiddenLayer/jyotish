/**
 * UT-13 T4 soundness of `ChartResult.indeterminate` (docs/spec/unknown-time.md UT-7): for random unknown-time charts,
 * known-time charts at t_j = U0 + j(U1 − U0)/48, j = 0..47, agree with the working chart on every key that is not
 * listed. The key-to-extractor map below covers every key family of UT-7.2 and every other field of the chart
 * (continuous values excepted, UT-7), so a field that changes over the day without a key fails here.
 * Count: E15_T4_CHARTS (spec: 200 in the evidence run; default 12, one per settings variant), plus the clock edge cases.
 */
import { describe, expect, it } from 'vitest'
import type { ArgalaAtReference, ArudhaSet, CalcSettings, ChartInput, ChartResult, DeepPartial } from '@shared/types'
import { PLANET_IDS, SEVEN_PLANET_IDS, STAR_PLANET_IDS } from '@shared/types'
import { SIGN_LORD } from '@shared/constants'
import { computeChart } from '@engine/index'
import { bhaveshaFrom, chartYogaKeys } from '@engine/bhavesha'
import { TimeError, utcMsToJd, wallMs } from '@engine/time/civil'
import { knownChartAt, offsetAt, randomCases, S } from './helpers'

const SAMPLES = 48

const VARIANTS: DeepPartial<CalcSettings>[] = [
  {},
  { core: { positions: { topocentric: true } } },
  { core: { combustion: { measure: 'kalamsha', useRetrogradeOrbs: true } } },
  { vargas: { experimental: true, d2: { method: 'kashinatha' }, d3: { method: 'somanatha' }, parivrittiOverride: ['D30', 'D45'] } },
  { vargas: { vimshopaka: { horaSpecial: true, includeNodes: true }, amsa: { goodVarga: 'bphsWithArudha' }, d60: { countFrom: 'aries' } } },
  { core: { nodes: { type: 'true', alwaysRetrograde: false } } },
  // relationshipMode naisargika and the Phaladīpikā Dīptādi (Wave 2A close): the per-graha avasthā keys under both readings
  { jaimini: { karaka: { tiePrecision: 'arcsecond', scheme: 'sevenNoPitri' }, dignity: { exaltationScope: 'wholeSign', relationshipMode: 'naisargika' } } },
  { strength: { common: { mercuryRule: 'majority', mercuryTieRule: 'nearest', nodesCountForMercury: true } } },
  { core: { time: { unknownAnchor: 'sunrise' }, sunrise: { definition: 'upperLimbRefracted' } } },
  { panchanga: { ritu: { system: 'solarSidereal' }, ayana: { system: 'tropical' }, calendarAyanamsa: 'RAMAN' } },
  { core: { ayanamsa: { mode: 'KRISHNAMURTI' } }, vargas: { experimental: true, d108: { method: 'parivritti' } } },
  { core: { grahaYuddha: { maxSeparationDeg: 5 } }, jaimini: { avastha: { deeptadiScheme: 'phaladeepika3' } } },
]
const T4_CHARTS = Number(process.env['E15_T4_CHARTS'] ?? VARIANTS.length)

const edgeInput = (name: string, tz: string, lat: number, lon: number, [year, month, day]: [number, number, number]): ChartInput => ({
  name,
  dateTime: { year, month, day, hour: 12, minute: 0, second: 0 },
  place: { name, lat, lon, elevation: 0, tz },
  timeMode: 'zone',
  timeKnown: false,
})
/**
 * The clock edge cases of UT-2 and UT-3, run with every count: a repeated date (about 48 h; under both LMT policies),
 * the one-second step after a gap, the 26 h day, and the day of two noons. And the day walk's polar edges (UT-7.1(c),
 * fix round 1): Norilsk 2031-05-24 (a sunrise no civil date claims, astro-core §6.4.1 kind (b); E15-V19) and 05-25
 * (that day ends 1 d after it, without a next sunrise), Tromsø 2026-11-28 under upperLimbRefracted (E15-V22).
 * And the `bodies.<P>.motion` rule's last sample step (UT-7.2, fix round 2): `stationary` (astro-core §7.1, a
 * threshold on |speed|) turns true in the last hour of the day, after t_23, with no station in the window: Sydney
 * 2024-04-01 (Me; the noon chart has it false, true from 23:17 on) and New Delhi 2026-12-11 (Ju; 23:59 true, noon
 * false). Those two add known-time charts at 23:30 and 23:59 (`extraWall`), past the last j/48 sample, and assert
 * that the key is flagged and really changes (`mustChange`), so they keep exercising the rule. And the rule's guard
 * (stationaryFraction ≥ 0.49): Kathmandu 2020-10-12 with stationaryFraction 0.611276632, whose Mars threshold
 * (0.3203089552 °/d) lies about 4e-8 °/d below the retrograde speed peak (|v| = 0.320308995 °/d at 01:39 UT, from
 * pyswisseph; above the threshold from about 01:23 to 01:48 UT, between the hourly samples at 01:15 and 02:15 UT, which
 * stay stationary). Without the guard no sample sees the turn and `bodies.Ma.motion` is not flagged; the known-time
 * charts at 01:45 UT (j = 15) and at 07:20 NPT (01:35 UT) are not stationary. And the true node with its own direction
 * (alwaysRetrograde off), always flagged: New Delhi 2024-04-06, where the node is direct all day (pyswisseph: +0.0014
 * to +0.0024 °/d at the hourly samples) except for about 17 s at 23:09:41–23:09:58 IST (17:39:41 UT), where SE's
 * true node jumps at a Moon ephemeris segment boundary and its speed reads −0.013 °/d; the known-time chart at
 * 23:09:50 IST has Rahu and Ketu retrograde. And the combustion orb key (UT-7.2 test (c), Wave 2A close): New Delhi
 * 2024-04-02, a Mercury station at 03:43:42 IST, where `dignity.combustion.Me.orb` is flagged and the orb really turns
 * from 14° to 12°. And test (c)'s combustion points (IR-SU Request 16, 2026-12-13): three New Delhi days under orbs
 * the settings accept, where a combust flag changes and returns inside one hourly sample step (the Moon around a new
 * moon, Venus around an inferior conjunction, Mercury around a greatest elongation), each with an extra known-time
 * chart in the middle of that span; and Chennai 1987-08-23 under `excludeCombust` with Venus's orbs {0.0005, 0.0005},
 * where the Mars–Venus exclusion's `combustB` turns inside one step (test (d)). And a station as a combustion point
 * (Port-C hub review 2): Chennai 2024-04-25, where Mercury's orb turns at its station and its flag holds all day, and
 * New Delhi 2024-04-02 under Mercury's orbs {14.57, 12}, combust only from 03:17:55 IST to its station at 03:43:42.
 */
/** A wall time of the civil date: hour, minute and optional second. */
type Wall = readonly [hour: number, minute: number, second?: number]
interface EdgeCase {
  input: ChartInput
  variant: DeepPartial<CalcSettings>
  /** Extra known-time charts at these wall times of the civil date (no clock change on these dates). */
  extraWall?: readonly Wall[]
  /** Keys that must be flagged and must change at some sample. */
  mustChange?: readonly string[]
}
const EDGE_CASES: EdgeCase[] = [
  { input: edgeInput('Apia', 'Pacific/Apia', -13.83333, -171.76667, [1892, 7, 4]), variant: { core: { time: { lmtPolicy: 'zoneLmt' } } } },
  { input: edgeInput('Apia', 'Pacific/Apia', -13.83333, -171.76667, [1892, 7, 4]), variant: {} },
  // fix round 4 (E15-V27): the sunrise anchor on the repeated date takes the first occurrence's sunrise
  { input: edgeInput('Apia', 'Pacific/Apia', -13.83333, -171.76667, [1892, 7, 4]), variant: { core: { time: { lmtPolicy: 'zoneLmt', unknownAnchor: 'sunrise' } } } },
  { input: edgeInput('Apia', 'Pacific/Apia', -13.83333, -171.76667, [1892, 7, 4]), variant: { core: { time: { unknownAnchor: 'sunrise' } } } },
  { input: edgeInput('Santiago', 'America/Santiago', -33.10906, -70.28062, [1916, 7, 1]), variant: {} },
  { input: edgeInput('St Johns', 'America/St_Johns', 47.56494, -52.70931, [1988, 10, 29]), variant: {} },
  { input: edgeInput('New York', 'America/New_York', 40.71427, -74.00597, [1883, 11, 18]), variant: { core: { time: { lmtPolicy: 'zoneLmt' } } } },
  { input: edgeInput('Norilsk', 'Asia/Krasnoyarsk', 69.3558, 88.1893, [2031, 5, 24]), variant: { core: { time: { unknownAnchor: 'sunrise' } } } },
  { input: edgeInput('Norilsk', 'Asia/Krasnoyarsk', 69.3558, 88.1893, [2031, 5, 25]), variant: {} },
  { input: edgeInput('Tromso', 'Europe/Oslo', 69.6489, 18.95508, [2026, 11, 28]), variant: { core: { sunrise: { definition: 'upperLimbRefracted' } } } },
  {
    input: edgeInput('Sydney', 'Australia/Sydney', -33.86785, 151.20732, [2024, 4, 1]),
    variant: {},
    extraWall: [
      [23, 30],
      [23, 59],
    ],
    mustChange: ['bodies.Me.motion'],
  },
  {
    input: edgeInput('New Delhi', 'Asia/Kolkata', 28.63576, 77.22445, [2026, 12, 11]),
    variant: {},
    extraWall: [
      [23, 30],
      [23, 59],
    ],
    mustChange: ['bodies.Ju.motion'],
  },
  {
    input: edgeInput('Kathmandu', 'Asia/Kathmandu', 27.70169, 85.3206, [2020, 10, 12]),
    variant: { core: { motion: { stationaryFraction: 0.611276632 } } },
    extraWall: [[7, 20]],
    mustChange: ['bodies.Ma.motion'],
  },
  {
    input: edgeInput('New Delhi', 'Asia/Kolkata', 28.63576, 77.22445, [2024, 4, 6]),
    variant: { core: { nodes: { type: 'true', alwaysRetrograde: false } } },
    extraWall: [[23, 9, 50]],
    mustChange: ['bodies.Ra.motion', 'bodies.Ke.motion'],
  },
  // Wave 2A close (UT-7.2 test (c), ruling W8): Mercury stations at 03:43:42 IST, so its orb turns from 14° to 12°
  {
    input: edgeInput('New Delhi', 'Asia/Kolkata', 28.63576, 77.22445, [2024, 4, 2]),
    variant: {},
    mustChange: ['bodies.Me.motion', 'dignity.combustion.Me.orb'],
  },
  // Wave 2A close (ruling W8): the Moon leaves the Sun's 12° orb (14.47° at 00:00 → 0.27° at 23:59: it enters it) and
  // crosses navāṃśas, so its combustion flag and its puṣkara flag change; Ma, Me, Ju, Ve and Sa keep both all day
  { input: edgeInput('Chennai', 'Asia/Kolkata', 13.0878, 80.2785, [1980, 3, 16]), variant: {}, mustChange: ['dignity.combustion.Mo', 'points.pushkara.Mo'] },
  // Mercury combust all day (6.69° → 4.84° from the Sun, orb 14): never flagged; and (natures.Me test (i)) the Moon
  // moves Le → Vi without reaching Aq, Mercury's sign with the Sun and Ketu: natures.Me is not flagged
  { input: edgeInput('Chennai', 'Asia/Kolkata', 13.0878, 80.2785, [1980, 3, 3]), variant: {} },
  // UT-7.2 test (d) per pair: Mars and Venus inside the 1° orb all day, Venus winning by northernLatitude at every
  // instant: no dignity.yuddha.<P> is flagged, so every sample must keep the working chart's war
  { input: edgeInput('Chennai', 'Asia/Kolkata', 13.0878, 80.2785, [1987, 8, 23]), variant: {} },
  // UT-7.2 test (c), rule A (IR-SU Request 16): the Moon combust only from 06:08:43 to 06:35:00 IST (new moon 06:21:51)
  {
    input: edgeInput('New Delhi', 'Asia/Kolkata', 28.63576, 77.22445, [2026, 12, 9]),
    variant: { core: { combustion: { orbs: { Mo: { direct: 0.1, retrograde: 0.1 } } } } },
    extraWall: [[6, 20]],
    mustChange: ['dignity.combustion.Mo'],
  },
  // rule A: Venus combust only from 11:02:11 to 11:55:59 IST (inferior conjunction 11:29:05)
  {
    input: edgeInput('New Delhi', 'Asia/Kolkata', 28.63576, 77.22445, [2399, 4, 29]),
    variant: { core: { combustion: { orbs: { Ve: { direct: 0.03, retrograde: 0.03 } } } } },
    extraWall: [[11, 29]],
    mustChange: ['dignity.combustion.Ve'],
  },
  // rule B: Mercury combust at every hourly sample, not from 18:04:49 to 18:33:17 IST (greatest elongation 18:19:02)
  {
    input: edgeInput('New Delhi', 'Asia/Kolkata', 28.63576, 77.22445, [2399, 11, 18]),
    variant: { core: { combustion: { orbs: { Me: { direct: 22.738147, retrograde: 22.738147 } } } } },
    extraWall: [[18, 19]],
    mustChange: ['dignity.combustion.Me'],
  },
  // test (d) under excludeCombust: Venus combust only from 11:52:00 to 11:57:14 IST (superior conjunction 11:54:37),
  // Mars all day, so the Mars–Venus exclusion's combustB turns between the samples
  {
    input: edgeInput('Chennai', 'Asia/Kolkata', 13.0878, 80.2785, [1987, 8, 23]),
    variant: { core: { combustion: { orbs: { Ve: { direct: 0.0005, retrograde: 0.0005 } } }, grahaYuddha: { excludeCombust: true } } },
    extraWall: [[11, 54, 37]],
    mustChange: ['dignity.combustion.Ve', 'dignity.yuddha.Ma', 'dignity.yuddha.Ve'],
  },
  // test (c), a station (Port-C hub review 2): Mercury's direct station at 18:24:53 IST turns its orb from 12° to 14°,
  // and |e| stays 19.05°–20.05°, so dignity.combustion.Me is not listed and must hold at every known-time chart
  { input: edgeInput('Chennai', 'Asia/Kolkata', 13.0878, 80.2785, [2024, 4, 25]), variant: {}, mustChange: ['dignity.combustion.Me.orb'] },
  // test (c), a station: under Mercury's orbs {14.57, 12} it is combust at no hourly sample, but from 03:17:55 IST
  // (|e| 14.57°) to its retrograde station at 03:43:42 (|e| 14.552°), where the orb falls to 12°
  {
    input: edgeInput('New Delhi', 'Asia/Kolkata', 28.63576, 77.22445, [2024, 4, 2]),
    variant: { core: { combustion: { orbs: { Me: { direct: 14.57, retrograde: 12 } } } } },
    extraWall: [[3, 30]],
    mustChange: ['dignity.combustion.Me'],
  },
]

/** The instant of a wall time on the input's civil date (the zone offset at that instant; no clock change nearby). */
function wallInstant(input: ChartInput, s: CalcSettings, [hour, minute, second = 0]: Wall): number {
  const wall = wallMs({ ...input.dateTime, hour, minute, second })
  const ms = wall - offsetAt(input, s, wall - offsetAt(input, s, wall) * 60_000) * 60_000
  return utcMsToJd(ms, s.core.time.jdConversion).jdUt
}

// ---------------------------------------------------------------------------------------------------
// Discrete projection and comparison
// ---------------------------------------------------------------------------------------------------

/** Continuous values (UT-7: not keys; their ranges are `unknownTime.arcs`). */
const CONTINUOUS: ReadonlySet<string> = new Set([
  'lon',
  'degInSign',
  'fraction',
  'lat',
  'distanceAu',
  'speedLon',
  'speedLat',
  'declination',
  'rightAscension',
  'tropicalLon',
  'illuminatedFraction',
  'elongationDeg',
  'phaseAngleDeg',
  'advancement',
  'distanceDeg',
  'separationDeg',
  'latA',
  'latB',
  'magA',
  'magB',
  'vargaDeg',
  'elapsedFraction',
])

function discrete(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(discrete)
  if (v !== null && typeof v === 'object') {
    const o: Record<string, unknown> = {}
    for (const [k, x] of Object.entries(v)) if (!CONTINUOUS.has(k)) o[k] = discrete(x)
    return o
  }
  return v
}

/** JD instants (two roots of one event, or one sunrise found from two instants) agree within ≈ 0.9 s. */
const INSTANT_TOL_DAYS = 1e-5

/** The path of the first difference, or null. */
function firstDiff(a: unknown, b: unknown, path = ''): string | null {
  if (typeof a === 'number' && typeof b === 'number') {
    if (a === b) return null
    if (Math.abs(a) > 1e6 && Math.abs(b) > 1e6 && Math.abs(a - b) <= INSTANT_TOL_DAYS) return null
    return `${path}: ${a} ≠ ${b}`
  }
  if (Array.isArray(a) && Array.isArray(b)) {
    if (a.length !== b.length) return `${path}: length ${a.length} ≠ ${b.length}`
    for (let i = 0; i < a.length; i++) {
      const d = firstDiff(a[i], b[i], `${path}[${i}]`)
      if (d !== null) return d
    }
    return null
  }
  if (a !== null && b !== null && typeof a === 'object' && typeof b === 'object' && !Array.isArray(a) && !Array.isArray(b)) {
    const ka = Object.keys(a).sort()
    const kb = Object.keys(b).sort()
    if (ka.join() !== kb.join()) return `${path}: keys ${ka.join()} ≠ ${kb.join()}`
    for (const k of ka) {
      const d = firstDiff((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k], `${path}.${k}`)
      if (d !== null) return d
    }
    return null
  }
  return Object.is(a, b) || (a === 0 && b === 0) ? null : `${path}: ${JSON.stringify(a)} ≠ ${JSON.stringify(b)}`
}

// ---------------------------------------------------------------------------------------------------
// Key-to-extractor map (UT-7.2 families, plus the fields UT-7.2 says never change: "never" keys)
// ---------------------------------------------------------------------------------------------------

type Rec = Record<string, unknown>
const rec = (v: unknown): Rec => (v ?? {}) as Rec
type Extractor = (c: ChartResult, m: RegExpExecArray) => unknown
const g = (m: RegExpExecArray, i: number): string => m[i] as string

const VARGA_POSITION_OWN_KEYS = ['deity', 'lord', 'dignity']
/** The varga points with sub-keys (UT-7.2): the grahas and the Sun-based upagrahas. */
const BODY_POINTS: ReadonlySet<string> = new Set([...PLANET_IDS, 'Dh', 'Vy', 'Pv', 'IC', 'UK'])
/** The ārūḍha set of varga K (jaimini-misc §7.4; D1 is the top-level set). */
const arudhaSet = (c: ChartResult, K: string): ArudhaSet | undefined => (K === 'D1' ? c.arudhas : c.arudhas.byVarga?.[K as 'D9'])
/** The argalā entries at reference R (points §8), when the chart has `argala`. */
const argalaAt = (c: ChartResult, R: string): ArgalaAtReference | undefined => c.argala?.byReference.find((a) => String(a.reference) === R)
/** Sun-based upagraha longitudes (jaimini-misc §9.1): `upagrahas.<name>` and the sign alone, `upagrahas.<name>.sign`. */
const SUN_UPAGRAHA_FIELDS: ReadonlySet<string> = new Set(['dhuma', 'vyatipata', 'parivesha', 'indrachapa', 'upaketu'])
/** strength §B1.2: the order of `saptavargajaByVarga`. */
const SAPTAVARGA: readonly string[] = ['D1', 'D2', 'D3', 'D7', 'D9', 'D12', 'D30']
/** The `ShadbalaPlanet` values with a key of their own (UT-7.2 strength keys) and the fields each key also covers. */
const SHADBALA_VALUES: readonly string[] = [
  'uchcha', 'saptavargaja', 'ojayugma', 'kendradi', 'drekkana', 'sthana', 'dig', 'natonnata', 'paksha', 'tribhaga', 'abda', 'masa', 'vara', 'hora',
  'ayana', 'yuddha', 'kala', 'cheshta', 'naisargika', 'drik', 'total', 'required',
]
const SHADBALA_WITH: Readonly<Record<string, readonly string[]>> = { cheshta: ['cheshtaKendra'], total: ['rupas', 'ratio'] }
const shadbalaOf = (c: ChartResult, P: string): Rec | undefined => (c.strength.shadbala === null ? undefined : rec(rec(c.strength.shadbala)[P]))
const shadbalaValue = (c: ChartResult, C: string, P: string): unknown => {
  const r = shadbalaOf(c, P)
  return r === undefined ? null : [C, ...(SHADBALA_WITH[C] ?? [])].map((f) => r[f])
}
const saptavargaValue = (c: ChartResult, V: string, P: string): unknown => {
  const r = shadbalaOf(c, P)
  return r === undefined ? null : (r['saptavargajaByVarga'] as number[])[SAPTAVARGA.indexOf(V)]
}
const ishtaValue = (c: ChartResult, P: string): unknown => {
  const r = shadbalaOf(c, P)
  return r === undefined ? null : [r['ishta'], r['kashta']]
}
/**
 * The vargas §1.5 record fields of a varga position that keys other than `vargas.<K>.<P>.dignity` cover (ruling W14:
 * that key covers `display` alone). `lord`, the four sign booleans and `naisargika` follow the K sign alone
 * (`vargas.<K>.<P>`). `tatkalika` and `compound` follow the K sign's lord or a D1 sign, `partition` the D1 partition:
 * the pseudo-key `vargas.<K>.<P>.dignityRest`, covered by `vargas.<K>.<P>` or `dignity` (tests (a) and (b)).
 */
const DIGNITY_BY_SIGN = ['lord', 'inExaltSign', 'inDebilSign', 'inMtSign', 'inOwnSign', 'naisargika'] as const
const DIGNITY_REST = ['tatkalika', 'compound', 'partition'] as const
const dignityPart = (d: unknown, fields: readonly string[]): unknown => (d === null || d === undefined ? d : fields.map((f) => rec(d)[f]))
/** A pseudo-key of the map (not an engine key) and the keys any one of which covers it. */
function coveredBy(key: string): string[] | null {
  const m = /^vargas\.(D\d+)\.(\w+)\.dignityRest$/.exec(key)
  return m === null ? null : [`vargas.${m[1] as string}.${m[2] as string}`, 'dignity']
}

const FAMILIES: readonly [RegExp, Extractor][] = [
  // always flagged (UT-7.2 first table)
  [/^(lagna|houses|arudhas|specialLagnas|strength|ashtakavarga|functional|yogas|kuja|points|argala)$/, (c, m) => rec(c)[g(m, 1)]],
  [/^upagrahas\.(\w+)$/, (c, m) => rec(c.upagrahas)[g(m, 1)]],
  // UT-7.2 (ruling W14): the sign of a Sun-based upagraha's longitude
  [/^upagrahas\.(\w+)\.sign$/, (c, m) => Math.floor((rec(c.upagrahas)[g(m, 1)] as number) / 30)],
  // UT-7.2 strength keys (ruling W14): one value of one graha, a row of seven, the Saptavargaja of one varga, Iṣṭa/Kaṣṭa
  [/^strength\.shadbala\.saptavargaja\.(D\d+)\.(\w\w)$/, (c, m) => saptavargaValue(c, g(m, 1), g(m, 2))],
  [/^strength\.shadbala\.saptavargaja\.(D\d+)$/, (c, m) => SEVEN_PLANET_IDS.map((P) => saptavargaValue(c, g(m, 1), P))],
  [/^strength\.shadbala\.(\w+)\.(\w\w)$/, (c, m) => shadbalaValue(c, g(m, 1), g(m, 2))],
  [/^strength\.shadbala\.(\w+)$/, (c, m) => SEVEN_PLANET_IDS.map((P) => shadbalaValue(c, g(m, 1), P))],
  [/^strength\.ishtaKashta\.(\w\w)$/, (c, m) => ishtaValue(c, g(m, 1))],
  [/^strength\.ishtaKashta$/, (c) => SEVEN_PLANET_IDS.map((P) => ishtaValue(c, P))],
  // UT-7.2 (Wave 2A residue, ruling W14): the Kāla context's ahargana and the Moon's own Pakṣa side
  [/^strength\.(ahargana|moonPakshaBenefic)$/, (c, m) => rec(c.strength.context)[g(m, 1)]],
  [/^dashas\.(\w+)$/, (c, m) => rec(c.dashas)[g(m, 1)]],
  // bodies
  [/^bodies\.(\w\w)\.sign$/, (c, m) => rec(c.bodies)[g(m, 1)] && (rec(c.bodies)[g(m, 1)] as Rec)['sign']],
  [
    /^bodies\.(\w\w)\.nakshatra$/,
    (c, m) => {
      const n = rec(rec(rec(c.bodies)[g(m, 1)])['nakshatra'])
      return [n['index'], n['lord']]
    },
  ],
  [
    /^bodies\.(\w\w)\.pada$/,
    (c, m) => {
      const n = rec(rec(rec(c.bodies)[g(m, 1)])['nakshatra'])
      return [n['pada'], n['padaIndex']]
    },
  ],
  [
    /^bodies\.(\w\w)\.motion$/,
    (c, m) => {
      const b = rec(rec(c.bodies)[g(m, 1)])
      return [b['retrograde'], b['stationary']]
    },
  ],
  [/^bodies\.Mo\.phase$/, (c) => [c.bodies.Mo.phase?.waxing, c.bodies.Mo.phase?.frame]],
  // vargas
  [
    /^vargas\.(D\d+)\.(\w+)\.amsa$/,
    (c, m) => {
      const p = rec(rec(rec(c.vargas.charts)[g(m, 1)])['positions'])[g(m, 2)] as Rec | undefined
      return p === undefined ? undefined : [p['deity'], p['lord']]
    },
  ],
  // UT-7.2 `vargas.<K>.<P>.sign` (K ≠ D1, Wave 2A close): the varga sign alone
  [/^vargas\.(D\d+)\.(\w+)\.sign$/, (c, m) => rec(rec(rec(rec(c.vargas.charts)[g(m, 1)])['positions'])[g(m, 2)])['sign']],
  // UT-7.2 `vargas.<K>.<P>.signLord` (2026-12-13): the lord of the varga sign
  [/^vargas\.(D\d+)\.(\w+)\.signLord$/, (c, m) => SIGN_LORD[rec(rec(rec(rec(c.vargas.charts)[g(m, 1)])['positions'])[g(m, 2)])['sign'] as number]],
  // ruling W14: the label shown (vargas §1.5.2); the rest of the record is covered by `vargas.<K>.<P>` and `dignity`
  [
    /^vargas\.(D\d+)\.(\w+)\.dignity$/,
    (c, m) => {
      const d = rec(rec(rec(rec(c.vargas.charts)[g(m, 1)])['positions'])[g(m, 2)])['dignity']
      return d === null || d === undefined ? d : rec(d)['display']
    },
  ],
  [/^vargas\.(D\d+)\.(\w+)\.dignityRest$/, (c, m) => dignityPart(rec(rec(rec(rec(c.vargas.charts)[g(m, 1)])['positions'])[g(m, 2)])['dignity'], DIGNITY_REST)],
  // UT-7.2 `vargas.<K>.<X>.sameAsD1` (ruling W14): whether the K sign is the D1 sign
  [
    /^vargas\.(D\d+)\.(\w+)\.sameAsD1$/,
    (c, m) => {
      const pos = (K: string): Rec => rec(rec(rec(rec(c.vargas.charts)[K])['positions'])[g(m, 2)])
      return pos(g(m, 1))['sign'] === pos('D1')['sign']
    },
  ],
  [/^vargas\.vargottama\.(D\d+)\.(\w+)$/, (c, m) => rec(rec(c.vargas.vargottama)[g(m, 1)])[g(m, 2)]],
  [/^vargas\.shashtiamsa\.(\w+)$/, (c, m) => rec(c.vargas.shashtiamsa)[g(m, 1)]],
  // UT-7.2 (Wave 2A residue, ruling W14): the vargas §5.1 nature alone
  [/^vargas\.shashtiamsa\.(\w+)\.nature$/, (c, m) => rec(rec(c.vargas.shashtiamsa)[g(m, 1)])['nature']],
  // UT-7.2 state walk of K (Wave 2A residue): the nine grahas whose K sign is s
  [
    /^vargas\.(D\d+)\.occupants\.(\d+)$/,
    (c, m) => {
      const pos = rec(rec(rec(c.vargas.charts)[g(m, 1)])['positions'])
      return PLANET_IDS.filter((P) => rec(pos[P])['sign'] === Number(g(m, 2)))
    },
  ],
  [/^vargas\.(vimshopaka|amsaGroups)$/, (c, m) => rec(c.vargas)[g(m, 1)]],
  // the per-graha keys (UT-7.2 vimśopaka walk): the score (every score is a multiple of 1/40), the grade, the group
  [
    /^vargas\.vimshopaka\.(\w+)\.(\w\w)$/,
    (c, m) => {
      const v = rec(rec(c.vargas.vimshopaka)[g(m, 1)])[g(m, 2)] as { score: number } | undefined
      return v === undefined ? undefined : Math.round(v.score * 1e6)
    },
  ],
  [/^vargas\.vimshopaka\.(\w+)\.(\w\w)\.grade$/, (c, m) => rec(rec(rec(c.vargas.vimshopaka)[g(m, 1)])[g(m, 2)])['grade']],
  [
    /^vargas\.amsaGroups\.(\w+)\.(\w\w)$/,
    (c, m) => {
      const v = rec(rec(c.vargas.amsaGroups)[g(m, 1)])[g(m, 2)] as { goodCount: number; name: string | null } | undefined
      return v === undefined ? undefined : [v.goodCount, v.name]
    },
  ],
  [
    /^vargas\.(D\d+)\.(\w+)$/,
    (c, m) => {
      const chart = rec(rec(c.vargas.charts)[g(m, 1)])
      const p = rec(rec(chart['positions'])[g(m, 2)])
      const own: Rec = {}
      // a graha or Sun-based upagraha: sign and part (amśa and dignity have their own keys); a Lagna- or
      // time-of-day point: the whole VargaPosition (UT-7.2 "Each key covers the whole VargaPosition")
      const whole = !BODY_POINTS.has(g(m, 2))
      for (const [k, v] of Object.entries(p)) if (k !== 'vargaDeg' && (whole || !VARGA_POSITION_OWN_KEYS.includes(k))) own[k] = v
      // a graha's dignity fields that follow its K sign (ruling W14: the `.dignity` key covers the label alone)
      if (!whole) own['dignityBySign'] = dignityPart(p['dignity'], DIGNITY_BY_SIGN)
      // UT-7.2: `charts[K].lagnaSign` is covered by `vargas.<K>.As`
      if (g(m, 2) === 'As') own['lagnaSign'] = chart['lagnaSign']
      return own
    },
  ],
  // never: the rest of a varga chart (its key and method)
  [
    /^vargas\.(D\d+)$/,
    (c, m) => {
      const chart = rec(rec(c.vargas.charts)[g(m, 1)])
      const out: Rec = {}
      for (const [k, v] of Object.entries(chart)) if (k !== 'positions' && k !== 'lagnaSign') out[k] = v
      return out
    },
  ],
  [/^tara\.(\w\w)$/, (c, m) => rec(c.tara)[g(m, 1)]],
  [/^avasthas\.baladi\.(\w\w)$/, (c, m) => rec(c.avasthas.baladi)[g(m, 1)]],
  // UT-7.2, Wave 2A close (ruling W8; E7c): one graha's Jāgradādi state, and its Dīptādi state record
  [/^avasthas\.jagradadi\.(\w\w)$/, (c, m) => rec(c.avasthas.jagradadi)[g(m, 1)]],
  [/^avasthas\.deeptadi\.(\w\w)$/, (c, m) => rec(rec(c.avasthas.deeptadi)['byPlanet'])[g(m, 1)]],
  [/^avasthas\.(\w+)$/, (c, m) => rec(c.avasthas)[g(m, 1)]],
  [/^(dignity|karakas)$/, (c, m) => rec(c)[g(m, 1)]],
  // UT-7.2 state walk (UT-7.1(d), Wave 2A residue, ruling W14): one kāraka role's grahas, one participant's
  // advancement (continuous), the kārakāṃśa candidates
  [
    /^karakas\.(AK|AmK|BK|MK|PiK|PK|GK|DK|MK\/PK)$/,
    (c, m) => PLANET_IDS.filter((P) => c.karakas.assignments.some((a) => a.karaka === g(m, 1) && a.planet === P)),
  ],
  [/^karakas\.(\w\w)\.advancement$/, (c, m) => c.karakas.assignments.find((a) => a.planet === g(m, 1))?.advancement],
  [/^karakas\.karakamsha$/, (c) => c.karakas.karakamsha?.candidates],
  // one pada's sign and 10th-taken flag, its lord, the Upapada, a co-lord resolution: of K's set (D1 the top level)
  [
    /^arudhas\.(D\d+)\.A(\d+)$/,
    (c, m) => {
      const p = arudhaSet(c, g(m, 1))?.padas.find((x) => x.house === Number(g(m, 2)))
      return p === undefined ? undefined : [p.sign, p.exceptionApplied]
    },
  ],
  [/^arudhas\.(D\d+)\.A(\d+)\.lord$/, (c, m) => arudhaSet(c, g(m, 1))?.padas.find((x) => x.house === Number(g(m, 2)))?.lordUsed],
  [
    /^arudhas\.(D\d+)\.UL$/,
    (c, m) => {
      const a = arudhaSet(c, g(m, 1))
      return a === undefined ? undefined : [a.ul, a.ulHouse]
    },
  ],
  [
    /^arudhas\.(D\d+)\.colord\.(scorpio|aquarius)$/,
    (c, m) => {
      const r = arudhaSet(c, g(m, 1))?.coLords[g(m, 2) as 'scorpio' | 'aquarius']
      return r === undefined ? undefined : [r.lord, r.rule]
    },
  ],
  // one argalā reference, one of its entries (houses a/b)
  [/^argala\.(\d+|AL)$/, (c, m) => argalaAt(c, g(m, 1))],
  [/^argala\.(\d+|AL)\.(\d+\/\d+)$/, (c, m) => argalaAt(c, g(m, 1))?.entries.find((e) => e.houses.join('/') === g(m, 2))],
  // one Aṣṭakavarga value (never a raw BAV total: constant, strength §A3)
  [/^ashtakavarga\.(bav|trikona|ekadhipatya)\.(\w\w)\.(\d+)$/, (c, m) => c.ashtakavarga[g(m, 1) as 'bav'][g(m, 2) as 'Su'][Number(g(m, 3))]],
  [/^ashtakavarga\.(trikona|ekadhipatya)\.(\w\w)\.total$/, (c, m) => c.ashtakavarga[g(m, 1) as 'trikona'][g(m, 2) as 'Su'].reduce((x, y) => x + y, 0)],
  [/^ashtakavarga\.sav\.(\d+)$/, (c, m) => c.ashtakavarga.sav[Number(g(m, 1))]],
  [/^ashtakavarga\.prastara\.(\w\w)$/, (c, m) => SEVEN_PLANET_IDS.map((T) => c.ashtakavarga.prastara[T][g(m, 1) as 'Su'])],
  [/^ashtakavarga\.prastara\.(\w\w)\.(\w\w)\.(\d+)$/, (c, m) => c.ashtakavarga.prastara[g(m, 1) as 'Su'][g(m, 2) as 'Su'][Number(g(m, 3))]],
  [/^ashtakavarga\.pinda\.(\w\w)\.(rasi|graha|shodhya)$/, (c, m) => c.ashtakavarga.pinda[g(m, 1) as 'Su'][g(m, 2) as 'rasi']],
  // the grahas casting a full (partial, with its grade) dṛṣṭi on X's D1 sign; X never aspects its own sign
  [
    /^dignity\.aspects\.(\w\w)\.(full|partial)$/,
    (c, m) => {
      const X = g(m, 1)
      const sign = X === 'As' ? c.lagna.sign : c.bodies[X as 'Su'].sign
      const on = c.dignity.grahaAspects.filter((a) => a.toSign === sign && a.from !== X)
      return g(m, 2) === 'full' ? PLANET_IDS.filter((P) => on.some((a) => a.from === P && a.grade === 1)) : PLANET_IDS.map((P) => on.find((a) => a.from === P && a.grade < 1)?.grade ?? 0)
    },
  ],
  // UT-7.2 test (c), Wave 2A close: the combustion orb alone
  [/^dignity\.combustion\.(\w\w)\.orb$/, (c, m) => rec(rec(c.dignity.combustion)[g(m, 1)])['orbDeg']],
  // UT-7.2 test (c), Wave 2A close (ruling W8): the combustion record without its orb (the distance is continuous)
  [
    /^dignity\.combustion\.(\w\w)$/,
    (c, m) => {
      const r = rec(rec(c.dignity.combustion)[g(m, 1)])
      return [r['combust'], r['measure'], r['fellBackToLongitude']]
    },
  ],
  // UT-7.2 test (d) per pair, Wave 2A close: P's wars and exclusions (separations, latitudes, magnitudes continuous)
  [
    /^dignity\.yuddha\.(\w\w)$/,
    (c, m) => {
      const P = g(m, 1)
      return [
        c.dignity.yuddha.filter((w) => w.a === P || w.b === P).map((w) => [w.a, w.b, w.winner, w.loser, w.rule]),
        c.dignity.yuddhaExcluded.filter((e) => e.a === P || e.b === P).map((e) => [e.a, e.b, e.reason, e.combustA, e.combustB]),
      ]
    },
  ],
  // IR-BT §6.3 (ruling C98; landed by C53, IR-BT §14 item 13): whether P's D1 label is `exalted`
  [/^dignity\.(\w\w)\.exalted$/, (c, m) => c.dignity.dignity[g(m, 1) as 'Su'] === 'exalted'],
  // points §6, Wave 2A close: one point's puṣkara navāṃśa flag
  [/^points\.pushkara\.(\w\w)$/, (c, m) => rec(rec(c.points)['pushkara'])[g(m, 1)]],
  [/^natures\.(\w\w)$/, (c, m) => rec(rec(c.natures)['byPlanet'])[g(m, 1)]],
  [/^panchanga\.(\w+)$/, (c, m) => rec(c.panchanga)[g(m, 1)]],
  [/^meta$/, (c) => c.meta],
  // IR-OV §4.2: no key; the record counted from the Moon, each house's occupants as a set (their order is the working
  // instant's listing, §2.4). A known-time chart's own record counts from its Lagna, so its Moon record is computed.
  [
    /^bhavesha$/,
    (c) => {
      const r = c.bhavesha?.reference === 'moon' ? c.bhavesha : bhaveshaFrom('moon', c.bodies.Mo.sign, c.bodies, chartYogaKeys(c))
      return { ...r, houses: r.houses.map((x) => ({ ...x, occupants: [...x.occupants].sort() })) }
    },
  ],
]

function extractorOf(key: string): ((c: ChartResult) => unknown) | null {
  for (const [re, f] of FAMILIES) {
    const m = re.exec(key)
    if (m !== null) return (c) => f(c, m)
  }
  return null
}

/** Top-level fields: compared through the keys below, or not facts of the birth (record, settings, warnings, …). */
const KEYED_TOP = new Set([
  'bodies', 'lagna', 'houses', 'vargas', 'dignity', 'karakas', 'arudhas', 'specialLagnas', 'upagrahas', 'tara', 'avasthas', 'dashas',
  'panchanga', 'ashtakavarga', 'strength', 'natures', 'functional', 'yogas', 'kuja', 'points', 'argala', 'meta', 'bhavesha',
])
/** `ayanamsa` is a continuous value; `time`, `input`, `settings`, `warnings` and the unknown-time fields describe the computation. */
const NOT_FACTS = new Set(['input', 'settings', 'time', 'ayanamsa', 'warnings', 'sensitivity', 'indeterminate', 'unknownTime'])
const BODY_FIELDS = new Set(['id', 'sign', 'nakshatra', 'phase', 'retrograde', 'stationary', ...CONTINUOUS])

/** Every key of the chart: UT-7.2 keys whose field exists, and the "never" keys of the fields no rule may flag. */
function universe(c: ChartResult): string[] {
  const k: string[] = []
  for (const f of ['lagna', 'houses', 'arudhas', 'specialLagnas', 'strength', 'ashtakavarga', 'functional', 'yogas', 'kuja', 'points', 'argala']) {
    if (rec(c)[f] !== undefined) k.push(f)
  }
  for (const u of Object.keys(c.upagrahas)) {
    k.push(`upagrahas.${u}`)
    if (SUN_UPAGRAHA_FIELDS.has(u)) k.push(`upagrahas.${u}.sign`)
  }
  if (c.strength.shadbala !== null) {
    for (const C of SHADBALA_VALUES) k.push(`strength.shadbala.${C}`, ...SEVEN_PLANET_IDS.map((P) => `strength.shadbala.${C}.${P}`))
    for (const V of SAPTAVARGA) k.push(`strength.shadbala.saptavargaja.${V}`, ...SEVEN_PLANET_IDS.map((P) => `strength.shadbala.saptavargaja.${V}.${P}`))
    k.push('strength.ishtaKashta', ...SEVEN_PLANET_IDS.map((P) => `strength.ishtaKashta.${P}`))
    k.push('strength.ahargana', 'strength.moonPakshaBenefic')
  }
  for (const d of Object.keys(c.dashas)) k.push(`dashas.${d}`)
  for (const p of PLANET_IDS) for (const f of ['sign', 'nakshatra', 'pada', 'motion']) k.push(`bodies.${p}.${f}`)
  k.push('bodies.Mo.phase')
  for (const [K, chart] of Object.entries(c.vargas.charts)) {
    if (chart === undefined) continue
    k.push(`vargas.${K}`)
    for (const [X, p] of Object.entries(chart.positions)) {
      k.push(`vargas.${K}.${X}`)
      // the sign-only key of every point (Wave 2A close: the Lagna- and time-of-day points' are always flagged)
      if (K !== 'D1') k.push(`vargas.${K}.${X}.sign`)
      if (K !== 'D1' && c.vargas.charts.D1?.positions[X as 'Su'] !== undefined) k.push(`vargas.${K}.${X}.sameAsD1`)
      if ((PLANET_IDS as readonly string[]).includes(X)) k.push(`vargas.${K}.${X}.signLord`)
      if (!BODY_POINTS.has(X)) continue
      if (p !== undefined && (p.deity !== undefined || p.lord !== undefined)) k.push(`vargas.${K}.${X}.amsa`)
      if (p?.dignity !== undefined && p.dignity !== null) k.push(`vargas.${K}.${X}.dignity`, `vargas.${K}.${X}.dignityRest`)
    }
  }
  for (const [K, v] of Object.entries(c.vargas.vargottama)) for (const X of Object.keys(v ?? {})) k.push(`vargas.vargottama.${K}.${X}`)
  for (const X of Object.keys(c.vargas.shashtiamsa)) k.push(`vargas.shashtiamsa.${X}`, `vargas.shashtiamsa.${X}.nature`)
  for (const K of Object.keys(c.vargas.charts)) for (let s = 0; s < 12; s++) k.push(`vargas.${K}.occupants.${s}`)
  k.push('vargas.vimshopaka', 'vargas.amsaGroups')
  for (const [S, r] of Object.entries(c.vargas.vimshopaka)) for (const P of Object.keys(r)) k.push(`vargas.vimshopaka.${S}.${P}`, `vargas.vimshopaka.${S}.${P}.grade`)
  for (const [S, r] of Object.entries(c.vargas.amsaGroups)) for (const P of Object.keys(r)) k.push(`vargas.amsaGroups.${S}.${P}`)
  for (const p of Object.keys(c.tara)) k.push(`tara.${p}`)
  for (const p of Object.keys(c.avasthas.baladi)) k.push(`avasthas.baladi.${p}`)
  for (const a of Object.keys(c.avasthas)) if (a !== 'baladi') k.push(`avasthas.${a}`)
  for (const p of Object.keys(c.avasthas.jagradadi)) k.push(`avasthas.jagradadi.${p}`)
  if (c.avasthas.deeptadi !== undefined) for (const p of SEVEN_PLANET_IDS) k.push(`avasthas.deeptadi.${p}`)
  k.push('dignity', 'karakas', 'meta')
  // IR-OV §4.2: present only when no graha changes sign over the day, and then never keyed
  if (c.bhavesha !== undefined) k.push('bhavesha')
  // the state-walk keys (UT-7.1(d), Wave 2A residue)
  for (const r of new Set(c.karakas.assignments.map((a) => a.karaka))) k.push(`karakas.${r}`)
  for (const P of PLANET_IDS) if (P !== 'Ke' && (P !== 'Ra' || c.karakas.scheme === 'eight')) k.push(`karakas.${P}.advancement`)
  k.push('karakas.karakamsha')
  for (const K of Object.keys(c.arudhas.byVarga ?? { D1: c.arudhas })) {
    for (let n = 1; n <= 12; n++) k.push(`arudhas.${K}.A${n}`, `arudhas.${K}.A${n}.lord`)
    k.push(`arudhas.${K}.UL`, `arudhas.${K}.colord.scorpio`, `arudhas.${K}.colord.aquarius`)
  }
  for (const at of c.argala?.byReference ?? []) {
    k.push(`argala.${at.reference}`, ...at.entries.map((e) => `argala.${at.reference}.${e.houses.join('/')}`))
  }
  for (const T of SEVEN_PLANET_IDS) {
    for (let s = 0; s < 12; s++) k.push(`ashtakavarga.bav.${T}.${s}`, `ashtakavarga.trikona.${T}.${s}`, `ashtakavarga.ekadhipatya.${T}.${s}`)
    k.push(`ashtakavarga.trikona.${T}.total`, `ashtakavarga.ekadhipatya.${T}.total`)
    for (const v of ['rasi', 'graha', 'shodhya']) k.push(`ashtakavarga.pinda.${T}.${v}`)
  }
  for (let s = 0; s < 12; s++) k.push(`ashtakavarga.sav.${s}`)
  for (const C of [...SEVEN_PLANET_IDS, 'As']) k.push(`ashtakavarga.prastara.${C}`)
  for (const T of SEVEN_PLANET_IDS) for (const C of [...SEVEN_PLANET_IDS, 'As']) for (let s = 0; s < 12; s++) k.push(`ashtakavarga.prastara.${T}.${C}.${s}`)
  for (const X of [...PLANET_IDS, 'As']) k.push(`dignity.aspects.${X}.full`, `dignity.aspects.${X}.partial`)
  for (const p of Object.keys(c.dignity.combustion)) k.push(`dignity.combustion.${p}.orb`, `dignity.combustion.${p}`)
  for (const p of STAR_PLANET_IDS) k.push(`dignity.yuddha.${p}`)
  for (const p of PLANET_IDS) k.push(`dignity.${p}.exalted`)
  if (c.points !== undefined) for (const p of Object.keys(c.points.pushkara)) k.push(`points.pushkara.${p}`)
  if (c.natures !== undefined) for (const p of Object.keys(c.natures.byPlanet)) k.push(`natures.${p}`)
  for (const f of Object.keys(c.panchanga)) k.push(`panchanga.${f}`)
  return k
}

// ---------------------------------------------------------------------------------------------------
// The test
// ---------------------------------------------------------------------------------------------------

interface Failure {
  chart: string
  key: string
  j: number
  diff: string
}

/** One line per unlisted key that changed: its first differing sample. */
function byKey(list: readonly Failure[]): string[] {
  const seen = new Map<string, string>()
  for (const f of list) if (!seen.has(f.key)) seen.set(f.key, `${f.key} at j=${f.j}: ${f.diff}`)
  return [...seen.values()]
}

describe(`T4 soundness: ${T4_CHARTS} random unknown-time charts and ${EDGE_CASES.length} clock edge cases × ${SAMPLES} known-time charts`, () => {
  const cases = [
    ...randomCases(T4_CHARTS, 4).map(({ input }, i) => ({ input, variant: VARIANTS[i % VARIANTS.length] as DeepPartial<CalcSettings>, kind: `chart ${i}` })),
    ...EDGE_CASES.map((e, i) => ({ ...e, kind: `edge ${i}` })),
  ]
  const stats = { charts: 0, skipped: 0, keys: 0, flagged: 0, flaggedChanged: 0, comparisons: 0 }
  const familyStats = new Map<string, { flagged: number; changed: number }>()
  const failures: Failure[] = []

  cases.forEach(({ input, variant, kind, extraWall, mustChange }: EdgeCase & { kind: string }) => {
    const s = S(variant)
    const label = `${kind} ${input.place.tz} ${input.timeMode} ${input.dateTime.year}-${input.dateTime.month}-${input.dateTime.day} ${JSON.stringify(variant)}`
    it(label, () => {
      let w: ChartResult
      try {
        w = computeChart(input, s)
      } catch (e) {
        // UT-3 (skipped) and UT-4.1 (left before its noon, fix round 5) refusals
        if (e instanceof TimeError && /(did not occur at this place: the clocks skipped it|so it has no working moment for an unknown birth time)$/.test(e.message)) {
          stats.skipped++
          return
        }
        throw e
      }
      stats.charts++
      for (const top of Object.keys(w)) expect(KEYED_TOP.has(top) || NOT_FACTS.has(top), `top-level field ${top} has no key family`).toBe(true)
      for (const b of PLANET_IDS) for (const f of Object.keys(w.bodies[b])) expect(BODY_FIELDS.has(f), `bodies.${b}.${f} has no key family`).toBe(true)
      for (const f of Object.keys(w.vargas)) expect(['charts', 'vargottama', 'shashtiamsa', 'vimshopaka', 'amsaGroups'].includes(f), `vargas.${f}`).toBe(true)

      const keys = universe(w)
      const flagged = new Set(w.indeterminate ?? [])
      // the map covers every key family the engine emits
      const all = new Set(keys)
      for (const k of flagged) expect(all.has(k), `indeterminate key ${k} is not in the key-to-extractor map`).toBe(true)
      // a pseudo-key counts as flagged when one of its covering keys is
      for (const k of keys) if (coveredBy(k)?.some((x) => flagged.has(x)) === true) flagged.add(k)
      const ex = new Map<string, (c: ChartResult) => unknown>()
      for (const k of keys) {
        const f = extractorOf(k)
        expect(f, `no extractor for ${k}`).not.toBeNull()
        ex.set(k, f as (c: ChartResult) => unknown)
      }
      const base = new Map<string, unknown>()
      for (const k of keys) base.set(k, discrete((ex.get(k) as (c: ChartResult) => unknown)(w)))
      stats.keys += keys.length

      const u = w.unknownTime
      if (u === undefined) throw new Error('unknownTime missing')
      const changed = new Set<string>()
      const instants: number[] = []
      for (let j = 0; j < SAMPLES; j++) instants.push(u.window.start + (j * (u.window.end - u.window.start)) / SAMPLES)
      for (const w of extraWall ?? []) {
        const t = wallInstant(input, s, w)
        expect(t >= u.window.start && t < u.window.end, `extra sample ${w.join(':')} lies in the window`).toBe(true)
        instants.push(t)
      }
      for (const [j, t] of instants.entries()) {
        const c = knownChartAt(input, s, t)
        for (const k of keys) {
          const d = firstDiff(discrete((ex.get(k) as (c: ChartResult) => unknown)(c)), base.get(k), k)
          if (d === null) continue
          if (flagged.has(k)) changed.add(k)
          else failures.push({ chart: label, key: k, j, diff: d })
        }
        stats.comparisons += keys.length
      }
      for (const k of flagged) {
        stats.flagged++
        if (changed.has(k)) stats.flaggedChanged++
        const fam = k.replace(/\.(Su|Mo|Ma|Me|Ju|Ve|Sa|Ra|Ke|As|Dh|Vy|Pv|IC|UK|HL|GL|BL|SL|PP|Gk|Md|Kl|Mr|Ap|Yg)(?=\.|$)/g, '.<P>').replace(/\.D\d+/g, '.<K>')
        const st = familyStats.get(fam) ?? { flagged: 0, changed: 0 }
        st.flagged++
        if (changed.has(k)) st.changed++
        familyStats.set(fam, st)
      }
      expect(byKey(failures.filter((f) => f.chart === label))).toEqual([])
      for (const k of mustChange ?? []) expect({ key: k, flagged: flagged.has(k), changed: changed.has(k) }).toEqual({ key: k, flagged: true, changed: true })
    })
  })

  it('summary', () => {
    // printed for the evidence log: how often a flagged key changed at the 48 sampled instants (conservative rules
    // and sub-sample changes keep this below 1)
    const fam = [...familyStats.entries()].sort().map(([k, v]) => `${k} ${v.changed}/${v.flagged}`)
    console.info(`[E15 T4] ${JSON.stringify(stats)}\n[E15 T4] flagged keys that changed at a sample, by family:\n  ${fam.join('\n  ')}`)
    expect(byKey(failures)).toEqual([])
    expect(stats.charts + stats.skipped).toBe(T4_CHARTS + EDGE_CASES.length)
  })
})
