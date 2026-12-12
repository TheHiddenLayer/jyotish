/**
 * The Kāraka Ladder's layout (INSTRUMENTS T1-07; docs/spec/redesign/IN-karaka.md): pure functions from the engine's
 * `karakas` (and, for Show how, its longitudes and D1 signs) to a Scene. Formatting and lookups only (D24): every
 * advancement, sign and rank is the engine's, Rāhu's 30° − d included; the one arithmetic is the margin between two
 * engine advancements (T1-07: "the difference of two engine values").
 *
 * Body (width W): header 28, a row of 28 per assignment (at least 8), the kārakāṃśa row 28 and the axis 20. Columns:
 * Kāraka 64 · Graha 96 · Advanced 92 · 16 · plot P = W − 340 · Margin 72; under W = 700 the narrow form drops the Advanced
 * column and the graha's name (Kāraka 44 · Graha 40 · 12 · P = W − 160 · Margin 64). The plot is the F6 ruler `kl`.
 */
import type { ChartResult, DisplaySettings, KarakaCode, PlanetId } from '@shared/types'
import { PLANET_IDS } from '@shared/types'
import { toNumerals } from '@shared/format'
import { angleFmt, angleSpoken, angleText, angleUnits, type AngleFmt } from '../../components/planetFacts'
import { UNDETERMINED_TITLE } from '../../model/vargaView'
import { hasIastMark } from '../../model/format'
import { bphs, pvrVa } from '../../model/sourceNames'
import { arcInSignText, KARAKA_SCHEME_TEXT, karakaSchemeUnverified, recordMarks } from '../../model/jaiminiView'
import { grahaName, namesOnly } from '../../model/nameForms'
import { langOf, pointAbbr, signAbbr, signName, type LabelMode } from '../../model/names'
import { fail, pass, type CheckResult } from '../kit/checks'
import { boxGap, clipToBox } from '../../model/wheel'
import { TEXT_GAP_PX } from '../kit/audit'
import { rulerX, type RulerFrame } from '../kit/frames'
import type { MotionFrame, MotionText } from '../kit/motion'
import { rulerMark } from '../kit/ruler'
import { ASCENT, DESCENT, grow, SceneBuilder, type Box, type Mark, type MeasureFn, type Pt, type Scene, type SceneText } from '../kit/scene'

// ---------------------------------------------------------------------------------------------- geometry constants

export const KL_HEAD = 28
export const KL_ROW = 28
export const KL_KK = 28
export const KL_AXIS = 20
/** Rows the body always has room for (a seven-kāraka scheme keeps the eight-row height). */
export const KL_MIN_ROWS = 8
/** Texts start this far inside a row's edges (the 2 px focus ring keeps 4 px from every glyph). */
export const KL_PAD = 6
/** The narrow form below this body width (P < 360). */
export const KL_WIDE_MIN = 700
/** The drawing's least width (P = 208 in the narrow form). */
export const KL_MIN_W = 368
/** Row texts; the header, axis, kārakāṃśa label, Show how's signs and Rāhu's construction. */
const ROW_PX = 11
const SMALL_PX = 10
/** A tick runs from 6 to 22 px down its row. */
const TICK_TOP = 6
const TICK_BOTTOM = 22
/** The axis: 5° ticks 5 px, 1° ticks 3 px (at 4 px a degree or more), labels 2 px under the 5° ticks. */
const AXIS_MAJOR = 5
const AXIS_MINOR = 3
const MINOR_MIN_PX = 4
/** The gap between two words drawn as separate texts (an 11 px space is 3.1 px; the graha's code and its name). */
const WORD_GAP = 4
/** The Varies mark's dotted rule under a Latin baseline (W18). */
const VARIES_RULE_DEPTH = 3
/** Rāhu's open circle; the construction line keeps this far from the circle, the tick and each label. */
const RAHU_R = 2.5
const CONS_GAP = 3
/** The least piece of construction line drawn between two labels. */
const CONS_MIN_LINE = 8
/** Half the tick's drawn width (2 px in the card, jaimini.css). */
const TICK_HALF = 1

/** The body height for `rows` assignments. */
export function bodyHeight(rows: number): number {
  return KL_HEAD + KL_ROW * Math.max(KL_MIN_ROWS, rows) + KL_KK + KL_AXIS
}

export interface KlColumns {
  narrow: boolean
  /** The Graha column's left edge. */
  gx: number
  /** The Advanced column's text end (wide form only). */
  aEnd: number
  /** The plot's frame. */
  f: RulerFrame
  /** The Margin column's text end. */
  dEnd: number
}

export function columns(w: number): KlColumns {
  if (w >= KL_WIDE_MIN) return { narrow: false, gx: 64, aEnd: 64 + 96 + 92 - KL_PAD, f: { x0: 268, P: w - 340 }, dEnd: w - KL_PAD }
  return { narrow: true, gx: 44, aEnd: 0, f: { x0: 96, P: w - 160 }, dEnd: w - KL_PAD }
}

const rowTop = (i: number): number => KL_HEAD + KL_ROW * i
/** The baseline that centres a text of `size` px on `mid` (Inter's em box, scene.ts ASCENT and DESCENT). */
const baseAt = (mid: number, size: number): number => mid + ((ASCENT - DESCENT) / 2) * size

// ---------------------------------------------------------------------------------------------- the model

/** How the ladder writes a graha, a sign and a figure (the Jaimini view's own forms: model/nameForms). */
export interface KlLabels {
  /** Devanagari names without short forms (`namesOnly`): a graha and a sign by name alone. */
  solo: boolean
  ab: (p: PlanetId) => string
  name: (p: PlanetId) => string
  signAb: (s: number) => string
  signName: (s: number) => string
  /** The lang of an abbreviation in the label script; of a name or sign name in the label mode (`Nm`'s rule: an IAST
   * name in the English mode, Rāhu's, is tagged too). */
  abLang: string | undefined
  nameLang: (text: string) => string | undefined
  /** A kāraka's advancement as the Cara kāraka table writes it (`arcInSignText`). */
  adv: (x: number) => string
  /** A margin, truncated to the minute (`1°16′`). */
  delta: (x: number) => string
  /** A margin under 1′, truncated to the second (`0°00′41″`). */
  deltaSec: (x: number) => string
  /** The spoken forms (never °′″, DESIGN §6), in the display's numerals. */
  advSpoken: (x: number) => string
  deltaSpoken: (x: number) => string
  /** A margin under 1′ in seconds (`41 seconds`). */
  deltaSecSpoken: (x: number) => string
  lonSpoken: (x: number) => string
  /** The display's numerals for a figure the layout writes itself. */
  num: (s: string) => string
}

export function klLabels(display: Pick<DisplaySettings, 'labels' | 'format'>, mode: LabelMode): KlLabels {
  const f: AngleFmt = angleFmt(display)
  const dm: AngleFmt = { rounding: 'truncate', decimals: 0, numerals: f.numerals }
  const num = (s: string): string => toNumerals(s, f.numerals)
  const secs = (x: number): number => angleUnits(x, dm)
  return {
    solo: namesOnly(mode, display),
    ab: (p) => pointAbbr(p, display),
    name: (p) => grahaName(p, mode),
    signAb: (s) => signAbbr(s, display.labels.script),
    signName: (s) => signName(s, mode),
    abLang: display.labels.script === 'hi' ? 'sa-Deva' : undefined,
    nameLang: (text) => langOf(mode) ?? (hasIastMark(text) ? 'sa-Latn' : undefined),
    adv: (x) => arcInSignText(x, display),
    delta: (x) => angleText(x, dm, { unit: 'dm' }),
    deltaSec: (x) => angleText(x, dm),
    advSpoken: (x) => num(angleSpoken(x, f, { kind: x < 30 ? 'inSign' : 'arc' })),
    deltaSpoken: (x) => num(angleSpoken(x, dm, { unit: 'dm' })),
    deltaSecSpoken: (x) => num(`${secs(x)} second${secs(x) === 1 ? '' : 's'}`),
    lonSpoken: (x) => num(angleSpoken(x, dm, { unit: 'dm', kind: 'lon' })),
    num,
  }
}

export interface KlRow {
  i: number
  karaka: KarakaCode
  planet: PlanetId | null
  advancement: number | null
  /** The next row that has a graha (the margin's other end), or null. */
  next: number | null
  /** The graha shares its kāraka with another row (the engine's tie). */
  tie: boolean
  /** Under an unknown birth time, the engine lists the role's holder as undetermined. */
  holderUndetermined: boolean
  /** The role the scheme does not have (`sevenNoPitri`'s PiK), vacant where the eight-kāraka ladder has it. */
  schemeVacant: boolean
}

export interface KlParticipant {
  p: PlanetId
  lon: number
  degInSign: number
  /** The D1 sign (`vargas.charts.D1.positions[p].sign`). */
  sign: number
}

export interface KlModel {
  scheme: ChartResult['karakas']['scheme']
  rows: KlRow[]
  /** Rāhu's degree in its sign, when Rāhu holds a kāraka. */
  rahuD: number | null
  /** The grahas named in the assignments, in the order Su Mo Ma Me Ju Ve Sa Ra (Show how's rows). */
  participants: KlParticipant[]
  karakamsha: { candidates: { planet: PlanetId; d9Sign: number }[] } | null
  karakamshaUndetermined: boolean
  /** The kārakāṃśa's rule id (`karakamsha.ruleId`, a provenance tag of the rule line), or null with no kārakāṃśa. */
  ruleId: string | null
  /** The Unverified title of the scheme, from the engine's `UNVERIFIED_RULE` on it (W6), or null. */
  schemeUnverified: string | null
  /** Per tied kāraka, the engine's `KARAKA_TIE` warning in the drawing's Latin letters (the `tie` text's title). */
  tieNotes: Readonly<Record<string, string>>
  /** The birth time is unknown (no tick, no margin; JA4 not yet shipped). */
  unknown: boolean
  /** Show how can run: a known birth time and every participant's D1 sign. */
  derivable: boolean
  /** The checks on the engine's advancements; none under an unknown time, where they would read the noon values. */
  checks: CheckResult[]
  labels: KlLabels
}

export type KlChart = Pick<ChartResult, 'karakas' | 'bodies' | 'vargas' | 'warnings' | 'indeterminate' | 'unknownTime'>

/** The kārakas the engine's `KARAKA_TIE` warnings name. */
export function tieKarakas(chart: Pick<ChartResult, 'warnings'>): Set<string> {
  return new Set(chart.warnings.filter((w) => w.code === 'KARAKA_TIE').map((w) => String(w.data?.karaka ?? '')))
}

/** "A", "A and B", "A, B and C". */
const joinAnd = (xs: readonly string[]): string => (xs.length <= 1 ? (xs[0] ?? '') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]!}`)

/**
 * Each `KARAKA_TIE` warning in the drawing's Latin letters, by its kāraka (IN-karaka §2): the grahas by their codes
 * (`data.planets`), the holders' advancement as the Advanced column writes it, the kāraka and the roles left vacant
 * (`data.karaka`, `data.vacant`). The message itself names the grahas in English and IAST, which an SVG title under the
 * English word `tie` could not tag (DESIGN I8); the table's `tie` tag carries it.
 */
export function tieNotes(chart: Pick<ChartResult, 'warnings' | 'karakas'>, l: Pick<KlLabels, 'adv'>): Record<string, string> {
  const out: Record<string, string> = {}
  for (const w of chart.warnings) {
    if (w.code !== 'KARAKA_TIE') continue
    const karaka = String(w.data?.karaka ?? '')
    const planets = String(w.data?.planets ?? '').split(',').filter(Boolean)
    const vacant = String(w.data?.vacant ?? '').split(',').filter(Boolean)
    const adv = chart.karakas.assignments.find((a) => a.karaka === karaka && a.advancement !== null)?.advancement
    const figure = adv === undefined || adv === null ? '' : `, ${l.adv(adv)}`
    const holders = `${planets.length === 2 ? 'both' : 'all'} are ${karaka}`
    const left = vacant.length ? `; ${joinAnd(vacant)} ${vacant.length === 1 ? 'has' : 'have'} no graha` : ''
    out[karaka] = `${joinAnd(planets)} have the same advancement${figure}: ${holders}${left}. The engine warns of this tie (jaimini-misc section 6.1)`
  }
  return out
}

/** The ladder's model of a chart (engine fields only; `labels` from the display and label mode). */
export function karakaModel(chart: KlChart, labels: KlLabels): KlModel {
  const k = chart.karakas
  const unknown = chart.unknownTime !== undefined
  const vm = recordMarks(chart, 'karakas')
  const held = new Map<string, number>()
  for (const a of k.assignments) if (a.planet) held.set(a.karaka, (held.get(a.karaka) ?? 0) + 1)
  // the table's rows in its order (jaiminiView `karakaRows`): the assignments, and under the seven-kāraka scheme with no
  // Pitṛkāraka its vacant row after MK
  const entries: { karaka: KarakaCode; planet: PlanetId | null; advancement: number | null; schemeVacant: boolean }[] = []
  for (const [n, a] of k.assignments.entries()) {
    entries.push({ karaka: a.karaka, planet: a.planet, advancement: a.advancement, schemeVacant: false })
    if (k.scheme === 'sevenNoPitri' && a.karaka === 'MK' && k.assignments[n + 1]?.karaka !== 'MK') entries.push({ karaka: 'PiK', planet: null, advancement: null, schemeVacant: true })
  }
  const rows: KlRow[] = entries.map((a, i) => {
    const j = a.planet ? entries.findIndex((b, n) => n > i && b.planet !== null) : -1
    return {
      i,
      karaka: a.karaka,
      planet: a.planet,
      advancement: a.advancement,
      next: j >= 0 ? j : null,
      tie: a.planet !== null && (held.get(a.karaka) ?? 0) > 1,
      holderUndetermined: unknown && (vm.whole || vm.item(a.karaka)),
      schemeVacant: a.schemeVacant,
    }
  })
  const named = new Set(k.assignments.flatMap((a) => (a.planet ? [a.planet] : [])))
  const d1 = chart.vargas.charts.D1?.positions
  const participants: KlParticipant[] = []
  let signs = true
  for (const p of PLANET_IDS) {
    if (!named.has(p)) continue
    const sign = d1?.[p]?.sign
    if (sign === undefined) signs = false
    participants.push({ p, lon: chart.bodies[p].lon, degInSign: chart.bodies[p].degInSign, sign: sign ?? 0 })
  }
  return {
    scheme: k.scheme,
    rows,
    rahuD: named.has('Ra') ? chart.bodies.Ra.degInSign : null,
    participants,
    karakamsha: k.karakamsha ? { candidates: k.karakamsha.candidates } : null,
    karakamshaUndetermined: unknown && (vm.whole || vm.item('karakamsha') || vm.item(k.assignments[0]?.karaka ?? 'AK')),
    ruleId: k.karakamsha?.ruleId ?? null,
    schemeUnverified: karakaSchemeUnverified(chart.warnings, k.scheme),
    tieNotes: tieNotes(chart, labels),
    unknown,
    derivable: !unknown && signs,
    // R-K: the checks read the advancements, the noon working instant's under an unknown time: not run there (IN §3)
    checks: unknown ? [] : karakaChecks(rows, tieKarakas(chart), labels),
    labels,
  }
}

// ---------------------------------------------------------------------------------------------- checks (INSTRUMENTS §1.9)

export const CHECK_RANKS = 'ranks follow advancement'
export const CHECK_TIES = 'ties flagged'

/**
 * The ladder's two checks on the engine's output: no graha holding a kāraka is advanced more than a graha holding a
 * kāraka above it (the holders of one kāraka, a tie, are equal only to the engine's tie precision, so they are not
 * ordered among themselves), and the kārakas held by two or more grahas are exactly the ones the engine's `KARAKA_TIE`
 * warnings name.
 */
export function karakaChecks(rows: readonly KlRow[], ties: ReadonlySet<string>, l: Pick<KlLabels, 'adv'>): CheckResult[] {
  const held = rows.filter((r) => r.planet !== null && r.advancement !== null)
  const out = held.flatMap((b, j) => held.slice(0, j).flatMap((a) => (a.karaka !== b.karaka && b.advancement! > a.advancement! ? [{ a, b }] : [])))[0]
  const ranks = out
    ? fail('Ranks', CHECK_RANKS, `${out.b.karaka} ${out.b.planet} is advanced ${l.adv(out.b.advancement!)}, more than ${out.a.karaka} ${out.a.planet} above it at ${l.adv(out.a.advancement!)}`)
    : pass('Ranks', CHECK_RANKS)
  const shared = [...new Set(rows.filter((r) => r.tie).map((r) => r.karaka as string))]
  const why = [
    ...shared.filter((k) => !ties.has(k)).map((k) => `${k} is held by ${rows.filter((r) => r.karaka === k && r.planet).length} grahas with no tie warning`),
    ...[...ties].filter((k) => !shared.includes(k)).map((k) => `a tie warning names ${k || 'no kāraka'}, which fewer than two grahas hold`),
  ]
  return [ranks, why.length ? fail('Ties', CHECK_TIES, why.join('; ')) : pass('Ties', CHECK_TIES)]
}

// ---------------------------------------------------------------------------------------------- margins

/** One minute and one second of arc, in degrees. */
const ARC_MIN = 1 / 60
const ARC_SEC = 1 / 3600

/**
 * The margin between two ranked advancements (IN-karaka §2): truncated to the minute from 1′, to the second under 1′,
 * `under 1″` under one second, never `0°00′`. Under 1″ its title says whether the two are the same to the whole second
 * (equal `floor(adv × 3600)`, the comparison of the classical rule and of the engine's `arcsecond` tie precision): the
 * engine has ranked them at full precision where the classical rule calls them tied. Latin letters only (an SVG title).
 */
export function marginOf(l: Pick<KlLabels, 'delta' | 'deltaSec' | 'deltaSpoken' | 'deltaSecSpoken' | 'num'>, hi: number, lo: number): { text: string; spoken: string; title?: string } {
  const d = hi - lo
  if (d >= ARC_MIN) return { text: l.delta(d), spoken: l.deltaSpoken(d) }
  if (d >= ARC_SEC) return { text: l.deltaSec(d), spoken: l.deltaSecSpoken(d) }
  const one = l.num('1″')
  const under = `under ${l.num('1')} second`
  if (Math.floor(hi * 3600) !== Math.floor(lo * 3600)) return { text: l.num('under 1″'), spoken: under, title: `The two advancements differ by less than ${one}.` }
  return {
    text: l.num('under 1″'),
    spoken: `${under}, the same to the whole second`,
    title: `The two advancements are the same to the whole second and differ by less than ${one}: the engine ranks them at full precision. Compared in degrees, minutes and seconds, as the classical rule does, they tie; the tie precision setting “Whole seconds of arc” ranks them so (jaimini-misc section 6.1).`,
  }
}

// ---------------------------------------------------------------------------------------------- Show how

export const DERIVE_STEPS = 5

/** Show how's caption per step (1–5): the card's note (`figures`) or its spoken line (in words, never °). */
export function deriveCaption(step: number, m: Pick<KlModel, 'rahuD' | 'labels'>, figures: boolean): string {
  const n = m.labels.num
  switch (step) {
    case 1:
      return n(figures ? 'each graha at its longitude, 0–360°' : 'each graha at its longitude, 0 to 360 degrees')
    case 2:
      return n(figures ? 'folded into the twelve signs, 0–30° each' : 'folded into the twelve signs, 0 to 30 degrees each')
    case 3:
      return 'one ruler for all: the degree each stands at in its sign'
    case 4:
      if (m.rahuD === null) return 'Ra is not ranked under this scheme: nothing reflects'
      return n(figures ? 'Ra moves backwards: its advancement is counted from the end of its sign, 30° − d' : 'Ra moves backwards: its advancement is counted from the end of its sign, 30 degrees less d')
    default:
      // the spoken form is a bare list item, which cannot tag an IAST word (IN-karaka §5)
      return figures ? 'sorted by degrees advanced: the kāraka ranks' : 'sorted by degrees advanced: the ranks of the roles'
  }
}

/** The per-tab mode a step is kept as (`derive-<n>`; rest has none). */
export function stepOfMode(mode: string | undefined): number {
  const m = /^derive-([1-5])$/.exec(mode ?? '')
  return m ? Number(m[1]) : 0
}

// ---------------------------------------------------------------------------------------------- words

/** The scheme in the spoken list's Latin letters (the visible wording, `KARAKA_SCHEME_TEXT`, writes `kārakas`). */
const SCHEME_SPOKEN: Readonly<Record<KlModel['scheme'], string>> = {
  eight: '8 roles',
  sevenNoPitri: '7 roles, no PiK',
  sevenMatruPutraSame: '7 roles, MK and PK one role',
}

interface KarakamshaRule {
  /** The tag's text (the IAST kārakāṃśa; Txt tags its run). */
  tag: string
  /** The spoken list's words (Latin letters). */
  spoken: string
  title: string
}

/**
 * The kārakāṃśa rules the app knows (`karakamsha.ruleId`, jaimini-misc §6.2), in words: an engine id is never shown
 * (plan-redesign §3.1), and a source is named in full (model/sourceNames).
 */
const KARAKAMSHA_RULES: Readonly<Record<string, KarakamshaRule>> = {
  'jaimini.karakamsha.rath-pvr': {
    tag: 'kārakāṃśa: Narasimha Rao',
    spoken: 'as Narasimha Rao defines it, following Sanjay Rath',
    title: `The kārakāṃśa as P. V. R. Narasimha Rao defines it, following Sanjay Rath: the navāṃśa sign of the Ātmakāraka at its actual longitude, Rāhu’s included (${pvrVa('7.3.6')}; ${bphs('33.1')}; jaimini-misc section 6.2).`,
  },
}

/** A kārakāṃśa rule the app has no words for: said so, never named by its id. */
const KARAKAMSHA_RULE_UNNAMED: KarakamshaRule = {
  tag: 'kārakāṃśa: another rule',
  spoken: 'by a rule the app does not name',
  title: 'The engine reports a kārakāṃśa rule the app has no words for.',
}

const karakamshaRule = (id: string): KarakamshaRule => KARAKAMSHA_RULES[id] ?? KARAKAMSHA_RULE_UNNAMED

/**
 * A rule line tag as the ladder sets it: RuleLine's `RuleTag` (ui/RuleLine.tsx) in the two kinds the ladder uses, always
 * titled. Declared here, not imported, so this DOM-free layout (and its unit test, typechecked without JSX) never
 * loads a .tsx module; KarakaLadder hands it to RuleLine, which takes it as a RuleTag.
 */
export interface KlRuleTag {
  text: string
  kind: 'variant' | 'unverified'
  title: string
}

/**
 * A tag's words with no-break spaces: a tag is one chip that never wraps, and the rule line sets it as a flex box in
 * which each IAST run is a flex item of its own, so an ordinary space at that item's edge is dropped (`8kārakas`;
 * IN-karaka §12, IK). A no-break space is not collapsible and keeps its width.
 */
const tagWords = (s: string): string => s.replace(/ /g, '\u00a0')

/**
 * The rule line's tags (IN-karaka §3.1): the scheme in the companion head's wording (W17), `Unverified` where the
 * engine flags the scheme (W6), and the kārakāṃśa rule from `karakamsha.ruleId`; each in `tagWords`.
 */
export function ruleTags(m: Pick<KlModel, 'scheme' | 'schemeUnverified' | 'ruleId' | 'labels'>): KlRuleTag[] {
  const scheme = KARAKA_SCHEME_TEXT[m.scheme]
  const tags: KlRuleTag[] = [{ text: tagWords(m.labels.num(scheme.short)), kind: 'variant', title: `${scheme.long(m.labels.name('Ra'))}.` }]
  if (m.schemeUnverified) tags.push({ text: 'Unverified', kind: 'unverified', title: m.schemeUnverified })
  if (m.ruleId) {
    const rule = karakamshaRule(m.ruleId)
    tags.push({ text: tagWords(rule.tag), kind: 'variant', title: rule.title })
  }
  return tags
}

/**
 * The rule's published source (IN-karaka §3.1), named in full: Bṛhat Parāśara Horā Śāstra 32.3–8 ranks by the degrees,
 * then minutes, then seconds traversed in the sign, and deducts Rāhu's longitude in the sign from 30 (jaimini-misc
 * §6.1 quotes it).
 */
export const RULE_SOURCE = bphs('32.3–8')

/** The rule line's `what` (in the display's numerals) and its short form. */
export function ruleWhat(m: Pick<KlModel, 'scheme' | 'labels'>): { what: string; whatShort: string } {
  const nodes = m.scheme === 'eight' ? 'Rāhu counted 30° − d · Ketu excluded' : 'Rāhu and Ketu excluded'
  return { what: m.labels.num(`Rank by degrees advanced in sign · ${nodes}`), whatShort: 'Rank by degrees advanced in sign' }
}

/** Rāhu's convention in words (IN-karaka §2; the figures in the display's numerals, never ° or ″). */
const RAHU_SPOKEN = (l: Pick<KlLabels, 'num'>): string => l.num('each figure truncated as computed, so the two sum to 30 degrees or 1 second less')

/**
 * A rank row in words (its hit target's name and its spoken line), in the drawing's own forms: the kāraka and graha
 * codes, the advancement and the margin to the next row spoken. Latin letters only, so the spoken list needs no lang.
 */
export function rowSpoken(m: KlModel, r: KlRow): string {
  const l = m.labels
  if (!r.planet) return r.schemeVacant ? `${r.karaka}, vacant: this scheme has no ${r.karaka}` : `${r.karaka}, vacant after a tie: use the fixed (sthira) significator`
  if (m.unknown) return r.holderUndetermined ? `${r.karaka}, holder undetermined, the birth time is unknown` : `${r.karaka}, ${r.planet}, advancement undetermined, the birth time is unknown`
  const parts: string[] = [r.karaka, r.planet]
  if (r.advancement !== null) parts.push(`advanced ${l.advSpoken(r.advancement)}`)
  if (r.planet === 'Ra' && m.rahuD !== null) parts.push(`${l.num('30')} degrees less its ${l.advSpoken(m.rahuD)} in the sign, ${RAHU_SPOKEN(l)}`)
  const next = r.next === null ? null : m.rows[r.next]!
  if (r.tie)
    parts.push(
      `tie with ${m.rows
        .filter((o) => o !== r && o.karaka === r.karaka && o.planet)
        .map((o) => o.planet)
        .join(' and ')}`,
    )
  // the margin the Margin column draws: to the next assigned row of another kāraka (a tie's last holder has one too)
  if (next && next.karaka !== r.karaka && r.advancement !== null && next.advancement !== null) parts.push(`margin to the next ${marginOf(l, r.advancement, next.advancement).spoken}`)
  else if (!next) parts.push('the least advanced')
  return parts.join(', ')
}

/** The kārakāṃśa in words: `D9 sign of the AK, Sa: Cp, as Narasimha Rao defines it, …` (each candidate on a tie). */
export function karakamshaSpoken(m: KlModel): string {
  if (m.karakamshaUndetermined) return 'D9 sign of the AK: undetermined, the birth time is unknown'
  if (!m.karakamsha) return 'D9 sign of the AK: not given'
  return `D9 sign of the AK, ${m.karakamsha.candidates.map((c) => `${c.planet}: ${signAbbr(c.d9Sign, 'en')}`).join('; ')}${m.ruleId ? `, ${karakamshaRule(m.ruleId).spoken}` : ''}`
}

/**
 * The spoken list (and Copy as text): the rule with its tags, a line per rank row, the kārakāṃśa, the checks (not run
 * under an unknown time), and Show how's step.
 */
export function spokenLines(m: KlModel, step: number): string[] {
  const lines = [m.labels.num(`Ranks by degrees advanced in the sign, ${SCHEME_SPOKEN[m.scheme]}${m.schemeUnverified ? ', unverified' : ''}`)]
  for (const r of m.rows) lines.push(rowSpoken(m, r))
  lines.push(karakamshaSpoken(m))
  lines.push(m.unknown ? 'checks not run: the birth time is unknown' : m.checks.map((c) => c.text).join(', '))
  if (step > 0) lines.push(`Show how, step ${m.labels.num(String(step))} of ${m.labels.num(String(DERIVE_STEPS))}: ${deriveCaption(step, m, false)}`)
  return lines
}

/** A Show how row in words (its hit target's name): the graha and what the step places it by. */
function poseSpoken(m: KlModel, step: number, x: KlParticipant): string {
  const l = m.labels
  if (step === 1) return `${x.p}, longitude ${l.lonSpoken(x.lon)}`
  const adv = m.rows.find((r) => r.planet === x.p)?.advancement ?? null
  if (step === 4 && x.p === 'Ra' && adv !== null) return `${x.p}, ${l.advSpoken(x.degInSign)} in its sign, counted ${l.num('30')} degrees less: ${l.advSpoken(adv)}, ${RAHU_SPOKEN(l)}`
  return `${x.p}, ${l.advSpoken(x.degInSign)} in its sign`
}

// ---------------------------------------------------------------------------------------------- the scene

/** Text ids that change with Show how's step (motion frames move or cross-fade them; the rest stay put). */
const POSE = 'p:'
export const isPoseText = (t: SceneText): boolean => t.id.startsWith(POSE)
/** A graha's tick (`rulerMark`'s, keyed by `data-id`): the key a motion frame moves it by. */
const tickOf = (mk: Mark): string | null => (mk.t === 'line' && mk.cls === 'inst-tk' && typeof mk.data?.id === 'string' ? mk.data.id : null)

/** Where the pieces of the ladder go at a size. */
export interface KlGeom {
  w: number
  h: number
  cols: KlColumns
  /** The rows' area height (28 × max(8, rows)). */
  rowsH: number
  /** The kārakāṃśa row's top and the axis line. */
  kkTop: number
  axisY: number
}

export function geometry(m: Pick<KlModel, 'rows'>, box: { w: number; h: number }): KlGeom {
  const rowsH = KL_ROW * Math.max(KL_MIN_ROWS, m.rows.length)
  return { w: box.w, h: box.h, cols: columns(box.w), rowsH, kkTop: KL_HEAD + rowsH, axisY: KL_HEAD + rowsH + KL_KK }
}

/**
 * Show how 2's targets: the sign rows that hold a graha, a run of adjacent ones taken as one target. A sign row is
 * 28 × max(8, rows) / 12 px (18.7 with eight rows), under the 24 px a target needs: grown to 24, one row's target would
 * reach into the next, so two adjacent occupied rows are one target (37.3 px), and a row alone grows into empty ones.
 */
export function foldRuns(m: Pick<KlModel, 'participants'>): number[][] {
  const runs: number[][] = []
  for (const s of [...new Set(m.participants.map((x) => x.sign))].sort((a, b) => a - b)) {
    const last = runs[runs.length - 1]
    if (last && last[last.length - 1] === s - 1) last.push(s)
    else runs.push([s])
  }
  return runs
}

/**
 * The hit targets' keys at a step, in focus order (`layoutKaraka` makes the same targets): the rank rows at rest, each
 * participant's row in Show how's steps 1, 3 and 4, and each run of occupied sign rows in step 2 (by its first sign).
 */
export function hitKeys(m: Pick<KlModel, 'rows' | 'participants'>, step: number): string[] {
  if (step === 0 || step === 5) return m.rows.map((r) => `r${r.i}`)
  if (step === 2) return foldRuns(m).map((run) => `s:${run[0]}`)
  return m.participants.map((x) => `g:${x.p}`)
}

/** The graha a step's hit target names (`r<i>`, `g:<p>`, or a run's first graha in its row's order), or null. */
function grahaOfKey(m: Pick<KlModel, 'rows' | 'participants'>, key: string): PlanetId | null {
  if (key.startsWith('g:')) return (m.participants.find((x) => `g:${x.p}` === key)?.p ?? null)
  if (key.startsWith('s:')) {
    const sign = Number(key.slice(2))
    return m.participants.filter((x) => x.sign === sign).sort((a, b) => a.degInSign - b.degInSign)[0]?.p ?? null
  }
  const r = m.rows[Number(key.slice(1))]
  return r && r.planet && !r.holderUndetermined ? r.planet : null
}

/**
 * The target of the same graha at step `to` (IN-karaka §4: the roving cursor follows its graha across Show how): its
 * participant row `g:<p>`, the run `s:<first sign>` that holds its sign, or the first rank row `r<i>` that names it.
 * Null where `key` names no graha (a vacant row, an undetermined holder) or the step has no target for it.
 */
export function followKey(m: Pick<KlModel, 'rows' | 'participants'>, key: string, to: number): string | null {
  const p = grahaOfKey(m, key)
  if (p === null) return null
  if (to === 0 || to === 5) {
    const r = m.rows.find((x) => x.planet === p && !x.holderUndetermined)
    return r ? `r${r.i}` : null
  }
  const x = m.participants.find((y) => y.p === p)
  if (!x) return null
  if (to === 2) {
    const run = foldRuns(m).find((rn) => rn.includes(x.sign))
    return run ? `s:${run[0]}` : null
  }
  return `g:${p}`
}

/** A row's full-width box. */
const rowBox = (g: KlGeom, top: number, h: number): Box => ({ x0: 0, y0: top, x1: g.w, y1: top + h })

/**
 * The boxes of the rows a graha stands in at a step: its rank rows at rest (never a row whose holder is undetermined,
 * which names no graha); its own row, or its sign's, in Show how.
 */
export function grahaRows(m: KlModel, g: KlGeom, step: number, p: PlanetId): Box[] {
  if (step === 0 || step === 5) return m.rows.filter((r) => r.planet === p && !r.holderUndetermined).map((r) => rowBox(g, rowTop(r.i), KL_ROW))
  const i = m.participants.findIndex((x) => x.p === p)
  if (i < 0) return []
  if (step === 2) return [rowBox(g, KL_HEAD + (g.rowsH / 12) * m.participants[i]!.sign, g.rowsH / 12)]
  return [rowBox(g, rowTop(i), KL_ROW)]
}

/** The scene at rest (step 0 or 5) or at Show how's step 1–4. */
export function layoutKaraka(m: KlModel, box: { w: number; h: number }, step: number, measure: MeasureFn): Scene {
  const g = geometry(m, box)
  const sb = new SceneBuilder(box.w, box.h, measure)
  sb.frame('kl', { kind: 'ruler', f: g.cols.f })
  sb.region('plot', { x0: g.cols.f.x0 - 12, y0: 0, x1: g.cols.f.x0 + g.cols.f.P + 12, y1: box.h })
  if (step !== 1) axis(sb, m, g)
  karakamshaRow(sb, m, g)
  if (step === 1) stepStrip(sb, m, g)
  else if (step === 2) stepFold(sb, m, g)
  else if (step === 3 || step === 4) stepRuler(sb, m, g, step === 4)
  else rest(sb, m, g)
  return sb.build()
}

/** An axis label under its tick at x (the ends anchored inward): a pose text, so a Show how step cross-fades it. */
function axisLabel(sb: SceneBuilder, m: KlModel, g: KlGeom, id: string, x: number, deg: number, end: number): void {
  sb.text({ id, x, y: g.axisY + AXIS_MAJOR + 2 + ASCENT * SMALL_PX, text: m.labels.num(`${deg}°`), size: SMALL_PX, weight: 400, cls: 'inst-tick-t', anchor: deg === 0 ? 'start' : deg === end ? 'end' : 'middle' })
}

/** The axis under the kārakāṃśa row: 0–30° on the `kl` frame, labels every 5° in the display's numerals. */
function axis(sb: SceneBuilder, m: KlModel, g: KlGeom): void {
  const f = g.cols.f
  const y = g.axisY
  const minor = f.P / 30 >= MINOR_MIN_PX
  sb.line('static', [rulerX(f, 0), y], [rulerX(f, 30), y], 'inst-fr')
  for (let d = 0; d <= 30; d++) {
    const major = d % 5 === 0
    if (!major && !minor) continue
    const x = rulerX(f, d)
    sb.line('static', [x, y], [x, y + (major ? AXIS_MAJOR : AXIS_MINOR)], major ? 'inst-fr' : 'inst-fu', { frame: { name: 'kl', v: d } })
    if (major) axisLabel(sb, m, g, `p:ax${d}`, x, d, 30)
  }
  sb.count('axisTicks', minor ? 31 : 7)
}

/** The label steps of the strip's axis (Show how 1), the first whose labels all fit between their ticks. */
const STRIP_LABEL_STEPS = [30, 60, 90] as const

/**
 * Show how 1's axis: the strip's 0–360° on `kl-strip`, a tick at each sign boundary, labelled every 30° (or 60° or 90°
 * where those would not fit), so the axis never reads 0–30° under longitudes.
 */
function stripAxis(sb: SceneBuilder, m: KlModel, g: KlGeom, fs: RulerFrame): void {
  const y = g.axisY
  sb.line('static', [rulerX(fs, 0), y], [rulerX(fs, 360), y], 'inst-fr')
  // a step fits when each label, the ends anchored inward and the rest centred on their ticks, keeps 4 px from the next
  const span = (deg: number): [number, number] => {
    const x = rulerX(fs, deg)
    const w = sb.measure(m.labels.num(`${deg}°`), SMALL_PX, 400)
    return deg === 0 ? [x, x + w] : deg === 360 ? [x - w, x] : [x - w / 2, x + w / 2]
  }
  const fits = (st: number): boolean => Array.from({ length: 360 / st }, (_, i) => span(i * st)[1] + 4 <= span((i + 1) * st)[0]).every(Boolean)
  const step = STRIP_LABEL_STEPS.find(fits) ?? 90
  for (let deg = 0; deg <= 360; deg += 30) {
    const x = rulerX(fs, deg)
    sb.line('static', [x, y], [x, y + AXIS_MAJOR], 'inst-fr', { frame: { name: 'kl-strip', v: deg } })
    if (deg % step === 0) axisLabel(sb, m, g, `p:axs${deg}`, x, deg, 360)
  }
  sb.count('axisTicks', 13)
}

/** `undetermined` in the Varies mark: the text, its dotted rule 3 px under the baseline, the shared title. */
function undetermined(sb: SceneBuilder, id: string, x: number, mid: number, anchor: SceneText['anchor'], data: Record<string, string | number>): void {
  const t = sb.text({ id, x, y: baseAt(mid, ROW_PX), text: 'undetermined', size: ROW_PX, weight: 400, cls: 'kl-vy', anchor, title: UNDETERMINED_TITLE, data })
  sb.line('static', [t.box.x0, t.y + VARIES_RULE_DEPTH], [t.box.x1, t.y + VARIES_RULE_DEPTH], 'kl-vyr')
  sb.count('undetermined')
}

/** The shared arrow (the `arrowr` icon's path, SCOPE W3) at 10 px: its 16-unit box, its stroke from 3 to 13. */
const ARROW_S = 10 / 16
const ARROW_W = 10 * ARROW_S
function arrow(sb: SceneBuilder, x: number, mid: number): void {
  const at = (u: number, v: number): Pt => [x + (u - 3) * ARROW_S, mid + (v - 8) * ARROW_S]
  sb.path(
    'static',
    [
      [at(3, 8), at(13, 8)],
      [at(9.25, 4.25), at(13, 8), at(9.25, 11.75)],
    ],
    'kl-arw',
  )
}

/** The kārakāṃśa row: `Kārakāṃśa  AK Sa → D9 Cp Makara`, each candidate on a tie; the arrow is the shared one. */
function karakamshaRow(sb: SceneBuilder, m: KlModel, g: KlGeom): void {
  const l = m.labels
  const mid = g.kkTop + KL_KK / 2
  const label = sb.text({ id: 'kk', x: KL_PAD, y: baseAt(mid, SMALL_PX), text: 'Kārakāṃśa', size: SMALL_PX, weight: 400, cls: 'kl-h', lang: 'sa-Latn' })
  // on the Graha column's rail where the label leaves a word's gap before it (the wide form), else after the label
  let x = label.box.x1 + WORD_GAP <= g.cols.gx ? g.cols.gx : label.box.x1 + 8
  if (m.karakamshaUndetermined) {
    undetermined(sb, 'kk-u', x, mid, 'start', { col: 'kk' })
    return
  }
  if (!m.karakamsha) return
  const y = baseAt(mid, ROW_PX)
  // a word space as a fixed gap: the kit measures in an SVG text, where a space alone measures 0
  const space = WORD_GAP
  const put = (id: string, text: string, weight: 400 | 500 | 600, cls: string, lang: string | undefined): void => {
    x = sb.text({ id, x, y, text, size: ROW_PX, weight, cls, ...(lang ? { lang } : {}) }).box.x1
  }
  const one = m.karakamsha.candidates.length === 1
  m.karakamsha.candidates.forEach((c, i) => {
    if (i > 0) {
      x += space
      put(`kk-sep${i}`, '·', 400, 'kl-h', undefined)
      x += space
    }
    put(`kk-k${i}`, m.rows[0]?.karaka ?? 'AK', 500, 'kl-k', undefined)
    x += space
    put(`kk-g${i}`, l.solo ? l.name(c.planet) : l.ab(c.planet), 600, 'kl-g', l.solo ? l.nameLang(l.name(c.planet)) : l.abLang)
    x += space
    arrow(sb, x, mid)
    x += ARROW_W + space
    put(`kk-v${i}`, 'D9', 400, 'kl-k', undefined)
    x += space
    put(`kk-s${i}`, l.solo ? l.signName(c.d9Sign) : l.signAb(c.d9Sign), 600, 'kl-g', l.solo ? l.nameLang(l.signName(c.d9Sign)) : l.abLang)
    if (one && !l.solo && l.signName(c.d9Sign) !== l.signAb(c.d9Sign)) {
      x += space
      put(`kk-n${i}`, l.signName(c.d9Sign), 400, 'kl-gn', l.nameLang(l.signName(c.d9Sign)))
    }
  })
}

/** The header row's texts (pose texts: Show how changes them). */
function header(sb: SceneBuilder, m: KlModel, g: KlGeom, cols: { k?: string; g?: boolean; a?: boolean; plot?: boolean; d?: boolean }): void {
  const y = baseAt(KL_HEAD / 2, SMALL_PX)
  if (cols.k) sb.text({ id: 'p:hk', x: KL_PAD, y, text: cols.k, size: SMALL_PX, weight: 400, cls: 'kl-h', ...(cols.k === 'Kāraka' ? { lang: 'sa-Latn' } : {}) })
  if (cols.g) sb.text({ id: 'p:hg', x: g.cols.gx, y, text: 'Graha', size: SMALL_PX, weight: 400, cls: 'kl-h' })
  if (cols.a && !g.cols.narrow) sb.text({ id: 'p:ha', x: g.cols.aEnd, y, text: 'Advanced', size: SMALL_PX, weight: 400, cls: 'kl-h', anchor: 'end' })
  if (cols.plot) sb.text({ id: 'p:hp', x: g.cols.f.x0, y, text: m.labels.num('0–30° in sign'), size: SMALL_PX, weight: 400, cls: 'kl-h' })
  if (cols.d) sb.text({ id: 'p:hd', x: g.cols.dEnd, y, text: 'Margin', size: SMALL_PX, weight: 400, cls: 'kl-h', anchor: 'end' })
}

/** Faint rules under the header and under each of `n` rows of height `h`. */
function rules(sb: SceneBuilder, g: KlGeom, h: number, n: number): void {
  sb.line('static', [0, KL_HEAD], [g.w, KL_HEAD], 'kl-rr')
  for (let i = 1; i <= n; i++) sb.line('static', [0, KL_HEAD + h * i], [g.w, KL_HEAD + h * i], 'kl-rr')
}

/**
 * Where the graha names start: the Graha column's edge, the widest abbreviation of the label script and a word's gap,
 * so every name stands on one rail as in the companion table (IN-karaka §1).
 */
function nameRail(sb: SceneBuilder, l: KlLabels, g: KlGeom): number {
  return g.cols.gx + Math.max(...PLANET_IDS.map((p) => sb.measure(l.ab(p), ROW_PX, 600))) + WORD_GAP
}

/** A graha in the Graha column: its abbreviation and name (wide), its abbreviation (narrow), its name alone (Devanagari). */
function grahaLabel(sb: SceneBuilder, m: KlModel, g: KlGeom, p: PlanetId, mid: number, data: Record<string, string | number>): void {
  const l = m.labels
  const y = baseAt(mid, ROW_PX)
  if (l.solo) {
    sb.text({ id: `p:g:${p}`, x: g.cols.gx, y, text: l.name(p), size: ROW_PX, weight: 600, cls: 'kl-g', ...langOfText(l.nameLang(l.name(p))), data: { col: 'g', ...data } })
    return
  }
  const ab = sb.text({ id: `p:g:${p}`, x: g.cols.gx, y, text: l.ab(p), size: ROW_PX, weight: 600, cls: 'kl-g', ...langOfText(l.abLang), data: { col: 'g', ...data } })
  if (!g.cols.narrow && l.name(p) !== l.ab(p)) sb.text({ id: `p:gn:${p}`, x: Math.max(nameRail(sb, l, g), ab.box.x1 + WORD_GAP), y, text: l.name(p), size: ROW_PX, weight: 400, cls: 'kl-gn', ...langOfText(l.nameLang(l.name(p))) })
}

/** The drawing at rest: the rank rows, ticks, margin staircase, Margin column and Rāhu's construction. */
function rest(sb: SceneBuilder, m: KlModel, g: KlGeom): void {
  const l = m.labels
  const f = g.cols.f
  header(sb, m, g, { k: 'Kāraka', g: true, a: true, plot: true, d: true })
  rules(sb, g, KL_ROW, m.rows.length)
  const ak = m.rows[0]?.karaka
  for (const r of m.rows) {
    const top = rowTop(r.i)
    const mid = top + KL_ROW / 2
    // a holder the engine leaves undetermined is named nowhere in the row, its data included (IN-karaka §5)
    const data = { k: r.karaka, p: r.holderUndetermined ? '' : (r.planet ?? ''), row: r.i }
    sb.text({ id: `p:k:${r.i}`, x: KL_PAD, y: baseAt(mid, ROW_PX), text: r.karaka, size: ROW_PX, weight: r.karaka === ak ? 600 : 500, cls: r.karaka === ak ? 'kl-k kl-ak' : 'kl-k', data: { col: 'k', ...data } })
    if (!r.planet) {
      vacant(sb, g, r, mid, data)
      continue
    }
    if (r.holderUndetermined) undetermined(sb, `p:gu:${r.i}`, g.cols.gx, mid, 'start', { col: 'g', ...data })
    else grahaLabel(sb, m, g, r.planet, mid, data)
    if (m.unknown) {
      // R-K before JA4: no tick, no margin; each advancement undetermined in the Varies mark (the narrow form has no
      // Advanced column: there the plot's start holds it, beside a holder that is named)
      if (!g.cols.narrow) undetermined(sb, `p:a:${r.i}`, g.cols.aEnd, mid, 'end', { col: 'adv', ...data })
      else if (!r.holderUndetermined) undetermined(sb, `p:a:${r.i}`, f.x0, mid, 'start', { col: 'adv', ...data })
      continue
    }
    if (r.advancement === null) continue
    if (!g.cols.narrow) sb.text({ id: `p:a:${r.planet}`, x: g.cols.aEnd, y: baseAt(mid, ROW_PX), text: l.adv(r.advancement), size: ROW_PX, weight: 400, cls: 'kl-av', anchor: 'end', data: { col: 'adv', ...data } })
    if (r.planet === 'Ra' && m.rahuD !== null) rahu(sb, m, f, m.rahuD, r.advancement, top)
    rulerMark(sb, 'kl', f, r.advancement, null, top + TICK_TOP, top + TICK_BOTTOM, r.planet)
    const n = r.next === null ? null : m.rows[r.next]!
    if (!n || n.advancement === null) continue
    const x0 = rulerX(f, r.advancement)
    const x1 = rulerX(f, n.advancement)
    const yb = top + KL_ROW
    sb.path(
      'static',
      [
        [
          [x0, top + TICK_BOTTOM],
          [x0, yb],
          [x1, yb],
          [x1, rowTop(n.i) + TICK_TOP],
        ],
      ],
      'kl-mg',
    )
    sb.count('margins')
    const tie = n.karaka === r.karaka
    const margin = marginOf(l, r.advancement, n.advancement)
    const title = tie ? m.tieNotes[r.karaka] : margin.title
    sb.text({ id: `p:d:${r.i}`, x: g.cols.dEnd, y: baseAt(mid, ROW_PX), text: tie ? 'tie' : margin.text, size: ROW_PX, weight: 400, cls: tie ? 'kl-dl kl-tie' : 'kl-dl', anchor: 'end', ...(title ? { title } : {}), data: { col: 'd', ...data } })
  }
  // a row's target names its graha only where the row does: none for a vacant role or an undetermined holder
  for (const r of m.rows) sb.hit(`r${r.i}`, { x0: 1, y0: rowTop(r.i) + 1, x1: g.w - 1, y1: rowTop(r.i) + KL_ROW - 1 }, rowSpoken(m, r), { k: r.karaka, p: r.holderUndetermined ? '' : (r.planet ?? '') })
}

/** A vacant role's advice after `vacant` (T1-07): after a tie the sthira kāraka, under `sevenNoPitri` the scheme. */
const VACANT_TIE: readonly { text: string; lang?: string }[] = [{ text: '· use' }, { text: 'sthira kāraka', lang: 'sa-Latn' }]
const VACANT_SCHEME: readonly { text: string; lang?: string }[] = [{ text: '· not in this scheme' }]

/**
 * A vacant role's row (IN-karaka §2): `vacant` in the Graha column, then its advice over the Advanced column (a vacant
 * row has no figure there), where the words end 4 px or more before the plot; else `vacant` alone (the narrow form),
 * the row's name saying the rest.
 */
function vacant(sb: SceneBuilder, g: KlGeom, r: KlRow, mid: number, data: Record<string, string | number>): void {
  const y = baseAt(mid, ROW_PX)
  const v = sb.text({ id: `p:v:${r.i}`, x: g.cols.gx, y, text: 'vacant', size: ROW_PX, weight: 400, cls: 'kl-vac', data: { col: 'g', ...data } })
  const words = r.schemeVacant ? VACANT_SCHEME : VACANT_TIE
  const end = words.reduce((x, w) => x + WORD_GAP + sb.measure(w.text, ROW_PX, 400), v.box.x1)
  if (end > g.cols.f.x0 - 4) return
  let x = v.box.x1
  words.forEach((w, n) => {
    x = sb.text({ id: `p:v${n + 2}:${r.i}`, x: x + WORD_GAP, y, text: w.text, size: ROW_PX, weight: 400, cls: 'kl-vac', ...langOfText(w.lang), data }).box.x1
  })
}

/**
 * Rāhu's construction in its row: an open circle at its degree in the sign d (frame-tagged), a dashed line at the
 * row's middle to its tick at the engine's advancement, with `d <deg>` beside the circle and `30° − d` beside the tick,
 * each inside the gap between them and the line broken 3 px about each; a label the gap cannot hold is left out
 * (`30° − d` is the one kept longer).
 */
function rahu(sb: SceneBuilder, m: KlModel, f: RulerFrame, d: number, adv: number, top: number): void {
  const mid = top + KL_ROW / 2
  const xc = rulerX(f, d)
  const xt = rulerX(f, adv)
  const circleLeft = xc <= xt
  // the free span between the circle and the tick, CONS_GAP clear of each
  const lo = circleLeft ? xc + RAHU_R + CONS_GAP : xt + TICK_HALF + CONS_GAP
  const hi = circleLeft ? xt - TICK_HALF - CONS_GAP : xc - RAHU_R - CONS_GAP
  const dText = `d ${m.labels.adv(d)}`
  const rText = m.labels.num('30° − d')
  const dw = sb.measure(dText, SMALL_PX, 400)
  const rw = sb.measure(rText, SMALL_PX, 400)
  const room = hi - lo
  const both = room >= dw + rw + 2 * CONS_GAP + CONS_MIN_LINE
  const tickOnly = !both && room >= rw + CONS_GAP + CONS_MIN_LINE
  // each label stands at its own end of the span
  const placed: { id: string; text: string; x0: number; x1: number }[] = []
  if (both || tickOnly) placed.push(circleLeft ? { id: 'p:rr', text: rText, x0: hi - rw, x1: hi } : { id: 'p:rr', text: rText, x0: lo, x1: lo + rw })
  if (both) placed.push(circleLeft ? { id: 'p:rd', text: dText, x0: lo, x1: lo + dw } : { id: 'p:rd', text: dText, x0: hi - dw, x1: hi })
  // the line: the span less each label and CONS_GAP on its line side
  const pieces: Pt[][] = []
  let a = lo
  for (const p of [...placed].sort((u, v) => u.x0 - v.x0)) {
    if (p.x0 - CONS_GAP - a > 0.5)
      pieces.push([
        [a, mid],
        [p.x0 - CONS_GAP, mid],
      ])
    a = p.x1 + CONS_GAP
  }
  if (hi - a > 0.5)
    pieces.push([
      [a, mid],
      [hi, mid],
    ])
  sb.path('static', pieces, 'kl-cons')
  // both figures carry the convention by which they need not sum to 30° (IN-karaka §2)
  const title = m.labels.num('Each figure is truncated as computed: Ra’s advancement is 30° − d at full precision, then truncated, so it and d as written sum to 30° or to 1″ less.')
  for (const p of placed) sb.text({ id: p.id, x: p.x0, y: baseAt(mid, SMALL_PX), text: p.text, size: SMALL_PX, weight: 400, cls: 'kl-cn', region: 'plot', title })
  sb.circle('static', xc, mid, RAHU_R, 'kl-ra', { stroked: true, frame: { name: 'kl', v: d } })
  sb.count('rahu')
}

/** A text's `lang` field, where it has one. */
function langOfText(lang: string | undefined): { lang?: string } {
  return lang ? { lang } : {}
}

/** The lang of a sign or graha list in the step's own form (abbreviations, or names alone in Devanagari). */
function formLang(l: KlLabels, text: string): { lang?: string } {
  return langOfText(l.solo ? l.nameLang(text) : l.abLang)
}

/** The kāraka a graha holds ('' for none). */
const karakaOf = (m: KlModel, p: PlanetId): string => m.rows.find((r) => r.planet === p)?.karaka ?? ''

/** Show how 1: each graha in its row at its longitude on a 0–360° strip (frame `kl-strip`), the signs in the header. */
function stepStrip(sb: SceneBuilder, m: KlModel, g: KlGeom): void {
  const l = m.labels
  const fs: RulerFrame = { x0: g.cols.f.x0, P: g.cols.f.P / 12 }
  sb.frame('kl-strip', { kind: 'ruler', f: fs })
  stripAxis(sb, m, g, fs)
  header(sb, m, g, { g: true })
  rules(sb, g, KL_ROW, m.participants.length)
  const seg = g.cols.f.P / 12
  const signText = (s: number): string => (l.solo ? l.signName(s) : l.signAb(s))
  const fits = Array.from({ length: 12 }, (_, s) => sb.measure(signText(s), SMALL_PX, 400) <= seg - 4).every(Boolean)
  const bottom = rowTop(m.participants.length)
  for (let s = 0; s <= 12; s++) {
    const x = rulerX(fs, 30 * s)
    sb.line('static', [x, KL_HEAD - 6], [x, bottom], 'kl-gd', { frame: { name: 'kl-strip', v: 30 * s } })
    if (s < 12 && fits) sb.text({ id: `p:ss:${s}`, x: x + seg / 2, y: baseAt(KL_HEAD / 2, SMALL_PX), text: signText(s), size: SMALL_PX, weight: 400, cls: 'kl-h', anchor: 'middle', ...formLang(l, signText(s)) })
  }
  m.participants.forEach((x, i) => {
    const top = rowTop(i)
    grahaLabel(sb, m, g, x.p, top + KL_ROW / 2, { p: x.p })
    rulerMark(sb, 'kl-strip', fs, x.lon, null, top + TICK_TOP, top + TICK_BOTTOM, x.p)
    sb.hit(`g:${x.p}`, { x0: 1, y0: top + 1, x1: g.w - 1, y1: top + KL_ROW - 1 }, poseSpoken(m, 1, x), { p: x.p, k: karakaOf(m, x.p) })
  })
}

/** Show how 2: ticks of one sign row closer than this (px) take lanes, so each graha keeps a tick of its own. */
const FOLD_MIN_SEP = 3
/** A fold row's ticks stand this far inside the row, and lanes this far apart. */
const FOLD_INSET = 3
const FOLD_LANE_GAP = 1

/**
 * The lanes of a fold row's ticks (in degree order, their x given): each run of ticks less than FOLD_MIN_SEP apart
 * shares the row's height in equal lanes, from the top in degree order; a tick alone has the whole height. Returns each
 * tick's lane and its run's lane count.
 */
export function foldLanes(xs: readonly number[]): { lane: number; of: number }[] {
  const out: { lane: number; of: number }[] = []
  let start = 0
  for (let i = 1; i <= xs.length; i++) {
    if (i < xs.length && xs[i]! - xs[i - 1]! < FOLD_MIN_SEP) continue
    for (let j = start; j < i; j++) out.push({ lane: j - start, of: i - start })
    start = i
  }
  return out
}

/**
 * A fold row's graha list (IN-karaka §4): every code (or name) where they fit `room`, else the first ones that fit and
 * `+n` for the rest, at least `+<all>`; the list is never dropped. `title` is the whole list where it is shortened.
 */
export function foldList(names: readonly string[], room: number, width: (t: string) => number, num: (s: string) => string): { text: string; title?: string } {
  const all = names.join(' ')
  if (width(all) <= room) return { text: all }
  for (let k = names.length - 1; k >= 1; k--) {
    const text = `${names.slice(0, k).join(' ')} ${num(`+${names.length - k}`)}`
    if (width(text) <= room) return { text, title: all }
  }
  return { text: num(`+${names.length}`), title: all }
}

/** Show how 2: twelve sign rows, each graha at its degree in the sign in the row of its D1 sign. */
function stepFold(sb: SceneBuilder, m: KlModel, g: KlGeom): void {
  const l = m.labels
  const h = g.rowsH / 12
  header(sb, m, g, { k: 'Sign', g: true, plot: true })
  rules(sb, g, h, 12)
  const listRoom = (g.cols.narrow ? g.cols.f.x0 - 8 : g.cols.aEnd) - g.cols.gx
  for (let s = 0; s < 12; s++) {
    const top = KL_HEAD + h * s
    const mid = top + h / 2
    const signText = l.solo ? l.signName(s) : l.signAb(s)
    if (sb.measure(signText, SMALL_PX, 400) <= g.cols.gx - KL_PAD - 4) sb.text({ id: `p:fs:${s}`, x: KL_PAD, y: baseAt(mid, SMALL_PX), text: signText, size: SMALL_PX, weight: 400, cls: 'kl-h', ...formLang(l, signText) })
    const here = m.participants.filter((x) => x.sign === s).sort((a, b) => a.degInSign - b.degInSign)
    if (!here.length) continue
    const names = here.map((x) => (l.solo ? l.name(x.p) : l.ab(x.p)))
    const list = foldList(names, listRoom, (t) => sb.measure(t, SMALL_PX, 600), l.num)
    sb.text({ id: `p:fg:${s}`, x: g.cols.gx, y: baseAt(mid, SMALL_PX), text: list.text, size: SMALL_PX, weight: 600, cls: 'kl-g', ...formLang(l, names.join(' ')), ...(list.title ? { title: list.title } : {}) })
    const xs = here.map((x) => rulerX(g.cols.f, x.degInSign))
    const lanes = foldLanes(xs)
    here.forEach((x, i) => {
      const { lane, of } = lanes[i]!
      const laneH = (h - 2 * FOLD_INSET - (of - 1) * FOLD_LANE_GAP) / of
      const y0 = top + FOLD_INSET + lane * (laneH + FOLD_LANE_GAP)
      rulerMark(sb, 'kl', g.cols.f, x.degInSign, null, y0, y0 + laneH, x.p)
    })
  }
  for (const run of foldRuns(m)) {
    const first = run[0]!
    const said = run.map((s) => `${signAbbr(s, 'en')}: ${m.participants.filter((x) => x.sign === s).sort((a, b) => a.degInSign - b.degInSign).map((x) => poseSpoken(m, 2, x)).join('; ')}`)
    sb.hit(`s:${first}`, { x0: 1, y0: KL_HEAD + h * first + 1, x1: g.w - 1, y1: KL_HEAD + h * (first + run.length) - 1 }, said.join('. '), { s: first })
  }
}

/** Show how 3 and 4: each graha in its own row on one 0–30° ruler; at 4 Rāhu stands at the engine's advancement. */
function stepRuler(sb: SceneBuilder, m: KlModel, g: KlGeom, reflected: boolean): void {
  header(sb, m, g, { g: true, plot: true })
  rules(sb, g, KL_ROW, m.participants.length)
  const rahuAdv = m.rows.find((r) => r.planet === 'Ra')?.advancement ?? null
  m.participants.forEach((x, i) => {
    const top = rowTop(i)
    grahaLabel(sb, m, g, x.p, top + KL_ROW / 2, { p: x.p })
    const turned = reflected && x.p === 'Ra' && rahuAdv !== null
    if (turned) rahu(sb, m, g.cols.f, x.degInSign, rahuAdv, top)
    rulerMark(sb, 'kl', g.cols.f, turned ? rahuAdv : x.degInSign, null, top + TICK_TOP, top + TICK_BOTTOM, x.p)
    sb.hit(`g:${x.p}`, { x0: 1, y0: top + 1, x1: g.w - 1, y1: top + KL_ROW - 1 }, poseSpoken(m, reflected ? 4 : 3, x), { p: x.p, k: karakaOf(m, x.p) })
  })
}

// ---------------------------------------------------------------------------------------------- the state layer

/**
 * The washes over the base: the rows of a kāraka linked by a hover (`--bg-hover`), and the selected graha's rows
 * (`--accent-wash` and a 2 px `--accent` edge), in the step's own rows.
 */
export function stateKaraka(base: Scene, m: KlModel, step: number, selected: PlanetId | null, linked: string | null, measure: MeasureFn): Scene {
  const g = geometry(m, base)
  const sb = SceneBuilder.over(base, measure)
  if (linked)
    for (const r of m.rows)
      if (r.karaka === linked && r.planet) for (const b of grahaRows(m, g, step, r.planet)) sb.rect('dynamic', b.x0, b.y0, b.x1 - b.x0, b.y1 - b.y0, 'kl-hov')
  if (selected)
    for (const b of grahaRows(m, g, step, selected)) {
      sb.rect('dynamic', b.x0, b.y0, b.x1 - b.x0, b.y1 - b.y0, 'kl-sel')
      sb.rect('dynamic', b.x0, b.y0, 2, b.y1 - b.y0, 'kl-edge')
    }
  return sb.build()
}

// ---------------------------------------------------------------------------------------------- motion frames

type LineMark = Extract<Mark, { t: 'line' }>

/**
 * When a changed label is gone and when its successor comes, as the tween's eased progress: an old label fades out
 * over the tween's first `--dur-fast` and a new one in over its last (INSTRUMENTS §1.6), so the two never stand
 * together (IN-karaka §4).
 */
export interface MotionWindow {
  out: number
  in: number
}

/** The window of a tween of `durMs` whose changed labels cross-fade in `fastMs`, under the tween's easing. */
export function motionWindow(durMs: number, fastMs: number, ease: (t: number) => number): MotionWindow {
  const f = durMs > 0 ? Math.min(0.5, fastMs / durMs) : 0.5
  return { out: ease(f), in: ease(1 - f) }
}

/** The samples of eased progress a plan checks a moving label's path at. */
const PATH_SAMPLES = 100

/** A text's box between its two poses. */
const boxAt = (u: Box, v: Box, p: number): Box => ({ x0: u.x0 + (v.x0 - u.x0) * p, y0: u.y0 + (v.y0 - u.y0) * p, x1: u.x1 + (v.x1 - u.x1) * p, y1: u.y1 + (v.y1 - u.y1) * p })

/** A text and a tick: the tick (2 px) crosses the text's box. */
function strikes(t: LineMark, b: Box): boolean {
  const c = clipToBox(t.p0, t.p1, grow(b, TICK_HALF))
  return !!c && c[1] - c[0] > 1e-9
}

/**
 * The in-between frames from scene `a` to scene `b` (Show how's DERIVE, a scheme change's SHIFT; IN-karaka §4), planned
 * once: the returned function gives the frame at eased progress p. Each graha's tick moves from its line in `a` to its
 * line in `b`. A pose text that keeps its words, anchor and place stays; one that keeps its words and anchor moves,
 * unless at some point of its path it comes within TEXT_GAP_PX of another text then drawn, or a moving tick crosses
 * it; every other pose text is a changed label, the old one fading out by `w.out` and the new one in from `w.in`, and a
 * changed label that a moving tick crosses while it fades goes at the start or comes at the end. A static mark both
 * scenes share stays; `a`'s other marks are drawn at the start only and `b`'s at the end only (the committed scene).
 * The frame stands in for the static and state layers and hides the committed scene's pose texts.
 */
export function motionPlan(a: Scene, b: Scene, w: MotionWindow): (p: number) => MotionFrame {
  const ticks = (s: Scene): Map<string, LineMark> => {
    const out = new Map<string, LineMark>()
    for (const mk of s.static) {
      const id = tickOf(mk)
      if (id !== null && mk.t === 'line') out.set(id, mk)
    }
    return out
  }
  const ta = ticks(a)
  const tb = ticks(b)
  const lerp = (u: number, v: number, p: number): number => u + (v - u) * p
  const moving = [...ta.keys()].filter((id) => tb.has(id)).map((id) => ({ u: ta.get(id)!, v: tb.get(id)! }))
  const tickAt = (t: { u: LineMark; v: LineMark }, p: number): LineMark => ({ ...t.v, p0: [lerp(t.u.p0[0], t.v.p0[0], p), lerp(t.u.p0[1], t.v.p0[1], p)], p1: [lerp(t.u.p1[0], t.v.p1[0], p), lerp(t.u.p1[1], t.v.p1[1], p)] })
  const struck = (box: Box, p0: number, p1: number): boolean => {
    for (let k = 0; k <= PATH_SAMPLES; k++) {
      const p = lerp(p0, p1, k / PATH_SAMPLES)
      if (moving.some((t) => strikes(tickAt(t, p), box))) return true
    }
    return false
  }
  // the static marks: those both scenes share, then each scene's own
  const keyOf = (mk: Mark): string => JSON.stringify(unframed(mk))
  const plain = (s: Scene): Mark[] => s.static.filter((mk) => tickOf(mk) === null).map(unframed)
  const inB = new Set(plain(b).map(keyOf))
  const shared = plain(a).filter((mk) => inB.has(keyOf(mk)))
  const aOwn = plain(a).filter((mk) => !inB.has(keyOf(mk)))
  const aOnlyTicks = [...ta.keys()].filter((id) => !tb.has(id)).map((id) => unframed(ta.get(id)!))
  // the pose texts: still, moving, or changed (old and new)
  const pa = new Map(a.text.filter(isPoseText).map((t) => [t.id, t]))
  const pb = new Map(b.text.filter(isPoseText).map((t) => [t.id, t]))
  const same = (u: SceneText, v: SceneText): boolean => u.text === v.text && u.anchor === v.anchor && u.size === v.size && u.weight === v.weight && u.cls === v.cls && u.lang === v.lang
  const still: SceneText[] = b.text.filter((t) => !isPoseText(t))
  let movers: { u: SceneText; v: SceneText }[] = []
  const olds: SceneText[] = []
  const news: SceneText[] = []
  for (const id of new Set([...pa.keys(), ...pb.keys()])) {
    const u = pa.get(id)
    const v = pb.get(id)
    if (u && v && same(u, v) && u.x === v.x && u.y === v.y) still.push(v)
    else if (u && v && same(u, v)) movers.push({ u, v })
    else {
      if (u) olds.push(u)
      if (v) news.push(v)
    }
  }
  // a mover whose path meets another text then drawn, or a moving tick, is a changed label (repeated until none is)
  for (;;) {
    const oldsAt = (p: number): Box[] => (p < w.out ? olds.map((t) => t.box) : [])
    const newsAt = (p: number): Box[] => (p > w.in ? news.map((t) => t.box) : [])
    const bad = movers.filter((m) => {
      for (let k = 0; k <= PATH_SAMPLES; k++) {
        const p = k / PATH_SAMPLES
        const box = boxAt(m.u.box, m.v.box, p)
        const others = [...still.map((t) => t.box), ...oldsAt(p), ...newsAt(p), ...movers.filter((o) => o !== m).map((o) => boxAt(o.u.box, o.v.box, p))]
        if (others.some((o) => boxGap(box, o) < TEXT_GAP_PX - 1e-9)) return true
        if (moving.some((t) => strikes(tickAt(t, p), box))) return true
      }
      return false
    })
    if (!bad.length) break
    movers = movers.filter((m) => !bad.includes(m))
    for (const m of bad) {
      olds.push(m.u)
      news.push(m.v)
    }
  }
  // a changed label a moving tick crosses while it fades: gone at the start, or come at the end
  const departs = new Set(olds.filter((t) => struck(t.box, 0, w.out)))
  const arrives = new Set(news.filter((t) => struck(t.box, w.in, 1)))
  const stills: MotionText[] = still.filter(isPoseText).map((t) => ({ ...t, id: `${t.id}-m` }))
  return (p) => {
    const marks: Mark[] = [...shared, ...moving.map((t) => unframed(tickAt(t, p)))]
    if (p <= 0) marks.push(...aOwn, ...aOnlyTicks)
    const texts: MotionText[] = [...stills]
    for (const m of movers) texts.push({ ...m.v, id: `${m.v.id}-m`, x: lerp(m.u.x, m.v.x, p), y: lerp(m.u.y, m.v.y, p), box: boxAt(m.u.box, m.v.box, p) })
    for (const t of olds) {
      const o = p <= 0 ? 1 : departs.has(t) || p >= w.out ? 0 : 1 - p / w.out
      if (o > 0) texts.push({ ...t, id: `${t.id}-out`, opacity: o })
    }
    for (const t of news) {
      const o = arrives.has(t) || p <= w.in ? 0 : (p - w.in) / (1 - w.in)
      if (o > 0) texts.push({ ...t, id: `${t.id}-in`, opacity: o })
    }
    return { marks, texts, replaces: ['static', 'dynamic'], hideTexts: [...pb.keys()] }
  }
}

/** A mark of a motion frame names no frame (the motion layer is never read back). */
function unframed(mk: Mark): Mark {
  if (!mk.frame) return mk
  const copy: Mark = { ...mk }
  delete copy.frame
  return copy
}
