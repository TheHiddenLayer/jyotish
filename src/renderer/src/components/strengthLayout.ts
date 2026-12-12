/**
 * Layout maths of the stacked strength bar (plan-redesign §3.7, NORTH-STAR §6.11.4; owner U6), kept DOM-free so
 * test/ui/strength.test.ts runs it under node: the stack and its negative-hatch deduction, the shared domain, the axis
 * ticks, positions in percent, ranks with ties, and the figures as the Strength view prints them. It only sums,
 * scales and formats the engine's components (D24).
 */
import { toNumerals, type Numerals } from '@shared/format'
import type { BhavaBalaRow, ChartResult, ChartWarning, PlanetId, SevenPlanetId, ShadbalaPlanet } from '@shared/types'
import { PLANET_IDS, SEVEN_PLANET_IDS } from '@shared/types'
import { truncFixed } from '../model/vargaView'
import { avasthaVaryKey } from './planetFacts'

/** A step of the data-ink ramp (plan-final D27). */
export type InkStep = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8

/**
 * The ink step of each Ṣaḍbala part, in stacking order (Sthāna first). Amends plan-redesign §3.7's 8, 6, 4, 3, 2, 1
 * (U6 QA round 3): on steps 3, 2, 1 the last three parts differed by under 8 in CIELAB L* (dark: Ceṣṭā 32.7, Naisargika
 * 23.0, Dṛk 15.1 on a 7.9 track; light: Dṛk 91.9 on a 95.1 track), so a part and its legend swatch were told apart by
 * their outlines alone. Steps 8, 6, 5, 4, 3, 2 keep every neighbour, and the last part against the track, at least
 * 8.3 apart in both schemes (test/ui/strength.test.ts measures tokens.css).
 */
export const SHADBALA_INK = { sthana: 8, dig: 6, kala: 5, cheshta: 4, naisargika: 3, drik: 2 } as const satisfies Readonly<Record<string, InkStep>>

/**
 * Bhāva bala's parts on the same steps as their Ṣaḍbala counterparts (the lord's ṣaḍbala as Sthāna, Dig as Dig, day /
 * night as Kāla, occupants as Ceṣṭā, dṛṣṭi as Dṛk), so a step means one kind of part in both tables; every neighbour and
 * the last part against the track at least 9.8 apart in L*.
 */
export const BHAVA_BALA_INK = { adhipati: 8, dig: 6, dayNight: 5, occupation: 4, drishti: 2 } as const satisfies Readonly<Record<string, InkStep>>

export interface BarPart {
  key: string
  /** Legend and tooltip name (IAST). */
  label: string
  value: number
  step: InkStep
}

export interface StackSegment {
  key: string
  label: string
  step: InkStep
  value: number
  x0: number
  x1: number
}

export interface StackDeduction {
  key: string
  label: string
  value: number
  x0: number
  x1: number
}

export interface StackLayout {
  /** Positive parts end to end from 0, in the given order (zero parts are kept, with zero width). */
  segments: StackSegment[]
  /** Negative parts, each a hatched span leftward from the end of the positive stack (then from the previous one). */
  deductions: StackDeduction[]
  /** Σ of the positive parts. */
  pos: number
  /** Σ of the negative parts (≤ 0). */
  neg: number
  /** pos + neg: where the drawn bar ends (the net total). */
  end: number
}

/** Lay out one bar: positives stacked from zero, negatives deducted leftward from the stack's end. */
export function stackLayout(parts: readonly BarPart[]): StackLayout {
  const segments: StackSegment[] = []
  let x = 0
  for (const p of parts) {
    if (p.value < 0) continue
    segments.push({ key: p.key, label: p.label, step: p.step, value: p.value, x0: x, x1: x + p.value })
    x += p.value
  }
  const pos = x
  const deductions: StackDeduction[] = []
  for (const p of parts) {
    if (!(p.value < 0)) continue
    deductions.push({ key: p.key, label: p.label, value: p.value, x0: x + p.value, x1: x })
    x += p.value
  }
  return { segments, deductions, pos, neg: x - pos, end: x }
}

/** The labels of the parts drawn as deductions in any of the bars, once each, in the parts' order (for the legend). */
export function deductedLabels(layouts: readonly StackLayout[], parts: readonly Pick<BarPart, 'label'>[]): string[] {
  const drawn = new Set(layouts.flatMap((l) => l.deductions.filter((d) => d.x1 > d.x0).map((d) => d.label)))
  return parts.map((p) => p.label).filter((label) => drawn.has(label))
}

/**
 * The shared domain of a set of bars: `[min(0, lowest drawn x), ceil(max(Σpos, marks))]`. A deduction is drawn
 * leftward from the stack's end, so its lowest point is the bar's net end; the domain reaches below zero only when a
 * net total is negative (NORTH-STAR §6.11.4 writes the floor as min(0, Σneg); docs/spec/redesign/U6.md §2.1).
 * The top is a whole unit so the axis ends on a tick. An all-zero set gets [0, 1].
 */
export function barDomain(layouts: readonly StackLayout[], marks: readonly (number | null | undefined)[] = []): [number, number] {
  let lo = 0
  let hi = 0
  for (const l of layouts) {
    lo = Math.min(lo, l.end)
    hi = Math.max(hi, l.pos)
  }
  for (const m of marks) if (typeof m === 'number' && Number.isFinite(m)) hi = Math.max(hi, m)
  lo = Math.floor(lo)
  hi = Math.ceil(hi)
  if (hi <= lo) hi = lo + 1
  return [lo, hi]
}

/** Axis ticks over a domain: the smallest step of 1, 2 or 5 × 10ⁿ that gives at most `maxTicks` intervals. */
export function axisTicks(domain: readonly [number, number], maxTicks = 10): number[] {
  const [lo, hi] = domain
  const span = hi - lo
  if (!(span > 0) || !Number.isFinite(span)) return [lo]
  let step: number | undefined
  for (let mag = 1e-3; step === undefined; mag *= 10) step = [1, 2, 5].map((m) => m * mag).find((c) => span / c <= maxTicks + 1e-9)
  // Whole multiples of the step (k × step), cleaned of binary noise (0.1 × 3) and of −0.
  const out: number[] = []
  for (let k = Math.ceil(lo / step - 1e-9); k * step <= hi + 1e-9; k++) out.push(Number((k * step).toFixed(9)) + 0)
  return out
}

/** A value's position in the domain, in percent of the track (clamped to 0..100). */
export function pct(v: number, domain: readonly [number, number]): number {
  const [lo, hi] = domain
  const f = (v - lo) / (hi - lo)
  return Math.max(0, Math.min(100, f * 100))
}

/**
 * A figure as the Strength view prints it (display §4: cut, never rounded): truncated to `decimals` with the Vargas
 * view's tolerant `truncFixed`, so a score the engine's sum leaves a hair under its decimal value (8.8 as
 * 8.7999…, 9.95 as 9.9499…) prints as that value on both tabs; U+2212 for a negative value that does not print as zero;
 * digits in the numerals in force.
 */
export function figure(x: number, decimals: number, numerals: Numerals = 'latin'): string {
  const t = truncFixed(Math.abs(x), decimals)
  return toNumerals(`${x < 0 && Number(t) !== 0 ? '−' : ''}${t}`, numerals)
}

/**
 * An axis label: the tick truncated to 2 decimals without trailing zeros ("2", "0.5"), U+2212 below zero, then the
 * numerals in force (the zeros go before the digits change script, so a Devanagari axis reads "२", not "२.००").
 */
export function axisLabel(t: number, numerals: Numerals = 'latin'): string {
  const s = truncFixed(Math.abs(t), 2).replace(/\.?0+$/, '')
  return toNumerals(`${t < 0 && s !== '0' ? '−' : ''}${s}`, numerals)
}

/** Two engine values are one value when they differ by floating-point noise only (a sum taken in another order). */
const same = (a: number, b: number): boolean => Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b))

/**
 * Competition ranks (1, 2, =3, =3, 5) by the engine's own values, highest first: a tie is two equal values, not two
 * values that print alike (Chennai 1980-03-15: Jupiter's ratio 0.8682 ranks above Mars's 0.8605, though both print
 * 0.86×; `rankCollisions` names such rows so the table can say why). Returns the label for each input in input order,
 * in the numerals asked for.
 */
export function rankLabels(values: readonly number[], numerals: Numerals = 'latin'): string[] {
  return values.map((v) => {
    const above = values.filter((w) => w > v && !same(w, v)).length
    const tied = values.filter((w) => same(w, v)).length
    return toNumerals(`${tied > 1 ? '=' : ''}${above + 1}`, numerals)
  })
}

/** Rows that print alike at the table's precision but rank apart, with the precision that tells them apart. */
export interface RankCollision {
  /** Input indices, highest value first. */
  indices: number[]
  /** The fewest decimals (more than the table's) at which the rows that rank apart print apart. */
  digits: number
}

/**
 * The groups of values that print alike at `decimals` (truncated, as `figure` prints them) yet rank apart under
 * `rankLabels`, so the view can name them with enough decimals to show the order. Values that are one value (a true
 * tie) never make a group on their own.
 */
export function rankCollisions(values: readonly number[], decimals = 2): RankCollision[] {
  const shown = values.map((v) => truncFixed(v, decimals))
  const out: RankCollision[] = []
  const seen = new Set<string>()
  for (const s of shown) {
    if (seen.has(s)) continue
    seen.add(s)
    const idx = shown.flatMap((t, i) => (t === s ? [i] : [])).sort((a, b) => (values[b] ?? 0) - (values[a] ?? 0))
    const levels = idx.filter((i, k) => k === 0 || !same(values[i] ?? 0, values[idx[k - 1] ?? i] ?? 0)).length
    if (levels < 2) continue
    let digits = decimals + 1
    while (digits < decimals + 6 && new Set(idx.map((i) => truncFixed(values[i] ?? 0, digits))).size < levels) digits += 1
    out.push({ indices: idx, digits })
  }
  return out
}

/** Ṣaḍbala ranks: by the engine's ratio, in Su..Sa order. */
export function shadbalaRanks(sb: Readonly<Record<SevenPlanetId, Pick<ShadbalaPlanet, 'ratio'>>>, numerals: Numerals = 'latin'): string[] {
  return rankLabels(SEVEN_PLANET_IDS.map((p) => sb[p].ratio), numerals)
}

/** Bhāva bala ranks: by the engine's total (in rūpas, the Total column's unit; the order is the virūpas'). */
export function bhavaBalaRanks(rows: readonly Pick<BhavaBalaRow, 'total'>[], numerals: Numerals = 'latin'): string[] {
  return rankLabels(rows.map((r) => r.total / 60), numerals)
}

/** "Shadbala" or "Ṣaḍbala" as the first word of an engine message (the engine's ASCII, or its IAST once it writes it). */
const SHADBALA_FIRST = /^(?:Shadbala|Ṣaḍbala)(?![\p{L}\p{M}])/u

/**
 * The engine's own reason when Ṣaḍbala is not computed, in the display spelling (U6.md §2.3): strength §B3.0's
 * `SUNRISE_POLAR` names the missing sunrise, sunset or next sunrise and what needs it, and a refused rule says
 * "Shadbala not computed: …". The special lagnas and the upagrahas raise `SUNRISE_POLAR` warnings of their own, which
 * are not this reason. The strength one is told by its source (strength §B3.0) or its first word, in either spelling:
 * matched on the ASCII alone, the panel would lose its reason the day the engine writes "Ṣaḍbala" (requested, QA round
 * 2). "Shadbala" and "Bhava bala" are written Ṣaḍbala and Bhāva bala; the engine computes neither.
 */
export function shadbalaNotComputedReason(warnings: readonly Pick<ChartWarning, 'code' | 'message' | 'source'>[]): string {
  const w =
    warnings.find((x) => x.code === 'SUNRISE_POLAR' && (x.source.startsWith('strength §B3.0') || SHADBALA_FIRST.test(x.message))) ??
    warnings.find((x) => SHADBALA_FIRST.test(x.message))
  if (!w) return 'Ṣaḍbala and Bhāva bala are not computed for this chart.'
  return w.message.replace(/\bShadbala\b/g, 'Ṣaḍbala').replace(/\bBhava bala\b/g, 'Bhāva bala')
}

/** What an unknown birth time can move in one Avasthā column (`avasthaMarks`). */
export interface AvasthaColumnMarks {
  /** The grahas whose own key the engine lists (`avasthas.<kind>.<P>`): their cells are marked, one by one. */
  readonly cells: ReadonlySet<PlanetId>
  /**
   * The column judged only as a whole: the record's key (`avasthas.<kind>`) is listed and no graha's own key of that
   * kind is. The engine of this pass never answers so (unknown-time UT-7.2 raises the record exactly when some graha's
   * own key is listed); were it to, the column head would carry the mark and no cell would, rather than a cell being
   * marked that the engine has not judged or an open column shown plain.
   */
  readonly whole: boolean
}

/**
 * The Avasthā card's varies marks on an unknown-time chart (ruling W8; unknown-time UT-7.2), each state by its own
 * graha's key of its own scheme, the key the inspector's Avasthā row reads (`avasthaVaryKey`), so the card and the
 * inspector mark the same states: `avasthas.baladi.<P>`, `avasthas.deeptadi.<P>`, `avasthas.jagradadi.<P>`. The Dīptādi
 * key covers the state, its rule and its varga-test flag (UT-7.2), so it marks the clause that decides the state too.
 * The record keys (`avasthas.deeptadi`, `avasthas.jagradadi`) say only that some graha's state varies and mark no cell;
 * a column takes the mark at its head only for a record with no graha's key beside it (`whole`). Nothing is marked on
 * a chart whose time is known (no `indeterminate`).
 */
export function avasthaMarks(chart: Pick<ChartResult, 'indeterminate'>): Readonly<Record<'baladi' | 'deeptadi' | 'jagradadi', AvasthaColumnMarks>> {
  const listed = new Set(chart.indeterminate ?? [])
  const column = (kind: 'baladi' | 'deeptadi' | 'jagradadi'): AvasthaColumnMarks => {
    const cells = new Set(PLANET_IDS.filter((p) => listed.has(avasthaVaryKey(p, kind))))
    return { cells, whole: cells.size === 0 && listed.has(`avasthas.${kind}`) }
  }
  return { baladi: column('baladi'), deeptadi: column('deeptadi'), jagradadi: column('jagradadi') }
}

/** A Ṣaḍbala component the engine keys per graha (unknown-time UT-7.2 `strength.shadbala.<C>.<P>`). */
export type ShadbalaComponent = Exclude<keyof ShadbalaPlanet, 'saptavargajaByVarga' | 'rupas' | 'ratio' | 'ishta' | 'kashta' | 'cheshtaKendra'>

/** The Saptavargaja vargas, in the engine's `saptavargajaByVarga` order (strength §B1.2). */
export const SAPTAVARGAJA_VARGAS = ['D1', 'D2', 'D3', 'D7', 'D9', 'D12', 'D30'] as const

/**
 * The Strength view's varies marks on an unknown-time chart (ruling W14; unknown-time UT-7.2, the strength keys), each
 * shown value by its own engine key, so a value the day cannot move is never marked and a card's head tag summarises
 * only marked values:
 * - a Components value: `strength.shadbala.<C>.<P>`; a Saptavargaja varga row `strength.shadbala.saptavargaja.<V>.<P>`
 *   (Naisargika and Required are listed only when the record itself exists at some birth times only);
 * - a Ṣaḍbala total and its ratio: `strength.shadbala.total.<P>` (the key covers `rupas` and `ratio`); a rank, which
 *   orders all seven ratios, by the row's key `strength.shadbala.total` (some graha's total moves);
 * - Iṣṭa and Kaṣṭa: `strength.ishtaKashta.<P>`;
 * - the Kāla bala context, each fact by the row of seven that reads it: the birth's class and third by
 *   `strength.shadbala.tribhaga` (the six parts have six different lords and Jupiter's 60 holds at every hour, so the
 *   row is raised exactly when the part, and with it the day or night, changes), the Abda, Māsa, Vāra and Horā lords by
 *   `strength.shadbala.abda` / `.masa` / `.vara` / `.hora` (raised exactly when the window holds more than one lord),
 *   a graha's nature by `natures.<P>` (strength §B0.3 is functional §1.2's rule, which those keys judge), a war by
 *   either party's `strength.shadbala.yuddha.<P>`. The Moon's own pakṣa value has a key only under `byNature`, where it
 *   is her nature (`natures.Mo`); it is constant under `alwaysBenefic`. The Ahargaṇa by `strength.ahargana` (requested
 *   of ENGINE: listed when the local mean date of strength §B3.4 turns inside the window, as it does at 00:08:53 IST on
 *   every Chennai day; until the engine lists it the count is not marked). The Moon's own value under `ramanAshtami`
 *   has no key of its own (requested from the engine), so it is not marked.
 * Nothing is marked on a chart whose time is known (no `indeterminate`).
 */
export interface StrengthMarks {
  component: (c: ShadbalaComponent, p: SevenPlanetId) => boolean
  saptavargaja: (v: (typeof SAPTAVARGAJA_VARGAS)[number], p: SevenPlanetId) => boolean
  total: (p: SevenPlanetId) => boolean
  required: (p: SevenPlanetId) => boolean
  rank: boolean
  ishtaKashta: (p: SevenPlanetId) => boolean
  context: {
    birth: boolean
    abda: boolean
    masa: boolean
    vara: boolean
    hora: boolean
    ahargana: boolean
    nature: (p: SevenPlanetId) => boolean
    moonPaksha: (mode: 'alwaysBenefic' | 'ramanAshtami' | 'byNature' | undefined) => boolean
    yuddha: (victor: SevenPlanetId, loser: SevenPlanetId) => boolean
  }
}

export function strengthMarks(chart: Pick<ChartResult, 'indeterminate'>): StrengthMarks {
  const listed = new Set(chart.indeterminate ?? [])
  const sb = (c: string, p?: SevenPlanetId): boolean => listed.has(p ? `strength.shadbala.${c}.${p}` : `strength.shadbala.${c}`)
  return {
    component: (c, p) => sb(c, p),
    saptavargaja: (v, p) => sb(`saptavargaja.${v}`, p),
    total: (p) => sb('total', p),
    required: (p) => sb('required', p),
    rank: sb('total'),
    ishtaKashta: (p) => listed.has(`strength.ishtaKashta.${p}`),
    context: {
      // the part of the day or night: the rows of seven that read it, Tribhāga (its third) and Natonnata (its class)
      birth: sb('tribhaga') || sb('natonnata'),
      abda: sb('abda'),
      masa: sb('masa'),
      vara: sb('vara'),
      hora: sb('hora'),
      ahargana: listed.has('strength.ahargana'),
      nature: (p) => listed.has(`natures.${p}`),
      moonPaksha: (mode) => mode === 'byNature' && listed.has('natures.Mo'),
      yuddha: (victor, loser) => sb('yuddha', victor) || sb('yuddha', loser),
    },
  }
}
