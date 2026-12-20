/**
 * The view registry (SCOPE "Design-to-scope reconciliation": view bar 1–8 is Overview, Vargas, Daśā, Transit,
 * Strength (Aṣṭakavarga inside), Yogas, Jaimini, Pañcāṅga; Notes is omitted). Metadata only, DOM-free: TabContent
 * maps ids to components, and a section without a component is absent, not disabled.
 *
 * Each section owns its digit, the design's fixed slot (DESIGN §5 View bar: `1 Overview … 9 Notes`), whether or not
 * the sections before it are present: Yogas is always 6, Jaimini 7 and Pañcāṅga 8, so a shortcut learnt once (and
 * written in the help) keeps its section. An absent section's digit is unbound, and the view bar never implies it.
 */

export type SectionId = 'overview' | 'vargas' | 'dashas' | 'transits' | 'strength' | 'yogas' | 'jaimini' | 'panchanga'

/**
 * What the view bar's right side shows for a section (DESIGN §5 View bar table): the chart style and label language
 * segmented controls (`style`), the view's own slot (`slot`), or the chart style followed by the slot (`style+slot`:
 * Vargas, `style segmented · Grid / Matrix segmented · Scheme Parāśara ⌄`).
 */
export type ViewBarRight = 'style' | 'slot' | 'style+slot'

export interface SubViewDef {
  id: string
  label: string
}

export interface SectionDef {
  id: SectionId
  /** The section's fixed digit (1–8; DESIGN §5 View bar), its slot whether or not the sections before it are present. */
  digit: number
  /** Exact tab label (IAST). */
  label: string
  /** Words the palette also matches ("dasha" finds Daśā). */
  aliases: readonly string[]
  /** One-line description for the palette row's detail: a fragment, no closing period (as every palette detail). */
  blurb: string
  /**
   * The palette's preview of the section (the pane beside the list): what the view holds, in a sentence or two. Fuller
   * than `blurb`, which the row already shows, so the pane never repeats the list.
   */
  preview: string
  /** Contextual right side: the chart style + label language segmented controls, the view's own slot, or both. */
  right: ViewBarRight
  /** Sub-views inside the section (Strength holds Aṣṭakavarga). */
  subs?: readonly SubViewDef[]
}

export const SECTION_DEFS: readonly SectionDef[] = [
  {
    id: 'overview',
    digit: 1,
    label: 'Overview',
    aliases: ['rasi', 'd1', 'navamsa', 'd9', 'grahas', 'planets'],
    blurb: 'Rāśi and navāṃśa, grahas, pañcāṅga and daśā',
    preview: 'The Rāśi (D1) and Navāṃśa (D9) charts side by side, the grahas with their sign, nakṣatra and dignity, the birth pañcāṅga and the running Viṃśottarī daśā.',
    right: 'style',
  },
  {
    id: 'vargas',
    digit: 2,
    label: 'Vargas',
    aliases: ['divisional', 'varga', 'd2', 'd3', 'd10'],
    blurb: 'Divisional charts with their rule and scheme',
    preview: 'Every divisional chart the engine computes, in the chosen chart style and titled with its rule and scheme, and each graha’s Viṃśopaka strength.',
    right: 'style+slot',
  },
  {
    id: 'dashas',
    digit: 3,
    label: 'Daśā',
    aliases: ['dasha', 'dashas', 'vimshottari', 'periods', 'yogini'],
    blurb: 'Viṃśottarī, Yoginī, Aṣṭottarī and Cara daśā periods',
    preview: 'A timeline of the periods with the running ones marked, and the period tree to any level, in the Viṃśottarī, Yoginī, Aṣṭottarī or Cara system.',
    right: 'slot',
  },
  {
    id: 'transits',
    digit: 4,
    label: 'Transit',
    aliases: ['transits', 'gochara', 'sade sati'],
    blurb: 'Current transits over the natal chart',
    preview: 'The grahas at a chosen instant drawn over the natal chart, each counted in houses from the natal Lagna and from the Moon (gocara).',
    right: 'slot',
  },
  {
    id: 'strength',
    digit: 5,
    label: 'Strength',
    aliases: ['shadbala', 'ashtakavarga', 'bindus', 'sav', 'bala', 'gati'],
    blurb: 'Ṣaḍbala, bhāva bala and the aṣṭakavarga tables',
    preview: 'Ṣaḍbala against the required strength, its components and iṣṭa / kaṣṭa phala, and bhāva bala. Aṣṭakavarga (beside Ṣaḍbala in the view bar) holds the bhinnāṣṭakavarga, prastāra, śodhana and piṇḍa. Gati (the third) dials each graha at its distance from the Sun, with its combustion and retrograde arcs and the motion table.',
    right: 'slot',
    subs: [
      { id: 'strength', label: 'Ṣaḍbala' },
      { id: 'ashtakavarga', label: 'Aṣṭakavarga' },
      { id: 'gati', label: 'Gati' },
    ],
  },
  {
    id: 'yogas',
    digit: 6,
    label: 'Yogas',
    aliases: ['yoga', 'combinations', 'raja yoga', 'functional', 'yogakaraka', 'maraka'],
    blurb: 'Yogas with their conditions, and functional natures',
    preview: 'Every yoga of the catalogue, present or not, with the conditions that decide it, its rule, source and any cancellation. Functional natures (beside Combinations in the view bar) gives each graha’s nature for the Lagna by BPHS ch. 34.',
    right: 'slot',
    subs: [
      { id: 'list', label: 'Combinations' },
      { id: 'natures', label: 'Functional natures' },
    ],
  },
  {
    id: 'jaimini',
    digit: 7,
    label: 'Jaimini',
    aliases: ['karakas', 'arudha', 'chara'],
    blurb: 'Cara kārakas, ārūḍhas and special lagnas',
    preview: 'Cara kārakas, ārūḍha padas, special lagnas and upagrahas, with rāśi dṛṣṭi and tārā bala from the Moon.',
    right: 'slot',
  },
  {
    id: 'panchanga',
    digit: 8,
    label: 'Pañcāṅga',
    aliases: ['panchanga', 'panchang', 'tithi', 'muhurta', 'calendar'],
    blurb: 'The day’s tithi, nakṣatra, yoga, karaṇa and periods',
    preview: 'Tithi, vāra, nakṣatra, yoga and karaṇa for any day and place, with sunrise and sunset, the periods of the day, horās and choghaḍiyā.',
    right: 'slot',
  },
]

/** A section that has a component (its digit is its fixed slot, `SectionDef.digit`). */
export type PresentSection = SectionDef

/** The sections that have a component, in registry order, each keeping its fixed digit (an absent one leaves a gap). */
export function presentSections(has: (id: SectionId) => boolean): PresentSection[] {
  return SECTION_DEFS.filter((s) => has(s.id))
}

/** The present section bound to a digit, or null (an absent section's digit is unbound). */
export function sectionByDigit(list: readonly PresentSection[], digit: number): PresentSection | null {
  return list.find((s) => s.digit === digit) ?? null
}

/**
 * The digits bound to present sections, written as the shortcuts sheet writes a key family (keymap `chart.jump`): a
 * run of three or more as `first … last`, the rest listed, so an absent section's digit is never implied: `1 … 8` with
 * every section present, `1 … 5, 7, 8` were Yogas absent.
 */
export function digitKeys(list: readonly PresentSection[]): string {
  const runs: number[][] = []
  for (const d of list.map((s) => s.digit).sort((a, b) => a - b)) {
    const run = runs[runs.length - 1]
    if (run && d === run[run.length - 1]! + 1) run.push(d)
    else runs.push([d])
  }
  return runs.map((r) => (r.length >= 3 ? `${r[0]} … ${r[r.length - 1]}` : r.join(', '))).join(', ')
}

export function sectionDef(id: SectionId): SectionDef {
  const d = SECTION_DEFS.find((s) => s.id === id)
  if (!d) throw new Error(`unknown section ${id}`)
  return d
}

/** The id of a chart tab's section panel (`tabPrefix`: that tab's own id prefix, so no id repeats across kept tabs). */
export function panelId(tabPrefix: string, section: SectionId): string {
  return `${tabPrefix}-panel-${section}`
}
