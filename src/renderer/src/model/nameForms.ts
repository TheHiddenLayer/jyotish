/**
 * How the U6 views (Aṣṭakavarga, Strength, Jaimini; docs/spec/redesign/U6.md §4b) write a graha or a sign: one rule
 * for the three, so they cannot drift apart again (W2 QA: Jaimini wrote "शनि" while Strength wrote "श शनि" on the same
 * chart in the same mode). Pure lookups in `model/names.ts` (D24: no astrology).
 *
 * In Devanagari (Devanagari labels in the Devanagari script, `namesOnly`) a view writes each graha and sign by its
 * name, never its short form beside the name: the shared short forms make कर्क and कन्या their own abbreviation and
 * cut others mid-word (वृश्चि, मक), so "श शनि", "मक मकर" and "कर्क कर्क" repeat or truncate the name (QA rounds 2
 * and 3). The short form is the charts' form; it stays in the tooltip ("Śani · Saturn · श in the charts"). The Latin
 * label modes write the abbreviation, and the name after it where the row has room ("Sa Śani").
 */
import type { DisplaySettings, PointId } from '@shared/types'
import { pointAbbr, pointGloss, pointName, signAbbr, signName, signNameFull, type LabelMode } from './names'

type Labels = Pick<DisplaySettings, 'labels'>

/** Devanagari names with Devanagari short forms: each graha and sign is written once, by its name. */
export function namesOnly(mode: LabelMode, d: Labels): boolean {
  return mode === 'hi' && d.labels.script === 'hi'
}

/** A graha's name in the label mode, in its primary form ("Guru", not "Guru (Bṛhaspati)"): one language per row. */
export const grahaName = (p: PointId, mode: LabelMode): string => pointName(p, mode).replace(/\s*\([^)]*\)$/, '')

/**
 * The graha's other forms, for a tooltip: the full IAST name (with its alias) and its English gloss where it has one
 * (`pointGloss`). Rāhu and Ketu have none, so their tooltip never repeats the name ("Rāhu · Rāhu", "Ketu · Ketu").
 */
export function grahaTitle(p: PointId, mode: LabelMode): string {
  const gloss = pointGloss(p)
  return mode === 'en' || gloss === null ? pointName(p, 'iast') : `${pointName(p, 'iast')} · ${gloss}`
}

/** The same for a sign: "Karka (Karkaṭa)" under an English label, "Karka (Karkaṭa) · Cancer" otherwise. */
export const signTitle = (s: number, mode: LabelMode): string => (mode === 'en' ? signNameFull(s, 'iast') : `${signNameFull(s, 'iast')} · ${signName(s, 'en')}`)

/**
 * The tooltip's mention of the short form the charts use, for a name written alone (`shown`): "Śani · Saturn · श in the
 * charts". Where the short form is the name itself (कर्क, कन्या) there is nothing to add: "Karka (Karkaṭa) · Cancer",
 * not "… · कर्क in the charts" under a label that reads कर्क.
 */
export const chartsForm = (title: string, ab: string, shown: string): string => (ab === shown ? title : `${title} · ${ab} in the charts`)

/** A graha where the Latin modes write its abbreviation alone ("Sa"); under `namesOnly` its name ("शनि"). */
export function grahaShort(p: PointId, mode: LabelMode, d: Labels): string {
  return namesOnly(mode, d) ? grahaName(p, mode) : pointAbbr(p, d)
}

/** The tooltip of a graha label: its other forms, and the charts' short form when the label is the name alone. */
export function grahaTip(p: PointId, mode: LabelMode, d: Labels): string {
  return namesOnly(mode, d) ? chartsForm(grahaTitle(p, mode), pointAbbr(p, d), grahaName(p, mode)) : grahaTitle(p, mode)
}

/** A sign where the Latin modes write its abbreviation alone ("Sc"); under `namesOnly` its name ("वृश्चिक"). */
export function signShort(s: number, mode: LabelMode, d: Labels): string {
  return namesOnly(mode, d) ? signName(s, mode) : signAbbr(s, d.labels.script)
}

/** The tooltip of a sign label, as `grahaTip`. */
export function signTip(s: number, mode: LabelMode, d: Labels): string {
  return namesOnly(mode, d) ? chartsForm(signTitle(s, mode), signAbbr(s, d.labels.script), signName(s, mode)) : signTitle(s, mode)
}

/**
 * The tooltip of a sign written `signShort` (the Aṣṭakavarga grid's and prastāra's column heads, Strength's bhāva rows).
 * An abbreviation ("Sc") is spelled out in both forms, the label mode's first: "Scorpio · Vṛścika" in English,
 * "Vṛścika · Scorpio" in IAST, as a graha's (`grahaTitle`), and the Devanagari name first where Devanagari labels take
 * Latin abbreviations ("वृश्चिक · Vṛścika · Scorpio"). A Devanagari name ("वृश्चिक") gets `signTip`: its other forms and
 * the charts' short form ("Vṛścika · Scorpio · वृश्चि in the charts"; nothing more for कर्क, its own short form). Across
 * a row of twelve heads the names are whole (कर्क, कन्या beside वृश्चिक, मकर: U6 QA), and every name fits the 30 px
 * compact column (widest वृश्चिक; the AV e2e measures it).
 */
export function signHeadTip(s: number, mode: LabelMode, d: Labels): string {
  if (namesOnly(mode, d)) return signTip(s, mode, d)
  if (mode === 'en') return `${signName(s, 'en')} · ${signNameFull(s, 'iast')}`
  return mode === 'hi' ? `${signName(s, 'hi')} · ${signTitle(s, mode)}` : signTitle(s, mode)
}

/**
 * A sign column head's whole tooltip: where the column stands, then the sign (`signHeadTip`). By house (`house`: its
 * number as the view writes it), "House 1 (Lagna): Vṛścika · Scorpio"; by sign, "Lagna: Vṛścika · Scorpio" on the
 * Lagna's column, else the sign alone. The Lagna is named before the sign, so it never reads as part of the charts'
 * short form ("… वृश्चि in the charts (Lagna)"). On an unknown birth time (`lagnaVaries`: the engine leaves the Lagna
 * open, UT-7.2) the Lagna is named as the chart legend names it, "Lagna (time unknown)" (chartSymbols
 * `chartLegendKeys`): "Lagna (time unknown): Vṛścika · Scorpio", by house "House 1 (Lagna, time unknown): …".
 */
export function signHeadTitle(s: number, mode: LabelMode, d: Labels, lagna: boolean, house?: string, lagnaVaries = false): string {
  const unknown = lagna && lagnaVaries
  const where = house !== undefined ? `House ${house}${lagna ? (unknown ? ' (Lagna, time unknown)' : ' (Lagna)') : ''}: ` : lagna ? (unknown ? 'Lagna (time unknown): ' : 'Lagna: ') : ''
  return `${where}${signHeadTip(s, mode, d)}`
}
