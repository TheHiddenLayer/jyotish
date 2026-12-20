/**
 * The Kakṣyā Field's data and words (INSTRUMENTS T1-05; docs/spec/redesign/IN-kakshya.md §5–§9): the slots each ring
 * marks, the checks run before anything is drawn, the Śodhana steps, the cell names and the spoken list. Everything is
 * read from the engine's `ashtakavarga` record (D24): the renderer orders, counts and words it.
 */
import { KAKSHYA_ORDER } from '@shared/astro/kakshya'
import { formatCountdown, toNumerals } from '@shared/format'
import type { AshtakavargaResult, AvContributor, ChartResult, DisplaySettings, NextKakshyaBindu, SevenPlanetId } from '@shared/types'
import { SEVEN_PLANET_IDS } from '@shared/types'
import { avMarks, type AvTable } from '../../model/ashtakavarga'
import { UNDETERMINED_TITLE } from '../../model/compare'
import { indeterminateOf } from '../../model/labels'
import { grahaShort, signShort } from '../../model/nameForms'
import { pointAbbr, pointEnglish, signName, type LabelMode } from '../../model/names'
import { CALC_SETTING_CATALOGUE, DISPLAY_SETTING_CATALOGUE, type SettingGroup } from '../../model/settingsMeta'
import { displayZone, fmtDate, msToJd, type ZoneSpec } from '../../model/time'
import { truncFixed } from '../../model/vargaView'
import { curly } from '../../shell/defaultsText'
import { LAGNA_VARIES_TITLE } from '../../shell/identity'
import { checkBav, checkKakshya, checkSav, checkState, fail, type CheckResult } from '../kit/checks'
import { angleSpoken, TRUNCATED } from '../kit/format'
import { leftOutText } from '../kit/leftOut'
import { pendingText } from '../kit/pending'
import { resolveDirection, type WheelDirection, type WheelOrientation } from '../kit/frames'
import { NS, RINGS } from './geometry'
import type { KxInput, KxNext, KxPin, KxSky } from './layout'

/** The stepper's states (IN-kakshya §5): rest (SAV), then raw BAV, after trikoṇa, after ekādhipatya. */
export const SHOD_STEPS = ['rest', 'bav', 'trikona', 'ekadhipatya'] as const
export type ShodStep = (typeof SHOD_STEPS)[number]
export const SHOD_NAME: Readonly<Record<Exclude<ShodStep, 'rest'>, string>> = { bav: 'raw BAV', trikona: 'after trikoṇa', ekadhipatya: 'after ekādhipatya' }
/**
 * The steps in Latin letters (titles, the spoken list; NORTH-STAR A11Y-008): `the Sun’s raw BAV`, then `the Sun’s BAV
 * after the trine reduction` and `… after the same-lord reduction` (`stepWords`).
 */
export const SHOD_WORDS: Readonly<Record<Exclude<ShodStep, 'rest'>, string>> = { bav: 'raw', trikona: 'after the trine reduction', ekadhipatya: 'after the same-lord reduction' }

/** The engine's table a step shows (the grid's names: `bav` raw, `trikona`, `ekadhipatya`). */
export const shodTable = (step: Exclude<ShodStep, 'rest'>): AvTable => step

/** The grid's Śodhana (raw, trikoṇa, ekādhipatya) for a step of the field's: the two controls show one state (§5). */
export const gridReduction = (step: ShodStep): 'raw' | 'trikona' | 'ekadhipatya' => (step === 'trikona' || step === 'ekadhipatya' ? step : 'raw')

/** The field's step for a choice in the grid's Śodhana: `raw` keeps raw BAV if it is shown, else rest. */
export const stepOfReduction = (r: 'raw' | 'trikona' | 'ekadhipatya', now: ShodStep): ShodStep => (r !== 'raw' ? r : now === 'bav' ? 'bav' : 'rest')

/**
 * Śodhana's reductions (IN-kakshya §5): two, trikoṇa then ekādhipatya (BPHS's aṣṭakavarga śodhana; the frozen prototype's
 * `step n of 2`). Raw BAV is their input, not a step.
 */
export const SHOD_REDUCTIONS = 2

/** A step's place among the reductions: 1 after trikoṇa, 2 after ekādhipatya; 0 raw BAV (their input); null at rest. */
export const shodStepNo = (s: ShodStep): number | null => (s === 'rest' ? null : SHOD_STEPS.indexOf(s) - 1)

/** How far through the reductions a step is, in words: `before the reductions`, `step 1 of 2`; empty at rest. */
export function shodCountWords(s: ShodStep): string {
  const no = shodStepNo(s)
  return no === null ? '' : no === 0 ? 'before the reductions' : `step ${no} of ${SHOD_REDUCTIONS}`
}

/**
 * A control title's keys (IN-kakshya §8; D29): the plain keys only while single-key shortcuts are on (off, the kit gates
 * them and they do nothing), then the keys the kit never gates (Esc); in brackets after the title, or nothing.
 */
const keyNote = (single: boolean, plain: string, esc = ''): string => {
  const k = [single ? plain : '', esc].filter(Boolean).join('; ')
  return k ? ` (${k})` : ''
}

/**
 * The mode switch's option titles (IN-kakshya §8), with G under D29: Graha, and Field in place or opened across the row
 * (where Esc closes it).
 */
export function modeTitle(v: 'graha' | 'field', holds: boolean, single: boolean): string {
  if (v === 'graha') return `One ring: the focus graha’s${keyNote(single, 'G')}`
  return holds ? `Seven rings in place${keyNote(single, 'G')}` : `Seven rings: opens the field across the row${keyNote(single, 'G', 'Esc closes')}`
}

/**
 * The stepper's title (IN-kakshya §5), in Latin letters (§8: a title cannot tag an IAST run): `Reductions: raw BAV,
 * before the reductions`, `Reductions 1 of 2: after the trine reduction`, `Reductions 2 of 2: after the same-lord
 * reduction`, each with its keys under D29; at rest what it does. While the Stamp runs (`stamping`; Śodhana is then at
 * rest) D steps the Stamp, so the title names no key and says that a press ends the Stamp (§8, §16).
 */
export function shodTitle(s: ShodStep, single: boolean, stamping = false): string {
  const what = 'Reductions: step the numerals through the focus graha’s raw BAV and its two reductions'
  if (stamping) return `${what}; a press ends the Stamp`
  if (s === 'rest') return `${what}${keyNote(single, 'D; ⇧D back')}`
  const head = s === 'bav' ? `Reductions: ${SHOD_NAME.bav}, ${shodCountWords(s)}` : `Reductions ${shodStepNo(s)} of ${SHOD_REDUCTIONS}: ${SHOD_WORDS[s]}`
  return `${head}${keyNote(single, 'D next; ⇧D back')}`
}

/**
 * The stepper's screen-reader words after its visible `Śodhana` (IN-kakshya §8), Latin letters only: `, off: the
 * numerals are the SAV`, `, raw BAV, before the reductions`, `, step 1 of 2: BAV after the trine reduction`.
 */
export function shodSr(s: ShodStep): string {
  if (s === 'rest') return ', off: the numerals are the SAV'
  return s === 'bav' ? `, ${SHOD_WORDS.bav} BAV, ${shodCountWords(s)}` : `, ${shodCountWords(s)}: BAV ${SHOD_WORDS[s]}`
}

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
 * A ring's slots as T-EQ reads them (`data-slots`): 96 characters, `1` a point, `0` none, `o` an open slot (a cell the
 * birth time moves, `open(contributor, sign)`, R-K: the field holds no noon value for it, in its drawing or its data).
 */
export const slotsText = (sl: Slots, open: (c: AvContributor, s: number) => boolean): string => Array.from(sl, (v, i) => (open(KAKSHYA_ORDER[i % NS]!, Math.floor(i / NS)) ? 'o' : v ? '1' : '0')).join('')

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
  // bphsLiteralText): the kit's check, its label the table's totals; it and the kakṣyā check (`7 × 96 kakṣyā`) are heard,
  // titled and listed in one wording, `BAV totals 48, 49, … and 39` and `7 rings of 96 slots` (IN-kakshya §7)
  const totals = SEVEN_PLANET_IDS.map((p) => String(av.expectedTotals.bav[p]))
  const bav = checkBav(av.bav, av.expectedTotals.bav)
  const kakshya = checkKakshya(RINGS.map((g) => ({ id: g, slots: slots[g].length, marks: marks[g], bav: bavTotal[g] })))
  const checks: CheckResult[] = [
    checkSav(av.sav, av.expectedTotals.sav, variant),
    { ...bav, label: `BAV ${totals.join('/')}`, text: `BAV totals ${listWords(totals)}: ${checkState(bav)}` },
    { ...kakshya, text: `${RINGS.length} rings of ${12 * NS} slots: ${checkState(kakshya)}` },
  ]
  // the engine's own verdict: a false fails closed too
  if (!av.invariantsOk) checks.push(fail('Engine', 'engine checks', 'the engine reports that its own BAV and SAV checks failed'))
  return { slots, marks, bavTotal, savSum, mean: truncFixed(savSum / 12, 1), checks }
}

/**
 * The layout's input for a chart under the display settings (IN-kakshya §2, §9): the labels in the label script, the
 * frame (Meṣa top under an unknown birth time: there is no Lagna to put east), the Lagna or, when the engine leaves it
 * open, the sign its Varies mark stands on, which slots are open (each prastāra cell by its own key, ruling C9) and
 * whose sign moves (the contributor's key, the union of its cells), which SAV and BAV values the birth time leaves
 * undetermined, each by its own key (R-K, W14: the engine's keys, `avMarks`), the numerals in force, and whether the
 * same-lord reduction counts the nodes as occupants (the setting in force).
 */
export function kxInput(chart: ChartResult, data: KxData, display: DisplaySettings, mode: LabelMode): KxInput {
  const vm = avMarks(chart)
  const lagnaOpen = indeterminateOf(chart).sign('D1', 'As')
  const unknown = chart.unknownTime !== undefined && chart.unknownTime !== null
  // the Moon's signs over the birth day, in time order (UT-5): the one contributor whose signs the engine lists
  const moonSigns = chart.unknownTime?.moonSigns.map((a) => a.value) ?? []
  const numerals = display.format.numerals
  const zone = displayZone(chart.input, chart.time, display)
  return {
    natal: natalSigns(chart),
    timeKnown: chart.input.timeKnown !== false,
    // a date in each month of a leap year at its 28th (the widest the next point's caption reserves, §14)
    dateSamples: Array.from({ length: 12 }, (_, m) => fmtDate(msToJd(Date.UTC(2028, m, 28, 12)), zone, display)),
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
    open: (g, c, s) => vm.whole || vm.prastaraCell(g, c, s),
    moves: (c) => vm.whole || vm.prastara(c),
    movingSigns: (c) => (c === 'Mo' && moonSigns.length > 1 ? moonSigns : null),
    glyph: display.av.pointGlyph,
    savBands: display.av.savBands,
    n: (s) => toNumerals(s, numerals),
    undeterminedTitle: UNDETERMINED_TITLE,
    lagnaVariesTitle: LAGNA_VARIES_TITLE,
    nodesCount: countsNodes(chart.settings),
  }
}

/** Whether the same-lord reduction counts the nodes as occupants (S §A5; the occupants setting in force). */
export const countsNodes = (settings: ChartResult['settings']): boolean => {
  const o = settings.strength.ashtakavarga.ekadhipatya.occupants
  return o === 'planetsLagnaNodes' || o === 'planetsNodes'
}

/** The words that name the nodes as occupants: the rule tag and the hub's line (W17; the compact form `nodes`). */
export const NODES_COUNT = 'nodes count'

/**
 * The title of the top-left `nodes` row and its Badge where no trace is given (IN-kakshya §15; Latin letters):
 * the card cannot name the signs the nodes decide, so the Badge stands wherever the setting counts them.
 */
export const nodesUntracedTitle = (timeKnown: boolean): string =>
  `The north and south nodes count as occupants of a pair in the same-lord reduction (the setting in force). No published chart decides it (unverified). The reduction’s branches are not given${timeKnown ? '' : ', the birth time is unknown'}, so the signs the nodes decide are not named.`
/** The spoken list's words for that row (IN-kakshya §15). */
export const NODES_UNTRACED_SAID = 'The north and south nodes count as occupants of a pair (unverified).'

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

/**
 * A contributor named in a sentence (IN-kakshya §8): its name with the article English gives it, `the Sun`, `the Moon`,
 * `the Lagna`, and `Mars`, `Mercury`, `Jupiter`, `Venus`, `Saturn` bare. A list of names keeps `lordWords`.
 */
export const theWords = (c: AvContributor): string => (c === 'Su' || c === 'Mo' || c === 'As' ? `the ${lordWords(c)}` : lordWords(c))

/** A sentence's first word with its capital (`The Sun’s ring is the outermost`). */
export const capFirst = (t: string): string => t.charAt(0).toUpperCase() + t.slice(1)

/** A sign in words: its English name. */
export const signWords = (s: number): string => signName(s, 'en')

/** The frame in words: `Sky frame, Aries at the top, anticlockwise` or `Sky frame, Lagna east, clockwise`. */
export const frameWords = (o: WheelOrientation, d: WheelDirection): string => `Sky frame, ${o === 'aries-top' ? 'Aries at the top' : 'Lagna east'}, ${d}`

/** A list in words: `a, b and c`. */
const listWords = (xs: readonly string[]): string => (xs.length < 2 ? (xs[0] ?? '') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]!}`)

/** The rule line's statement around its kakṣyā order (IN-kakshya §7). */
const ruleOrder = (order: string): string => `Kakṣyā 8 × 3°45′ in the order ${order} · ring = whose BAV · stroke = a point from the kakṣyā’s lord`

/**
 * The rule line's statement as drawn and titled (IN-kakshya §7, §8): the order's lords written as `lord` writes them,
 * the captions' and the readout's (`labels.lord`, the label mode's `grahaShort`): `Sa Ju Ma Su Ve Me Mo As` in the
 * Latin modes, the names under Devanagari labels, so the line and the captions name the lords in one script (W17).
 */
export const ruleWhat = (lord: (c: AvContributor) => string): string => ruleOrder(KAKSHYA_ORDER.map(lord).join(' '))

/**
 * The statement as a screen reader hears it (the kit's `whatSaid`; IN-kakshya §7): the lords by their English names,
 * as the spoken list says the order, in every label mode (a screen reader reads `As`, `Me` and `Ma` as words).
 */
export const RULE_SAID = ruleOrder(KAKSHYA_ORDER.map(lordWords).join(', '))

/** The card title's Devanagari gloss (T1-05 Title row), drawn where the title row has room for it (IN-kakshya §16). */
export const KX_DEVA = 'कक्ष्या'

/** What the title row leaves out where the gloss gives way (IN-kakshya §16; SCOPE C57, listed per C21). */
export const GLOSS_LEFT = 'the name in Devanagari'

/**
 * The spoken list's line for the gloss left out, the gloss with it, so the fact stays reachable in words (SCOPE C21):
 * `Not drawn for want of room: the name in Devanagari, कक्ष्या`. The card's note says the same words, or a shorter form
 * of them titled with them (`+1`, C64).
 */
export const glossLine = (): string => `${leftOutText([GLOSS_LEFT])!}, ${KX_DEVA}`

/** A setting's row and its value as the Settings catalogue words them (typographic quotes, `curly`), or null. */
export function settingWords(groups: readonly SettingGroup[], key: string, value: unknown): { item: string; value: string } | null {
  const item = groups.flatMap((g) => g.items).find((i) => i.technical.key === key)
  const label = item?.options?.find((o) => o.value === value)?.label
  return item && label !== undefined ? { item: curly(item.label), value: curly(label) } : null
}

/** A rule-line tag as the card gives it to the kit's `RuleLine` (IN-kakshya §7, §15). */
export interface ShodRuleTag {
  text: string
  short?: string
  kind: 'variant' | 'convention'
  title?: string
}

/**
 * The rule line's variant tags (T1-05 Tradition, IN-kakshya §7) in the Settings catalogue's words, never a setting's
 * code: the BAV tables in force (`BAV BPHS`, `BAV Varāhamihira`) and what an empty slot shows under the point glyph
 * (`empty = blank`, `empty = dot`, the prototype's words), each titled with the setting's row and value as the Settings
 * view shows them (no spec section: the host's developer-string check rejects `§`). Both are always given: where the
 * rule line has no room for them, the kit's ladder moves them to its title (SCOPE C72). A Śodhana step's rules (`step`,
 * `shodRuleTags`) stand between the two, so the ladder, which moves the tags from the last, moves the display's
 * convention (`empty = …`) before the reduction's rule that the drawn numerals follow (review 1 of wave 4).
 */
export function ruleTags(variant: string, pointGlyph: DisplaySettings['av']['pointGlyph'], step: readonly ShodRuleTag[] = []): ShodRuleTag[] {
  const bav = settingWords(CALC_SETTING_CATALOGUE, 'strength.ashtakavarga.bavVariant', variant)
  const mark = settingWords(DISPLAY_SETTING_CATALOGUE, 'av.pointGlyph', pointGlyph)
  const empty = pointGlyph === 'rekha-bindu' ? 'a dot' : 'nothing'
  return [
    { text: `BAV ${bav?.value ?? variant}`, kind: 'variant', ...(bav ? { title: `Setting in force. ${bav.item}: ${bav.value}.` } : {}) },
    ...step,
    {
      text: pointGlyph === 'rekha-bindu' ? 'empty = dot' : 'empty = blank',
      kind: 'variant',
      ...(mark ? { title: `Setting in force. ${mark.item}: ${mark.value}. The field draws a stroke for a point and ${empty} in an empty slot.` } : {}),
    },
  ]
}

/** `6 points`, `1 point`, `no point`. */
export const pointsWords = (n: number): string => (n === 0 ? 'no point' : n === 1 ? '1 point' : `${n} points`)

/**
 * A cell's name (T1-05 Accessibility, the app's `points`): `Jupiter’s BAV in Aries: 6 points; slots with a point:
 * Saturn, Jupiter, …` (a slot is a kakṣyā). Under an unknown birth time the count is `undetermined` where the engine
 * lists the cell (`varies`), and every open slot (`open(g, c, s)`, its prastāra cell listed) may hold a point. `reduced`:
 * the sign band shows a reduced row (after trikoṇa or ekādhipatya), so the cell, whose strokes are the raw prastāra, is
 * named `Jupiter’s raw BAV in Aries` (IN-kakshya §5). The hit target adds `; selected` to the cells of the tab's
 * selected graha (`CELL_SELECTED`, §8). `lead`: the name starts a sentence, so `The Sun’s` takes its capital; within
 * one (the spoken list joins a sign's cells with `; `) it is `the Sun’s`.
 */
export function cellName(av: AshtakavargaResult, g: SevenPlanetId, s: number, open: (g: SevenPlanetId, c: AvContributor, s: number) => boolean, varies: boolean, reduced = false, lead = true): string {
  const who = lead ? capFirst(theWords(g)) : theWords(g)
  const head = `${who}’s ${reduced ? 'raw BAV' : 'BAV'} in ${signWords(s)}: ${varies ? 'undetermined' : pointsWords(av.bav[g][s] ?? 0)}`
  const opened = KAKSHYA_ORDER.filter((c) => open(g, c, s))
  const sure = KAKSHYA_ORDER.filter((c) => !open(g, c, s) && av.prastara[g][c][s] === 1)
  if (opened.length === 0) return `${head}; ${sure.length ? `slots with a point: ${sure.map(lordWords).join(', ')}` : 'no slot with a point'}`
  return `${head}; slots that may hold a point: ${opened.map(lordWords).join(', ')}${sure.length ? `; with a point: ${sure.map(lordWords).join(', ')}` : ''}`
}

/**
 * What a cell's name ends with while its graha is the tab's selection (IN-kakshya §8): the cell only selects, so it is
 * named, not `aria-pressed` (a toggle that would never release).
 */
export const CELL_SELECTED = '; selected'

/** What the sign-band numerals are at a step, in words: `SAV`, `the Sun’s raw BAV`, `Jupiter’s BAV after the trine reduction`. */
export const stepWords = (step: ShodStep, g: SevenPlanetId): string => (step === 'rest' ? 'SAV' : step === 'bav' ? `${theWords(g)}’s ${SHOD_WORDS.bav} BAV` : `${theWords(g)}’s BAV ${SHOD_WORDS[step]}`)

/**
 * A sign-band numeral in words (its title and the spoken list): `SAV 29`, `the Sun’s raw BAV, 5`, `the Sun’s BAV after
 * the trine reduction, 1, was 5` (`unchanged` where the step left it); `undetermined` in the value's place, after the
 * same separator, where the engine lists the value (`SAV undetermined`, `the Sun’s BAV after the trine reduction,
 * undetermined`).
 * `was` is the step before's value, or null (raw BAV, rest, or a value before that is undetermined).
 */
export function numeralWords(step: ShodStep, g: SevenPlanetId, v: number | null, was: number | null, why: string | null = null): string {
  const what = stepWords(step, g)
  const sep = step === 'rest' ? ' ' : ', '
  if (v === null) return `${what}${sep}undetermined, varies with birth time`
  return `${what}${sep}${v}${was === null ? '' : was === v ? ', unchanged' : `, was ${was}`}${why === null ? '' : `: ${why}`}`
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
  /** Whether a slot is open (KxInput's `open`, per prastāra cell). */
  open: (g: SevenPlanetId, c: AvContributor, s: number) => boolean
  glyph: 'digit' | 'rekha-bindu'
  /**
   * The keys the field answers now (`keysWords`): Field in place or opened across the row, Śodhana and the Stamp offered
   * or not, and whether single-key shortcuts are on (`display.ui.singleKeyShortcuts`; D29: off, G and D do nothing).
   */
  keys: { holds: boolean; shod: boolean; stamp?: boolean; single: boolean }
  /** Lines said after the keys: the transits, the next point, Śodhana's account, the Stamp's step (§14–§16). */
  extra?: readonly string[]
}

/**
 * The field's keys in words (the spoken list's third line; IN-kakshya §8): the arrows in their orders (↑/↓ go through
 * the rings outer to inner, in Graha as a preview of that graha's ring), Enter and Space, G as it acts at this size, D
 * and ⇧D where Śodhana is offered, Esc. With single-key shortcuts off (D29) G and D do nothing, so the controls that do
 * their work are named instead. Latin letters only, as every spoken line.
 */
export function keysWords(field: boolean, k: SpokenOpts['keys']): string {
  const rings = RINGS.map((g) => pointEnglish(g)).join(', ')
  const upDown = field ? 'up and down move ring by ring' : 'up and down show another graha’s ring in place of the focus graha’s'
  const g = k.single
    ? k.holds
      ? 'G switches between Graha and Field'
      : 'G opens the seven rings across the row, G or Escape closes them'
    : k.holds
      ? 'the Graha and Field switch changes the mode'
      : 'Field in the mode switch opens the seven rings across the row, Escape closes them'
  const d = k.shod ? (k.single ? '; D steps the numerals through the reductions, Shift D back' : '; the stepper after the mode switch steps the numerals through the reductions') : ''
  const stamp = k.stamp && !field ? `; the Stamp button builds the ring contributor by contributor, ${k.single ? 'then D steps it, Shift D back' : 'a step a press of its button'}, and Escape ends it` : ''
  const back = field ? '' : '; Escape goes back to the focus graha’s ring'
  return `Keys: left and right arrows move sign by sign in sky order; ${upDown}, up outward and down inward (${rings}); Enter or Space selects the ring’s graha; ${g}${d}${stamp}${back}.`
}

/**
 * The spoken list (Copy as text): the frame, the ring(s), the keys, the numerals' meaning, the mean, a line per sign,
 * the checks. A sign's line says its numeral, then the cell of every ring drawn: the focus graha's in Graha, all seven
 * outer to inner in Field (the text form holds what the drawing shows, T-EQ).
 */
export function spokenLines(av: AshtakavargaResult, d: KxData, o: SpokenOpts): string[] {
  const lines: string[] = []
  lines.push(`${o.frame}; each sign in 8 slots of ${angleSpoken(30 / NS, TRUNCATED, { unit: 'dm' })}, one per lord in the order ${KAKSHYA_ORDER.map(lordWords).join(', ')}.`)
  lines.push(
    o.field
      ? `Field: seven rings, outer to inner ${RINGS.map((g) => `${pointEnglish(g)} (${pointsWords(d.bavTotal[g])})`).join(', ')}; a stroke is a point from the slot’s lord${o.glyph === 'rekha-bindu' ? ', a dot none' : ''}.`
      : `Ring: ${theWords(o.focus)}’s BAV, ${pointsWords(d.bavTotal[o.focus])}; a stroke is a point from the slot’s lord${o.glyph === 'rekha-bindu' ? ', a dot none' : ''}.`,
  )
  lines.push(keysWords(o.field, o.keys))
  lines.push(...(o.extra ?? []))
  const signs = Array.from({ length: 12 }, (_, s) => numeralAt(av, o, o.step, o.focus, s))
  const open = signs.filter((x) => x.v === null).length
  const some = open === 0 ? '' : `, undetermined in ${open === 12 ? 'all 12 signs' : open === 1 ? '1 sign' : `${open} signs`} (the birth time is unknown)`
  if (o.step !== 'rest') lines.push(`Numerals and bars: ${stepWords(o.step, o.focus)}, of 8${some}.`)
  else lines.push(`Numerals and bars: SAV, of 56${some}; mean ${d.mean} (${d.savSum} over 12 signs).`)
  const rings = o.field ? RINGS : [o.focus]
  // under a reduction the rings stay the raw BAV, the prastāra's strokes: each cell is said as raw, as its target names it
  const reduced = o.step === 'trikona' || o.step === 'ekadhipatya'
  for (let s = 0; s < 12; s++) {
    const { v, was } = signs[s]!
    const cells = rings.map((g) => cellName(av, g, s, o.open, o.cellVaries('bav', g, s), reduced, false)).join('; ')
    lines.push(`${signWords(s)}: ${numeralWords(o.step, o.focus, v, was)}; ${cells}.`)
  }
  lines.push(`Checks: ${d.checks.map((c) => c.text).join(' · ')}.`)
  return lines
}

// ---------------------------------------------------------------------------------------------- the śodhana trace (AV2)
//
// The engine's branch ids worded (IR-AV §3.2, §3.3, §7: the renderer formats the ids and numbers and decides nothing,
// D24). An id the engine adds later reads as itself until it is worded here.

/** Trikoṇa's branches (IR-AV §3.2): every sign of a trine carries its trine's. */
const TRIKONA_WORDS: Readonly<Record<string, string>> = {
  twoZerosToZero: 'two zeros in the trine, the third made 0',
  twoZerosKept: 'two zeros in the trine, kept',
  zero: 'a zero in the trine, kept',
  allEqual: 'all three equal, made 0',
  subtractSmallest: 'the trine’s least subtracted',
}
/** Ekādhipatya's branches (IR-AV §3.3). */
const EKADHIPATYA_WORDS: Readonly<Record<string, string>> = {
  oneLord: 'one lord, never reduced',
  zero: 'a zero in the pair, kept',
  bothOccupied: 'both occupied, kept',
  bothEmptyEqual: 'both empty and equal, made 0',
  bothEmptyUnequal: 'both empty, the greater made the smaller',
  occupiedKept: 'occupied, kept',
  emptySmaller: 'empty and smaller, made 0',
  emptyEqualToZero: 'equal with one occupied, the empty made 0 (a convention)',
  emptyEqualKept: 'equal with one occupied, kept',
  emptyGreaterMadeEqual: 'empty and greater, made equal',
  emptyGreaterReduced: 'empty and greater, the occupied one’s subtracted',
}
/** The branches that reduce a trine (IR-AV §3.2: each changes all three of its signs' numbers, or the third). */
const TRIKONA_REDUCES: ReadonlySet<string> = new Set(['twoZerosToZero', 'allEqual', 'subtractSmallest'])
/** The convention branch (S §A5; T1-05: the outlined `conv` chip). */
export const CONV_BRANCH = 'emptyEqualToZero'

type TraceRecord = NonNullable<AshtakavargaResult['shodhanaTrace']>[string][number]

/** A reduction step's record of a sign for a graha (the engine's trace), or null (no trace: unknown time, the preview). */
export function traceAt(av: AshtakavargaResult, step: ShodStep, g: SevenPlanetId, s: number): TraceRecord | null {
  if (step !== 'trikona' && step !== 'ekadhipatya') return null
  return av.shodhanaTrace?.[g]?.find((r) => r.sign === s) ?? null
}

/**
 * The nodes counted as occupants, in English (Latin letters, IN-kakshya §8: a title cannot tag the IAST `Rāhu`, and the
 * host's spelling check rejects the ASCII `Rahu`): `the north node counted as an occupant`, `both nodes counted as
 * occupants`.
 */
const NODE_WORDS: Readonly<Record<'Ra' | 'Ke', string>> = { Ra: 'the north node', Ke: 'the south node' }
const nodesCounted = (ns: readonly ('Ra' | 'Ke')[]): string => (ns.length === 1 ? `${NODE_WORDS[ns[0]!]} counted as an occupant` : `${listWords(ns.map((n) => NODE_WORDS[n]))} counted as occupants`)

/**
 * Why a reduced numeral is what it is (its title after the value; Latin letters): the branch in words, and where the
 * nodes as occupants change the pair, the result without them (`unverified`, IR-AV §3.4). Null where there is no trace.
 */
export function shodWhy(av: AshtakavargaResult, step: ShodStep, g: SevenPlanetId, s: number): string | null {
  const r = traceAt(av, step, g, s)
  if (!r) return null
  if (step === 'trikona') return TRIKONA_WORDS[r.trikona.branch] ?? r.trikona.branch
  const e = r.ekadhipatya
  const why = EKADHIPATYA_WORDS[e.branch] ?? e.branch
  if (!e.nodes) return why
  return `${why}; ${nodesCounted(e.nodes.counted)} (unverified): without ${e.nodes.counted.length === 1 ? 'it' : 'them'}, ${e.nodes.after}, ${EKADHIPATYA_WORDS[e.nodes.branch] ?? e.nodes.branch}`
}

/** A sign's change in a step: its abbreviation's sign, before and after, whether by the convention. */
export interface TraceChange {
  s: number
  before: number
  after: number
  conv: boolean
}

/** What a reduction step did to a graha's row (the hub's Śodhana readout; IN-kakshya §15). Null where there is no trace. */
export interface TraceSummary {
  step: 'trikona' | 'ekadhipatya'
  /** The row's total after the step. */
  total: number
  /** Trikoṇa: trines reduced and kept (four in all). */
  trines: { reduced: number; kept: number } | null
  /** The signs whose number the step changed, in sign order. */
  changed: TraceChange[]
  /** The nodes counted as occupants where that changes a pair (ekādhipatya). */
  nodes: ('Ra' | 'Ke')[]
  /** The whole account in words, sign by sign (every line's title, the spoken list). */
  words: string
}

export function traceSummary(av: AshtakavargaResult, step: ShodStep, g: SevenPlanetId): TraceSummary | null {
  if (step !== 'trikona' && step !== 'ekadhipatya') return null
  const recs = av.shodhanaTrace?.[g]
  if (!recs || recs.length !== 12) return null
  const part = (r: TraceRecord): { branch: string; before: number; after: number } => (step === 'trikona' ? r.trikona : r.ekadhipatya)
  const changed = recs.filter((r) => part(r).after !== part(r).before).map((r) => ({ s: r.sign, before: part(r).before, after: part(r).after, conv: part(r).branch === CONV_BRANCH }))
  const reducing = recs.filter((r) => TRIKONA_REDUCES.has(r.trikona.branch)).length
  const nodes = (['Ra', 'Ke'] as const).filter((n) => recs.some((r) => r.ekadhipatya.nodes?.counted.includes(n)))
  const head = `${capFirst(theWords(g))}’s BAV ${SHOD_WORDS[step]}`
  const signs = recs.map((r) => `${signWords(r.sign)} ${part(r).before} to ${part(r).after}, ${shodWhy(av, step, g, r.sign)}`)
  return {
    step,
    total: recs.reduce((a, r) => a + part(r).after, 0),
    // every sign of a trine carries its trine's branch (IR-AV §3.2), so the reducing records are three to a trine
    trines: step === 'trikona' ? { reduced: reducing / 3, kept: 4 - reducing / 3 } : null,
    changed,
    nodes: step === 'ekadhipatya' ? [...nodes] : [],
    words: `${head}: ${signs.join('; ')}.`,
  }
}

/**
 * Śodhana's rule tags at a reduction step (T1-05 Rule line; IN-kakshya §15), in short form, each the setting's row and
 * value as the Settings view shows them. After trikoṇa, the one rule trikoṇa reads (two zeros): a trine is reduced on
 * its three counts alone, so no occupancy rule and no node choice stands beside its figures. After ekādhipatya, the
 * three rules (its figures follow the trikoṇa row), on a rule line under 656 px as one tag `Śodhana rules (3)` (short
 * `rules (3)`), each rule in its title; and the nodes as occupants (S §A5), where the setting counts them, `nodes
 * count`, a setting tag whose title says the choice is unverified, in the words of the hub's line (W17). It is no
 * Unverified Badge: the ladder keeps a Badge drawn while it moves the other tags, so on a short rung it stood after the
 * kakṣyā statement (SCOPE C102). The Badge stands beside the words `nodes count`: in the hub where the nodes change a
 * pair (layout `shodHub`), and in the top-left rows where no trace is given (layout `tlRows`).
 */
export function shodRuleTags(settings: ChartResult['settings'], step: 'trikona' | 'ekadhipatya', wide: boolean): ShodRuleTag[] {
  const a = settings.strength.ashtakavarga
  const titled = (key: string, value: string, words: string): string => {
    const w = settingWords(CALC_SETTING_CATALOGUE, key, value)
    return w ? `Setting in force. ${w.item}: ${w.value}. ${words}` : `Setting in force. ${words}`
  }
  const rules = [
    { text: a.trikona.twoZerosRule === 'zeroThird' ? 'two zeros: third made 0' : 'two zeros: no change', kind: 'variant' as const, title: titled('strength.ashtakavarga.trikona.twoZerosRule', a.trikona.twoZerosRule, 'In the trine reduction, a trine with two zeros.') },
    { text: a.ekadhipatya.emptyGreaterRule === 'makeEqual' ? 'empty greater: make equal' : 'empty greater: subtract', kind: 'variant' as const, title: titled('strength.ashtakavarga.ekadhipatya.emptyGreaterRule', a.ekadhipatya.emptyGreaterRule, 'In the same-lord reduction, the empty sign of a pair greater.') },
    {
      text: a.ekadhipatya.equalOneOccupied === 'emptyToZero' ? 'equal, one occupied: empty made 0' : 'equal, one occupied: no change',
      kind: a.ekadhipatya.equalOneOccupied === 'emptyToZero' ? ('convention' as const) : ('variant' as const),
      title: titled('strength.ashtakavarga.ekadhipatya.equalOneOccupied', a.ekadhipatya.equalOneOccupied, 'In the same-lord reduction, a pair equal with one sign occupied.'),
    },
  ]
  if (step === 'trikona') return [rules[0]!]
  const out: ShodRuleTag[] = wide
    ? rules
    : [{ text: `Śodhana rules (${rules.length})`, short: `rules (${rules.length})`, kind: 'variant', title: rules.map((r) => `${r.text}: ${r.title}`).join('\n') }]
  if (countsNodes(settings)) out.push({ text: NODES_COUNT, kind: 'variant', title: titled('strength.ashtakavarga.ekadhipatya.occupants', a.ekadhipatya.occupants, 'The north and south nodes count as occupants of a pair. No published chart decides it (unverified).') })
  return out
}

// ---------------------------------------------------------------------------------------------- transit pins, next point

/** A pin's point in words: `a point`, `no point`, or open (`may hold a point`, the birth time unknown). */
export const pointWords = (point: 0 | 1 | null): string => (point === null ? 'may hold a point' : point ? 'a point' : 'no point')

/**
 * A transit pin in words (its title and the spoken list; T1-05 Accessibility in Latin letters, A11Y-008): `Transit
 * Jupiter in Leo, in Saturn’s slot: no point`, `Transit Sun in Scorpio, in the Moon’s slot: a point`. `lead`: the words
 * start a sentence (a title); within one (the spoken list's `At the view instant: transit Sun in …; transit Moon in …`,
 * a cell's name followed by its pin) they are `transit Sun in …`.
 */
export function pinWords(p: { g: SevenPlanetId; sign: number; lord: AvContributor; point: 0 | 1 | null }, lead = true): string {
  return `${lead ? 'Transit' : 'transit'} ${lordWords(p.g)} in ${signWords(p.sign)}, in ${theWords(p.lord)}’s slot: ${pointWords(p.point)}`
}

// ---------------------------------------------------------------------------------------------- the Stamp (AV3)

/** The Stamp's phases per contributor (R6 as ratified: user-advanced steps of at most 480 ms each). */
export const STAMP_PHASES = ['appear', 'rotate', 'drop'] as const
export type StampPhase = (typeof STAMP_PHASES)[number]
/** The Stamp's steps: the eight contributors in kakṣyā order, three phases each. */
export const STAMP_STEPS = KAKSHYA_ORDER.length * STAMP_PHASES.length

/** A Stamp step (0…23) as its contributor's index in kakṣyā order and its phase. */
export const stampAt = (i: number): { c: number; ph: StampPhase } => ({ c: Math.floor(i / STAMP_PHASES.length), ph: STAMP_PHASES[i % STAMP_PHASES.length]! })

/** The next or previous Stamp step; null leaves the Stamp (after the last step, or back from the first). */
export function stepStamp(i: number | null, by: 1 | -1): number | null {
  const j = i === null ? (by > 0 ? 0 : null) : i + by
  return j === null || j < 0 || j >= STAMP_STEPS ? null : j
}

/** The contributors' signs the Stamp turns their houses to: the chart's D1 signs, the Lagna's for `As` (IR-AV §4). */
export type NatalSigns = Readonly<Record<AvContributor, number>>

export function natalSigns(chart: Pick<ChartResult, 'bodies' | 'lagna'>): NatalSigns {
  return { Sa: chart.bodies.Sa.sign, Ju: chart.bodies.Ju.sign, Ma: chart.bodies.Ma.sign, Su: chart.bodies.Su.sign, Ve: chart.bodies.Ve.sign, Me: chart.bodies.Me.sign, Mo: chart.bodies.Mo.sign, As: chart.lagna.sign }
}

/**
 * The signs the Stamp drops a contributor's points into: its prastāra column's (IN-kakshya §16; D24), and every sign
 * whose cell is open (`open(s)`, the cell listed: ruling C9), where it drops an open stroke.
 */
export function stampDrops(av: AshtakavargaResult, g: SevenPlanetId, c: AvContributor, open: (s: number) => boolean): number[] {
  return Array.from({ length: 12 }, (_, s) => s).filter((s) => open(s) || av.prastara[g][c][s] === 1)
}

/** Points the Stamp has dropped on a graha's ring after step i (the contributors through the one dropping). */
export function stampSoFar(av: AshtakavargaResult, g: SevenPlanetId, i: number): number {
  const { c, ph } = stampAt(i)
  const done = KAKSHYA_ORDER.slice(0, ph === 'drop' ? c + 1 : c)
  return done.reduce((a, x) => a + (av.bavOffsets?.table[g]?.[x]?.length ?? 0), 0)
}

/**
 * A contributor whose sign moves, in words (the Stamp's step words past its appearing and its hub's `varies` title,
 * IN-kakshya §16): its signs over the day where the engine lists them (`signs`, in time order: `(Aquarius, then
 * Pisces)`); never turned, the signs of its houses that give the graha a point change with it (`the signs of its houses
 * 3, 6, 10 and 11, which give the Sun a point, change with it`: the ring draws no house numeral, since the houses fall
 * in signs but the birth time decides which), and its slots stay open where that changes the point (the cells the
 * engine lists). Every BAV table in force gives each graha points from each contributor in three houses or more.
 */
export const movesWords = (av: AshtakavargaResult, g: SevenPlanetId, c: AvContributor, signs: readonly number[] | null): string =>
  `${theWords(c)}’s sign changes over the birth day${signs === null ? '' : ` (${signs.map(signWords).join(', then ')})`}, so the signs of its houses ${listWords((av.bavOffsets?.table[g]?.[c] ?? []).map(String))}, which give ${theWords(g)} a point, change with it, and its slots stay open where that changes the point`

/**
 * A Stamp step in words (the stepper's title and the announcement; Latin letters): `Stamp, step 2 of 24: Saturn’s
 * houses turned to Libra`. A contributor whose sign moves (`moves`, the birth time unknown) is never turned
 * (`movesWords`, its signs `movingSigns`).
 */
export function stampWords(av: AshtakavargaResult, g: SevenPlanetId, i: number, natal: NatalSigns, moves: (c: AvContributor) => boolean, movingSigns: (c: AvContributor) => readonly number[] | null): string {
  const { c, ph } = stampAt(i)
  const C = KAKSHYA_ORDER[c]!
  const houses = av.bavOffsets?.table[g]?.[C] ?? []
  const head = `Stamp, step ${i + 1} of ${STAMP_STEPS}`
  if (ph === 'appear') return `${head}: the houses from ${theWords(C)} that give ${theWords(g)} a point, ${houses.length ? houses.join(', ') : 'none'}`
  if (moves(C)) return `${head}: ${movesWords(av, g, C, movingSigns(C))}`
  if (ph === 'rotate') return `${head}: ${theWords(C)}’s houses turned to its sign, ${signWords(natal[C])}`
  return `${head}: ${pointsWords(houses.length)} dropped into ${theWords(C)}’s slots, ${stampSoFar(av, g, i)} of ${av.expectedTotals.bav[g]} so far`
}

/**
 * A countdown in words (the spoken list and Copy as text, IN-kakshya §8: measures in words, never the drawn
 * abbreviations, which a screen reader reads as letters): shared/format's `formatCountdown` text in Latin digits,
 * `in 8 d`, `in 13h 42m`, `in 49m`, `in <1m` (or `… ago`), said `in 8 days`, `in 13 hours 42 minutes`, `in 49
 * minutes`, `in under a minute`.
 */
export function countdownWords(text: string): string {
  const unit = (v: string, one: string): string => `${Number(v)} ${one}${Number(v) === 1 ? '' : 's'}`
  return text
    .replace('<1m', 'under a minute')
    .replace(/(\d+) d\b/, (_, v: string) => unit(v, 'day'))
    .replace(/(\d+)h (\d+)m/, (_, h: string, m: string) => `${unit(h, 'hour')} ${unit(m, 'minute')}`)
    .replace(/(\d+)m\b/, (_, m: string) => unit(m, 'minute'))
}

/**
 * The bottom-right row's next point (IN-kakshya §14) from AV1's answer and the pins at the instant t: `unknown` under an
 * unknown birth time (AV1 is not asked); pending until both have landed, since its verb (`enters` or `re-enters`) reads
 * the graha's slot from the pins (R-R: a row lands with the last request it reads; layers review 3 found it landing
 * with AV1 alone, `enters` turning to `re-enters` when the pins came); failed where either failed.
 */
export function nextRow(o: { timeKnown: boolean; nx: NextKakshyaBindu | null; nxFailed: boolean; pins: Partial<Record<SevenPlanetId, KxPin>> | null; pinsFailed: boolean; g: SevenPlanetId; t: number; zone: ZoneSpec; display: DisplaySettings }): KxNext {
  if (!o.timeKnown) return { kind: 'unknown' }
  if (o.nxFailed || o.pinsFailed) return { kind: 'failed' }
  if (!o.nx || !o.pins) return { kind: 'pending' }
  if (!o.nx.next) return { kind: 'none', end: fmtDate(o.nx.searchEnd, o.zone, o.display) }
  const n = o.nx.next
  const cd = formatCountdown(o.t, n.jdUt, o.zone, { numerals: o.display.format.numerals })
  const cur = o.pins[o.g]
  return {
    kind: 'at',
    g: o.g,
    sign: n.sign,
    index: n.slot,
    lord: n.lord as AvContributor,
    back: n.motion === 'retrograde',
    date: fmtDate(n.jdUt, o.zone, o.display),
    countdown: cd.text,
    said: countdownWords(formatCountdown(o.t, n.jdUt, o.zone).text),
    exact: cd.exact,
    same: cur !== undefined && cur.sign === n.sign && cur.index === n.slot,
  }
}

/**
 * The layers' spoken lines (the spoken list's `extra`; IN-kakshya §14–§16; Latin letters, A11Y-008), said as the drawing
 * shows them: the Stamp's step while it runs, else the transits at the view instant (in Field every ring's); the next
 * point (the side the slot is entered from, never the vakra state: IR-AV §2.2); Śodhana's account while a reduction is
 * shown, or that its branches are not given, and then, after ekādhipatya where the setting counts the nodes, that they
 * count, unverified (the top-left row's Badge, IN-kakshya §15).
 */
export function skyWords(o: { av: AshtakavargaResult; sky: KxSky; stamp: number | null; drawn: SevenPlanetId; field: boolean; step: ShodStep; natal: NatalSigns; moves: (c: AvContributor) => boolean; movingSigns: (c: AvContributor) => readonly number[] | null; timeKnown: boolean; nodesCount: boolean }): string[] {
  const { av, sky, stamp, drawn } = o
  const out: string[] = []
  if (stamp !== null) out.push(`${stampWords(av, drawn, stamp, o.natal, o.moves, o.movingSigns)}.`)
  else if (sky.status !== 'done') out.push(`${sky.status === 'pending' ? pendingText('Transits') : 'Transits: could not be computed'}.`)
  else {
    const rings = o.field ? RINGS : [drawn]
    out.push(`At the view instant: ${rings.flatMap((g) => (sky.pins[g] ? [pinWords(sky.pins[g], false)] : [])).join('; ')}.`)
  }
  const nx = sky.next
  const who = capFirst(theWords(drawn))
  if (stamp === null)
    out.push(
      nx.kind === 'unknown'
        ? 'Next point: not asked, the birth time is unknown.'
        : nx.kind === 'pending'
          ? `${pendingText(`${who}’s next point`)}.`
          : nx.kind === 'failed'
            ? `${who}’s next point could not be computed.`
            : nx.kind === 'none'
              ? `${who}’s next point: none before ${nx.end}, the ephemeris’s end.`
              : `${who}’s next point: ${nx.date} (${nx.said}), ${nx.same ? 're-entering' : 'entering'} ${theWords(nx.lord)}’s slot of ${signWords(nx.sign)}${nx.back ? ', from the slot’s later end' : ''}.`,
    )
  const tr = stamp === null ? traceSummary(av, o.step, drawn) : null
  if (tr) out.push(tr.words)
  else if ((o.step === 'trikona' || o.step === 'ekadhipatya') && !av.shodhanaTrace) {
    out.push(`Reduction branches: not given${o.timeKnown ? '' : ', the birth time is unknown'}.`)
    if (o.step === 'ekadhipatya' && o.nodesCount) out.push(NODES_UNTRACED_SAID)
  }
  return out
}

/**
 * The Stamp button's title (IN-kakshya §16): in Field that it runs in Graha; else what it does at rest, the step it is
 * on while it runs; each with its keys under D29 (§8).
 */
export function stampTitle(field: boolean, words: string | null, single: boolean): string {
  if (field) return `Stamp: in Graha${keyNote(single, 'G')}`
  return words === null ? `Stamp: build the ring from its eight contributors, one step at a time${keyNote(single, 'then D next, ⇧D back', 'Esc ends')}` : `${words}${keyNote(single, 'D next; ⇧D back', 'Esc ends')}`
}
