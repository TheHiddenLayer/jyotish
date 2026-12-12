/**
 * The Kakṣyā Field's data and words (INSTRUMENTS T1-05; docs/spec/redesign/IN-kakshya.md §5–§9): the slots each ring
 * marks, the checks run before anything is drawn, the Śodhana steps, the cell names and the spoken list. Everything is
 * read from the engine's `ashtakavarga` record (D24): the renderer orders, counts and words it.
 */
import { KAKSHYA_ORDER } from '@shared/astro/kakshya'
import { toNumerals } from '@shared/format'
import type { AshtakavargaResult, AvContributor, ChartResult, DisplaySettings, SevenPlanetId } from '@shared/types'
import { SEVEN_PLANET_IDS } from '@shared/types'
import { avMarks, type AvTable } from '../../model/ashtakavarga'
import { UNDETERMINED_TITLE } from '../../model/compare'
import { indeterminateOf } from '../../model/labels'
import { grahaShort, signShort } from '../../model/nameForms'
import { pointAbbr, pointEnglish, signName, type LabelMode } from '../../model/names'
import { CALC_SETTING_CATALOGUE, DISPLAY_SETTING_CATALOGUE, type SettingGroup } from '../../model/settingsMeta'
import { truncFixed } from '../../model/vargaView'
import { curly } from '../../shell/defaultsText'
import { LAGNA_VARIES_TITLE } from '../../shell/identity'
import { checkBav, checkKakshya, checkSav, fail, pass, type CheckResult } from '../kit/checks'
import { angleSpoken, TRUNCATED } from '../kit/format'
import { resolveDirection, type WheelDirection, type WheelOrientation } from '../kit/frames'
import { NS, RINGS } from './geometry'
import type { KxInput } from './layout'

/** The Śodhana steps (IN-kakshya §5): 0 at rest (SAV), then raw BAV, after trikoṇa, after ekādhipatya. */
export const SHOD_STEPS = ['rest', 'bav', 'trikona', 'ekadhipatya'] as const
export type ShodStep = (typeof SHOD_STEPS)[number]
export const SHOD_NAME: Readonly<Record<Exclude<ShodStep, 'rest'>, string>> = { bav: 'raw BAV', trikona: 'after trikoṇa', ekadhipatya: 'after ekādhipatya' }
/**
 * The steps in Latin letters (titles, the spoken list; NORTH-STAR A11Y-008): `Sun’s raw BAV`, then `Sun’s BAV after the
 * trine reduction` and `… after the same-lord reduction` (`stepWords`).
 */
export const SHOD_WORDS: Readonly<Record<Exclude<ShodStep, 'rest'>, string>> = { bav: 'raw', trikona: 'after the trine reduction', ekadhipatya: 'after the same-lord reduction' }

/** The engine's table a step shows (the grid's names: `bav` raw, `trikona`, `ekadhipatya`). */
export const shodTable = (step: Exclude<ShodStep, 'rest'>): AvTable => step

/** The grid's Śodhana (raw, trikoṇa, ekādhipatya) for a step of the field's: the two controls show one state (§5). */
export const gridReduction = (step: ShodStep): 'raw' | 'trikona' | 'ekadhipatya' => (step === 'trikona' || step === 'ekadhipatya' ? step : 'raw')

/** The field's step for a choice in the grid's Śodhana: `raw` keeps raw BAV if it is shown, else rest. */
export const stepOfReduction = (r: 'raw' | 'trikona' | 'ekadhipatya', now: ShodStep): ShodStep => (r !== 'raw' ? r : now === 'bav' ? 'bav' : 'rest')

/** A step's place among the three the stepper steps through (1 raw BAV, 2 after trikoṇa, 3 after ekādhipatya), 0 at rest. */
export const shodStepNo = (s: ShodStep): number => SHOD_STEPS.indexOf(s)

/** The next or previous Śodhana step (D and ⇧D), wrapping through rest. */
export function stepShod(s: ShodStep, by: 1 | -1): ShodStep {
  const i = SHOD_STEPS.indexOf(s)
  return SHOD_STEPS[(i + by + SHOD_STEPS.length) % SHOD_STEPS.length]!
}

/** A ring's slots: 96 values, sign by sign in kakṣyā order (index 8s + k): 1 a point, 0 none. */
export type Slots = Uint8Array

export interface KxData {
  slots: Readonly<Record<SevenPlanetId, Slots>>
  /** Points per ring (the prastāra's 1s, contributor by contributor). */
  marks: Readonly<Record<SevenPlanetId, number>>
  /** The BAV row totals and the SAV sum, as the engine gives them. */
  bavTotal: Readonly<Record<SevenPlanetId, number>>
  savSum: number
  /** `truncFixed(Σ SAV / 12, 1)` (R-I: the Inspector's figure). */
  mean: string
  checks: readonly CheckResult[]
}

/** The slots of ring g from the prastāra: slot 8s + k is `prastara[g][KAKSHYA_ORDER[k]][s]`. */
export function ringSlots(av: Pick<AshtakavargaResult, 'prastara'>, g: SevenPlanetId): Slots {
  const out = new Uint8Array(12 * NS)
  for (let s = 0; s < 12; s++) for (let k = 0; k < NS; k++) out[NS * s + k] = av.prastara[g][KAKSHYA_ORDER[k]!][s] === 1 ? 1 : 0
  return out
}

/**
 * A ring's slots as T-EQ reads them (`data-slots`): 96 characters, `1` a point, `0` none, `o` an open slot (a
 * contributor the birth time moves, R-K: the field holds no noon value for it, in its drawing or its data).
 */
export const slotsText = (sl: Slots, open: (c: AvContributor) => boolean): string => Array.from(sl, (v, i) => (open(KAKSHYA_ORDER[i % NS]!) ? 'o' : v ? '1' : '0')).join('')

const sum = (xs: ArrayLike<number>): number => {
  let t = 0
  for (let i = 0; i < xs.length; i++) t += xs[i]!
  return t
}

/** The data the field draws and the checks that gate it (fail closed: a failed check withholds the drawing). */
export function kxData(av: AshtakavargaResult, variant: string): KxData {
  const slots = {} as Record<SevenPlanetId, Slots>
  const marks = {} as Record<SevenPlanetId, number>
  const bavTotal = {} as Record<SevenPlanetId, number>
  for (const g of RINGS) {
    slots[g] = ringSlots(av, g)
    marks[g] = sum(slots[g])
    bavTotal[g] = sum(av.bav[g] ?? [])
  }
  const savSum = sum(av.sav)
  // the BAV check as T1-05 writes it, the totals of the variant in force (`BAV 48/49/39/54/56/52/39`; Ju 54 under
  // bphsLiteralText): the kit's check, its label the table's totals (IN-kakshya §7)
  const bav = checkBav(av.bav, av.expectedTotals.bav)
  const bavLabel = `BAV ${SEVEN_PLANET_IDS.map((p) => av.expectedTotals.bav[p]).join('/')}`
  const checks: CheckResult[] = [
    checkSav(av.sav, av.expectedTotals.sav, variant),
    { ...bav, label: bavLabel, text: `${bavLabel}: ${bav.ok ? 'holds' : 'fails'}` },
    checkKakshya(RINGS.map((g) => ({ id: g, slots: slots[g].length, marks: marks[g], bav: bavTotal[g] }))),
  ]
  // the engine's own verdict: a false fails closed too
  if (!av.invariantsOk) checks.push(fail('Engine', 'engine checks', 'the engine reports that its own BAV and SAV checks failed'))
  return { slots, marks, bavTotal, savSum, mean: truncFixed(savSum / 12, 1), checks }
}

/**
 * The layout's input for a chart under the display settings (IN-kakshya §2, §9): the labels in the label script, the
 * frame (Meṣa top under an unknown birth time: there is no Lagna to put east), the Lagna or, when the engine leaves it
 * open, the sign its Varies mark stands on, which contributors' slots are open and which SAV and BAV values the birth
 * time leaves undetermined, each by its own key (R-K, W14: the engine's keys, `avMarks`), and the numerals in force.
 */
export function kxInput(chart: ChartResult, data: KxData, display: DisplaySettings, mode: LabelMode): KxInput {
  const vm = avMarks(chart)
  const lagnaOpen = indeterminateOf(chart).sign('D1', 'As')
  const unknown = chart.unknownTime !== undefined && chart.unknownTime !== null
  const numerals = display.format.numerals
  return {
    av: chart.ashtakavarga,
    data,
    labels: {
      sign: Array.from({ length: 12 }, (_, s) => signShort(s, mode, display)),
      lord: (c) => grahaShort(c, mode, display),
      slotLord: (c) => pointAbbr(c, display),
      ...(display.labels.script === 'hi' ? { lang: 'sa-Deva' } : {}),
    },
    orientation: unknown ? 'aries-top' : display.wheel.orientation,
    direction: resolveDirection(display.chartStyle, display.wheel.direction),
    lagna: lagnaOpen ? null : { lon: chart.lagna.lon, sign: chart.lagna.sign },
    varySign: lagnaOpen ? chart.lagna.sign : null,
    varies: vm.whole || vm.any,
    savVaries: (s) => vm.whole || vm.sav(s),
    cellVaries: (t, g, s) => vm.whole || vm.cell(t, g, s),
    open: (c) => vm.whole || vm.prastara(c),
    glyph: display.av.pointGlyph,
    savBands: display.av.savBands,
    n: (s) => toNumerals(s, numerals),
    undeterminedTitle: UNDETERMINED_TITLE,
    lagnaVariesTitle: LAGNA_VARIES_TITLE,
  }
}

/** The row a Śodhana step shows (the engine's), or null at rest. */
export function shodRow(av: AshtakavargaResult, step: ShodStep, g: SevenPlanetId): readonly number[] | null {
  if (step === 'rest') return null
  return step === 'bav' ? av.bav[g] : step === 'trikona' ? av.trikona[g] : av.ekadhipatya[g]
}

/** The row before a Śodhana step (its numerals say `unchanged` against it), or null for raw BAV and rest. */
export function shodBefore(av: AshtakavargaResult, step: ShodStep, g: SevenPlanetId): readonly number[] | null {
  return step === 'trikona' ? av.bav[g] : step === 'ekadhipatya' ? av.trikona[g] : null
}

// ---------------------------------------------------------------------------------------------- words
//
// The words of the hit names, the drawing's titles and the spoken list are in Latin letters only (English and the
// app's codes), so none needs a `lang` (NORTH-STAR A11Y-008; an `aria-label`, a `<title>` and the card's spoken `<li>`
// cannot tag an IAST run), and they say angles in words, never with ° ′ ″. The drawn captions keep their IAST, each
// IAST run tagged `sa-Latn` (layout `caps`).

/** A contributor in words (spoken lists, titles): the graha's English name, or `Lagna`. */
export const lordWords = (c: AvContributor): string => (c === 'As' ? 'Lagna' : pointEnglish(c))

/** A sign in words: its English name. */
export const signWords = (s: number): string => signName(s, 'en')

/** The frame in words: `Sky frame, Aries at the top, anticlockwise` or `Sky frame, Lagna east, clockwise`. */
export const frameWords = (o: WheelOrientation, d: WheelDirection): string => `Sky frame, ${o === 'aries-top' ? 'Aries at the top' : 'Lagna east'}, ${d}`

/** A list in words: `a, b and c`. */
const listWords = (xs: readonly string[]): string => (xs.length < 2 ? (xs[0] ?? '') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]!}`)

/**
 * A check in words: its own, but the kakṣyā check (`7 × 96 kakṣyā`) said as `7 rings of 96 slots`, and the BAV check
 * (`BAV 48/49/…`) as `BAV totals 48, 49, … and 39`.
 */
export function checkWords(c: CheckResult): string {
  const v = c.ok ? 'holds' : 'fails'
  if (c.name === 'Kakṣyā') return `${RINGS.length} rings of ${12 * NS} slots: ${v}`
  if (c.name === 'BAV') return `BAV totals ${listWords(c.label.replace(/^BAV /, '').split('/'))}: ${v}`
  return c.text
}

/**
 * The checks as one rule-line item, `3 checks` with the check or the cross (IN-kakshya §7: where the rule line has no
 * room for each, the prototype's `n checks`); its failure words are every failed check's.
 */
export function checksSummary(cs: readonly CheckResult[]): CheckResult {
  const label = `${cs.length} checks`
  const bad = cs.filter((c) => !c.ok)
  return bad.length === 0 ? pass('Checks', label) : fail('Checks', label, bad.map((c) => c.withheldText).join('; '))
}

/** A setting's row and its value as the Settings catalogue words them (typographic quotes, `curly`), or null. */
export function settingWords(groups: readonly SettingGroup[], key: string, value: unknown): { item: string; value: string } | null {
  const item = groups.flatMap((g) => g.items).find((i) => i.technical.key === key)
  const label = item?.options?.find((o) => o.value === value)?.label
  return item && label !== undefined ? { item: curly(item.label), value: curly(label) } : null
}

/**
 * The rule line's variant tags (T1-05 Tradition, IN-kakshya §7) in the Settings catalogue's words, never a setting's
 * code: the BAV tables in force (`BAV BPHS`, `BAV Varāhamihira`) and what an empty slot shows under the point glyph
 * (`empty = blank`, `empty = dot`, the prototype's words), each titled with the setting's row and value as the Settings
 * view shows them (no spec section: the host's developer-string check rejects `§`). `glyph: false`
 * leaves the glyph tag out (the rule line's narrowest form: the field's corner key and the prastāra's head say it).
 */
export function ruleTags(variant: string, pointGlyph: DisplaySettings['av']['pointGlyph'], glyph = true): { text: string; kind: 'variant'; title?: string }[] {
  const bav = settingWords(CALC_SETTING_CATALOGUE, 'strength.ashtakavarga.bavVariant', variant)
  const mark = settingWords(DISPLAY_SETTING_CATALOGUE, 'av.pointGlyph', pointGlyph)
  const empty = pointGlyph === 'rekha-bindu' ? 'a dot' : 'nothing'
  return [
    // a no-break space after `BAV`: the kit sets a tag's `Txt` runs as flex items, which drop a plain space at a run's
    // end (`BAVVarāhamihira`; the request to IK, IN-kakshya §12)
    { text: `BAV\u00a0${bav?.value ?? variant}`, kind: 'variant', ...(bav ? { title: `Setting in force. ${bav.item}: ${bav.value}.` } : {}) },
    ...(glyph
      ? [
          {
            text: pointGlyph === 'rekha-bindu' ? 'empty = dot' : 'empty = blank',
            kind: 'variant' as const,
            ...(mark ? { title: `Setting in force. ${mark.item}: ${mark.value}. The field draws a stroke for a point and ${empty} in an empty slot.` } : {}),
          },
        ]
      : []),
  ]
}

/** `6 points`, `1 point`, `no point`. */
export const pointsWords = (n: number): string => (n === 0 ? 'no point' : n === 1 ? '1 point' : `${n} points`)

/**
 * A cell's name (T1-05 Accessibility, the app's `points`): `Jupiter’s BAV in Aries: 6 points; slots with a point:
 * Saturn, Jupiter, …` (a slot is a kakṣyā). Under an unknown birth time the count is `undetermined` where the engine
 * lists the cell (`varies`), and every open slot may hold a point.
 */
export function cellName(av: AshtakavargaResult, g: SevenPlanetId, s: number, open: (c: AvContributor) => boolean, varies: boolean): string {
  const head = `${pointEnglish(g)}’s BAV in ${signWords(s)}: ${varies ? 'undetermined' : pointsWords(av.bav[g][s] ?? 0)}`
  const opened = KAKSHYA_ORDER.filter((c) => open(c))
  const sure = KAKSHYA_ORDER.filter((c) => !open(c) && av.prastara[g][c][s] === 1)
  if (opened.length === 0) return `${head}; ${sure.length ? `slots with a point: ${sure.map(lordWords).join(', ')}` : 'no slot with a point'}`
  return `${head}; slots that may hold a point: ${opened.map(lordWords).join(', ')}${sure.length ? `; with a point: ${sure.map(lordWords).join(', ')}` : ''}`
}

/** What the sign-band numerals are at a step, in words: `SAV`, `Sun’s raw BAV`, `Sun’s BAV after the trine reduction`. */
export const stepWords = (step: ShodStep, g: SevenPlanetId): string => (step === 'rest' ? 'SAV' : step === 'bav' ? `${lordWords(g)}’s ${SHOD_WORDS.bav} BAV` : `${lordWords(g)}’s BAV ${SHOD_WORDS[step]}`)

/**
 * A sign-band numeral in words (its title and the spoken list): `SAV 29`, `Sun’s raw BAV, 5`, `Sun’s BAV after the
 * trine reduction, 1, was 5` (`unchanged` where the step left it); `undetermined` where the engine lists the value.
 * `was` is the step before's value, or null (raw BAV, rest, or a value before that is undetermined).
 */
export function numeralWords(step: ShodStep, g: SevenPlanetId, v: number | null, was: number | null): string {
  const what = stepWords(step, g)
  if (v === null) return `${what} undetermined`
  const sep = step === 'rest' ? ' ' : ', '
  return `${what}${sep}${v}${was === null ? '' : was === v ? ', unchanged' : `, was ${was}`}`
}

/** Which values the birth time leaves undetermined, by the engine's keys (KxInput's). */
export interface Varies {
  savVaries: (s: number) => boolean
  cellVaries: (t: AvTable, g: SevenPlanetId, s: number) => boolean
}

/** A sign-band numeral of a step: its value and the step before's, each null where the engine lists it (undetermined). */
export function numeralAt(av: AshtakavargaResult, vary: Varies, step: ShodStep, g: SevenPlanetId, s: number): { v: number | null; was: number | null } {
  if (step === 'rest') return { v: vary.savVaries(s) ? null : (av.sav[s] ?? 0), was: null }
  const v = vary.cellVaries(shodTable(step), g, s) ? null : (shodRow(av, step, g)?.[s] ?? 0)
  const prev = step === 'trikona' ? 'bav' : step === 'ekadhipatya' ? 'trikona' : null
  const was = prev === null || vary.cellVaries(prev, g, s) ? null : (shodBefore(av, step, g)?.[s] ?? 0)
  return { v, was }
}

export interface SpokenOpts extends Varies {
  /** The frame in words (`frameWords`). */
  frame: string
  field: boolean
  focus: SevenPlanetId
  step: ShodStep
  open: (c: AvContributor) => boolean
  glyph: 'digit' | 'rekha-bindu'
}

/** The spoken list (Copy as text): the frame, the ring(s), the numerals' meaning, the mean, a line per sign, the checks. */
export function spokenLines(av: AshtakavargaResult, d: KxData, o: SpokenOpts): string[] {
  const lines: string[] = []
  lines.push(`${o.frame}; each sign in 8 slots of ${angleSpoken(30 / NS, TRUNCATED, { unit: 'dm' })}, one per lord in the order ${KAKSHYA_ORDER.map(lordWords).join(', ')}.`)
  lines.push(
    o.field
      ? `Field: seven rings, outer to inner ${RINGS.map((g) => pointEnglish(g)).join(', ')}; a stroke is a point from the slot’s lord${o.glyph === 'rekha-bindu' ? ', a dot none' : ''}.`
      : `Ring: ${pointEnglish(o.focus)}’s BAV, ${pointsWords(d.bavTotal[o.focus])}; a stroke is a point from the slot’s lord${o.glyph === 'rekha-bindu' ? ', a dot none' : ''}.`,
  )
  const signs = Array.from({ length: 12 }, (_, s) => numeralAt(av, o, o.step, o.focus, s))
  const open = signs.filter((x) => x.v === null).length
  const some = open === 0 ? '' : `, undetermined in ${open === 12 ? 'all 12 signs' : open === 1 ? '1 sign' : `${open} signs`} (the birth time is unknown)`
  if (o.step !== 'rest') lines.push(`Numerals and bars: ${stepWords(o.step, o.focus)}, of 8${some}.`)
  else lines.push(`Numerals and bars: SAV, of 56${some}; mean ${d.mean} (${d.savSum} over 12 signs).`)
  for (let s = 0; s < 12; s++) {
    const { v, was } = signs[s]!
    // under a reduction the ring stays the raw BAV, the prastāra's strokes: its cell is said as raw
    const raw = o.step === 'trikona' || o.step === 'ekadhipatya' ? 'raw, ' : ''
    lines.push(`${signWords(s)}: ${numeralWords(o.step, o.focus, v, was)}; ${raw}${cellName(av, o.focus, s, o.open, o.cellVaries('bav', o.focus, s))}.`)
  }
  lines.push(`Checks: ${d.checks.map(checkWords).join(' · ')}.`)
  return lines
}
