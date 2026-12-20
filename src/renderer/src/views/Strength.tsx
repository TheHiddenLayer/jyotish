/**
 * Strength (strength.md Part B; plan-redesign §3.7; NORTH-STAR §6.11.4; docs/spec/redesign/U6.md). Owner U6.
 *
 * Ṣaḍbala as stacked bars (six balas on the data-ink ramp, negative Dṛk bala as a hatched deduction, the required
 * minimum as a tick), with total, required, ratio and rank; the conventions in force from the chart's settings
 * snapshot; the components table under a visibility-only profile; Iṣṭa and Kaṣṭa; the Kāla bala context the engine used;
 * Bhāva bala with the same bar anatomy; and Viṃśopaka bala in all four schemes (0–20 with ticks at 5, 10, 15).
 *
 * Every figure is the engine's (D24). Bars are in rūpas (virūpa ÷ 60): a unit conversion, never a new quantity.
 *
 * `StrengthSection` is the whole section (view bar 5): Ṣaḍbala, Aṣṭakavarga or Gati, switched on the view bar's right side.
 */
import { useId, useState, type CSSProperties, type ReactNode } from 'react'
import type { BhavaBalaRow, ChartResult, PlanetId, PointId, SevenPlanetId, ShadbalaPlanet, VimshopakaScheme } from '@shared/types'
import { PLANET_IDS, SEVEN_PLANET_IDS } from '@shared/types'
import { toNumerals, type Numerals } from '@shared/format'
import { Icon } from '../components/Icon'
import { BHAVA_BALA_INK, SAPTAVARGAJA_VARGAS, SHADBALA_INK, StrengthAxis, StrengthBar, StrengthLegend, avasthaMarks, axisLabel, axisTicks, barDomain, bhavaBalaRanks, deductedLabels, figure, rankCollisions, shadbalaNotComputedReason, shadbalaRanks, stackLayout, strengthMarks, type BarPart, type InkStep, type RankCollision, type ShadbalaComponent } from '../components/StrengthBar'
import { Badge, Chevron, Nm, None, Segmented, Txt } from '../components/ui'
import { VARIES_SR, VARIES_TITLE } from '../components/planetFacts'
import { CALC_SETTING_CATALOGUE, getPath, type SettingMeta } from '../model/settingsMeta'
import { GrahaLabel, GrahaShort, SignShort } from '../components/NameForms'
import { grahaName, grahaShort, grahaTip, namesOnly, signHeadTip } from '../model/nameForms'
import { baladiLabel, jagradadiLabel, sanskritMode, type LabelMode } from '../model/names'
import { DEEPTADI_SCHEME_UNVERIFIED, VARIES_MARKED, VARIES_MARKED_VALUES, deeptadiBasis, deeptadiClauseWords, deeptadiDisputes, deeptadiUnverifiedReason, type DeeptadiClauseWord } from '../model/jaiminiView'
import { UNDETERMINED, UNDETERMINED_TITLE, scoreDayText, scoreRangeTitle, truncFixed, variesOf, vimshopakaDay, type DayRange, type VimshopakaDay } from '../model/vargaView'
import { kitMeasure } from '../instruments/kit/measure'
import { unverifiedRules } from '../instruments/strata/layout'
import { curly } from '../shell/defaultsText'
import { ViewBarSlot } from '../shell/ViewBar'
import { sectionDef } from '../shell/viewRegistry'
import { useApp, useSelectionOnly } from '../state'
import { Ashtakavarga } from './Ashtakavarga'
import { RuleItems } from './Vargas'
import { SuryantaraDial } from '../instruments/suryantara/SuryantaraDial'

// ---------------------------------------------------------------------------------------------------
// Parts, profiles, labels (display words only)
// ---------------------------------------------------------------------------------------------------

type ShadbalaKey = keyof typeof SHADBALA_INK

/**
 * The six balas, stacked in this order on the ink steps of `SHADBALA_INK` (8, 6, 5, 4, 3, 2: plan-redesign §3.7's
 * ramp, spread so neighbours differ by at least 8 in L*; strengthLayout.ts).
 */
const SB_PARTS: readonly { key: ShadbalaKey; label: string; step: InkStep }[] = [
  { key: 'sthana', label: 'Sthāna', step: SHADBALA_INK.sthana },
  { key: 'dig', label: 'Dig', step: SHADBALA_INK.dig },
  { key: 'kala', label: 'Kāla', step: SHADBALA_INK.kala },
  { key: 'cheshta', label: 'Ceṣṭā', step: SHADBALA_INK.cheshta },
  { key: 'naisargika', label: 'Naisargika', step: SHADBALA_INK.naisargika },
  { key: 'drik', label: 'Dṛk', step: SHADBALA_INK.drik },
]

type BhavaKey = keyof typeof BHAVA_BALA_INK

/** Bhāva bala's five parts on the same ramp (strength §B9): the lord's ṣaḍbala first, dṛṣṭi last (it may deduct). */
const BB_PARTS: readonly { key: BhavaKey; label: string; step: InkStep }[] = [
  { key: 'adhipati', label: 'Adhipati', step: BHAVA_BALA_INK.adhipati },
  { key: 'dig', label: 'Dig', step: BHAVA_BALA_INK.dig },
  { key: 'dayNight', label: 'Day / night', step: BHAVA_BALA_INK.dayNight },
  { key: 'occupation', label: 'Occupants', step: BHAVA_BALA_INK.occupation },
  { key: 'drishti', label: 'Dṛṣṭi', step: BHAVA_BALA_INK.drishti },
]

type Profile = 'summary' | 'sthana' | 'kala' | 'all'

interface CompRow {
  /** The component (the engine's `strength.shadbala.<key>` family), or `sv<i>`: Saptavargaja in the i-th varga. */
  key: ShadbalaComponent | `sv${number}`
  label: string
  level: 0 | 1 | 2
  /** Which profiles show it (summary rows show in every profile). */
  in: readonly Profile[]
}

const ALL: readonly Profile[] = ['summary', 'sthana', 'kala', 'all']
const SV_VARGAS = SAPTAVARGAJA_VARGAS

const COMPONENT_ROWS: readonly CompRow[] = [
  { key: 'sthana', label: 'Sthāna bala', level: 0, in: ALL },
  { key: 'uchcha', label: 'Ucca', level: 1, in: ['sthana', 'all'] },
  { key: 'saptavargaja', label: 'Saptavargaja', level: 1, in: ['sthana', 'all'] },
  ...SV_VARGAS.map((v, i): CompRow => ({ key: `sv${i}`, label: v, level: 2, in: ['all'] })),
  { key: 'ojayugma', label: 'Ojayugma', level: 1, in: ['sthana', 'all'] },
  { key: 'kendradi', label: 'Kendrādi', level: 1, in: ['sthana', 'all'] },
  { key: 'drekkana', label: 'Drekkāṇa', level: 1, in: ['sthana', 'all'] },
  { key: 'dig', label: 'Dig bala', level: 0, in: ALL },
  { key: 'kala', label: 'Kāla bala', level: 0, in: ALL },
  { key: 'natonnata', label: 'Natonnata', level: 1, in: ['kala', 'all'] },
  { key: 'paksha', label: 'Pakṣa', level: 1, in: ['kala', 'all'] },
  { key: 'tribhaga', label: 'Tribhāga', level: 1, in: ['kala', 'all'] },
  { key: 'abda', label: 'Abda', level: 1, in: ['kala', 'all'] },
  { key: 'masa', label: 'Māsa', level: 1, in: ['kala', 'all'] },
  { key: 'vara', label: 'Vāra', level: 1, in: ['kala', 'all'] },
  { key: 'hora', label: 'Horā', level: 1, in: ['kala', 'all'] },
  { key: 'ayana', label: 'Ayana', level: 1, in: ['kala', 'all'] },
  { key: 'yuddha', label: 'Yuddha', level: 1, in: ['kala', 'all'] },
  { key: 'cheshta', label: 'Ceṣṭā bala', level: 0, in: ALL },
  { key: 'naisargika', label: 'Naisargika bala', level: 0, in: ALL },
  { key: 'drik', label: 'Dṛk bala', level: 0, in: ALL },
]

const SCHEMES: readonly { key: VimshopakaScheme; label: string; count: number }[] = [
  { key: 'shadvarga', label: 'Ṣaḍvarga', count: 6 },
  { key: 'saptavarga', label: 'Saptavarga', count: 7 },
  { key: 'dasavarga', label: 'Daśavarga', count: 10 },
  { key: 'shodasavarga', label: 'Ṣoḍaśavarga', count: 16 },
]

/** Display words for the engine's Viṃśopaka grade keys (vargas §7.3; BPHS 7.26–27 and 7.30–32). */
const GRADE_WORDS: Readonly<Record<string, string>> = {
  notAuspicious: 'not auspicious',
  someGood: 'some good effects',
  mediocre: 'mediocre',
  whollyFavourable: 'wholly favourable',
  Atipoorna: 'Atipūrṇa',
  Poorna: 'Pūrṇa',
  Atimadhya: 'Atimadhya',
  Madhya: 'Madhya',
  Swalpa: 'Svalpa',
  Atiswalpa: 'Atisvalpa',
  Heena: 'Hīna',
  Atiheena: 'Atihīna',
}

/** The tribhāga in words, so no ordinal suffix meets a Devanagari digit ("१st"). */
const THIRD = ['first', 'middle', 'last'] as const

/*
 * Graha and sign names follow the label language, on the rule the three U6 views share (model/nameForms.ts): "Sa Śani"
 * in the Latin modes, the name alone in Devanagari ("शनि", never "श शनि"), the short form in the tooltip.
 */

type ProsePart = string | { n: string }

/**
 * Running copy whose graha names follow the label language (display §2.2): the literal runs go through Txt (their IAST
 * words tagged), each name through Nm (its script's lang), so no name is a fixed IAST or English literal.
 */
function Prose({ parts }: { parts: readonly ProsePart[] }): React.JSX.Element {
  return <>{parts.map((x, i) => (typeof x === 'string' ? <Txt key={i}>{x}</Txt> : <Nm key={i}>{x.n}</Nm>))}</>
}

/** A graha in running English: "the Sun" and "the Moon" under English labels; "Candra", "चन्द्र" otherwise. */
const theGraha = (p: PointId, mode: LabelMode): ProsePart[] => (mode === 'en' && (p === 'Su' || p === 'Mo') ? ['the ', { n: grahaName(p, mode) }] : [{ n: grahaName(p, mode) }])

/** Facts the birth time decides, on an unknown-time chart (unknown-time UT-7, `ChartResult.indeterminate`). */
const varies = (chart: ChartResult, key: string): boolean => chart.indeterminate?.includes(key) === true

/**
 * The neutral mark of a panel some of whose values the unknown birth time moves, each marked (the chart banner promises
 * it). Every card marks a value only where the engine lists that value's own key (W8, W14: a value the day cannot move
 * is never marked; `strengthMarks`), so a card's tag only summarises marked values and says which they are, in the
 * Jaimini and Aṣṭakavarga views' sentence (`VARIES_MARKED`, jaiminiView, W17): never a card-wide tag over values that
 * hold all day (Naisargika, Required).
 */
function VariesTag({ title = VARIES_MARKED }: { title?: string }): React.JSX.Element {
  return (
    <span className="tag varies" title={title}>
      varies with birth time
    </span>
  )
}

/**
 * A marked value's tooltip (W16: the shared mark is the dotted rule plus the unknown-time title): the host's own title
 * (`own`: a rank's tie, a state's name, a graha's name) and then planetFacts `VARIES_TITLE`, as the Jaimini view's
 * `vyCell` and the Aṣṭakavarga cells join them; `VARIES_TITLE` alone where the host has none.
 */
const variesTip = (own?: string): string => (own ? `${own}${/[.!?]$/.test(own) ? '' : '.'} ${VARIES_TITLE}` : VARIES_TITLE)

/**
 * One value an unknown birth time decides, as the Vargas view marks it (`vg-varies`): grey with a dotted underline,
 * titled (`variesTip`: the host's `own` title, then the unknown-time title; `title` replaces it whole, for a head the
 * engine judges only with its column, which may change rather than does) and said so to a screen reader (`sr`,
 * `VARIES_SR` by default). Nothing when `on` is false. The shared mark's class (`vy`) gives the rule the shared depth
 * (base.css, W18: deeper under Devanagari).
 */
function Varies({ on, sr = VARIES_SR, own, title, children }: { on: boolean; sr?: string; own?: string; title?: string; children: ReactNode }): React.JSX.Element {
  if (!on) return <>{children}</>
  return (
    <span className="st-varies vy" title={title ?? variesTip(own)}>
      {children}
      {sr && <span className="visually-hidden">{sr}</span>}
    </span>
  )
}

// ---------------------------------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------------------------------

/**
 * A calculation setting's catalogue item and the option in force in the chart's own settings snapshot, with the words
 * this view shows (`name` the item's label, `label` and `note` the option's) already `readable`.
 */
function settingInForce(chart: ChartResult, key: string, value?: unknown): { item: SettingMeta; name: string; label: string; note: string | null } | null {
  const item = CALC_SETTING_CATALOGUE.flatMap((g) => g.items).find((i) => i.technical.key === key)
  if (!item) return null
  const v = value === undefined ? getPath(chart.settings, key) : value
  const o = item.options?.find((x) => x.value === v)
  if (!o) return null
  return { item, name: readable(item.label), label: readable(o.label), note: o.note === undefined ? null : readable(o.note) }
}

/** "BPHS (Sun 6.5 rūpas)" → "BPHS": the chip names the source; the tooltip keeps the whole label. */
const shortLabel = (s: string): string => s.replace(/\s*\([^)]*\)$/, '')

/**
 * Catalogue text as this view shows it, the one pass for every catalogue word here: a published book's "§53" reads
 * "section 53" (the sign is the project's spec notation), and apostrophes and quotes are typographic, as the Settings
 * view shows the same text (`curly`): strength §B11.1 fixes some items' words verbatim with ASCII marks, and the
 * conventions region printed "the Moon's" from them (U6 QA).
 */
const readable = (s: string): string => curly(s.replace(/§\s*/g, 'section '))

/**
 * The view's figures in the numerals in force (display §4: cut, never rounded; U+2212 below zero): `f2` two decimals
 * (`figure`, the Vargas view's tolerant truncation), `n` an integer, `num` any text whose digits are figures.
 */
function useFigures(): { f2: (x: number) => string; n: (x: number) => string; num: (s: string) => string; numerals: Numerals } {
  const { display } = useApp()
  const numerals = display.format.numerals
  return { f2: (x) => figure(x, 2, numerals), n: (x) => toNumerals(String(x), numerals), num: (s) => toNumerals(s, numerals), numerals }
}

/**
 * A panel's head: the IAST name or an English title with its Devanagari gloss, the unknown-time tag (its tooltip
 * `variesTitle`: `VARIES_MARKED` by default, shown only over values that are themselves marked; the Avasthā card's own
 * sentence where a column is judged whole),
 * a note, and the panel's controls. A card title is in the UI face, as on every screen's panels (the display face is
 * for identity: chart names, dates, sheet titles); an IAST name with English words after it (`after`, "Kāla bala
 * context") tags only the name. `lead`: the view's lead title (Ṣaḍbala), set as the Daśā lanes title and the
 * Aṣṭakavarga title (strength.css `h2.lead`). A space the eye does not see parts the name from its gloss in the accessible name
 * ("Ṣaḍbala षड्बल", not "Ṣaḍbalaषड्बल"), as in the Daśā title; the gloss's margin is its visible gap.
 */
function PanelHead({ id, iast, after, title, deva, note, varies: v, variesTitle, lead, children }: { id: string; iast?: string; after?: string; title?: string; deva?: string; note?: string; varies?: boolean; variesTitle?: string; lead?: boolean; children?: ReactNode }): React.JSX.Element {
  return (
    <header className="st-head">
      <h2 id={id} className={lead ? 'lead' : undefined}>
        {iast ? (
          <>
            <span lang="sa-Latn">{iast}</span>
            {after && ` ${after}`}
          </>
        ) : (
          title
        )}
        {deva && (
          <>
            <span className="visually-hidden"> </span>
            <span className="deva-gloss" lang="sa-Deva">
              {deva}
            </span>
          </>
        )}
      </h2>
      {v && <VariesTag title={variesTitle} />}
      {note && (
        <span className="h-note">
          <Txt>{note}</Txt>
        </span>
      )}
      {children && <div className="st-actions">{children}</div>}
    </header>
  )
}

/** The graha cell of a strength table: a 24 px button that focuses the graha (the inspector follows). */
function GrahaCell({ p }: { p: PlanetId }): React.JSX.Element {
  const { display, mode } = useApp()
  const { selection, select } = useSelectionOnly()
  const on = selection?.kind === 'graha' && selection.code === p
  return (
    <th scope="row">
      <button type="button" className="st-g" aria-pressed={on} title={grahaTip(p, mode, display)} onClick={() => select(on ? null : { kind: 'graha', code: p })}>
        <GrahaLabel p={p} />
      </button>
    </th>
  )
}

function useSelectedGraha(): PlanetId | null {
  const { selection } = useSelectionOnly()
  return selection?.kind === 'graha' ? (selection.code as PlanetId) : null
}

// ---------------------------------------------------------------------------------------------------
// View
// ---------------------------------------------------------------------------------------------------

/**
 * The Strength section (view bar 5): Ṣaḍbala, Aṣṭakavarga or Gati, chosen with a small segmented control (a radio group,
 * "Strength view") on the view bar's right side, through the slot Daśā's system and the Vargas' Grid / Matrix use
 * (DESIGN §5 View bar table). The sub-views and their names are the registry's (`sectionDef('strength').subs`); the
 * choice is the section's sub-view (`sub`, kept per chart tab by the shell). Tabs inside the canvas were a component
 * found nowhere else and took a 44 px row from every Strength screen.
 */
export function StrengthSection({ chart, sub, onSub, idPrefix }: { chart: ChartResult; sub?: string; onSub?: (s: string) => void; idPrefix: string }): React.JSX.Element {
  const subs = sectionDef('strength').subs ?? []
  const cur = sub === 'ashtakavarga' || sub === 'gati' ? sub : 'strength'
  return (
    <>
      <ViewBarSlot>
        <div className="view-strength st-vb">
          <Segmented label="Strength view" small value={cur} onChange={(v) => onSub?.(v)} options={subs.map((s) => ({ value: s.id, label: <Txt>{s.label}</Txt> }))} />
        </div>
      </ViewBarSlot>
      {cur === 'ashtakavarga' ? (
        <Ashtakavarga chart={chart} idPrefix={idPrefix} />
      ) : cur === 'gati' ? (
        <div className="view-strength st-root sy-root">
          <SuryantaraDial chart={chart} idPrefix={idPrefix} />
        </div>
      ) : (
        <Strength chart={chart} />
      )}
    </>
  )
}

export function Strength({ chart }: { chart: ChartResult }): React.JSX.Element {
  const sb = chart.strength.shadbala
  return (
    <div className="view-strength st-root">
      {sb ? (
        <>
          <Shadbala chart={chart} sb={sb} />
          <Components chart={chart} sb={sb} />
          <div className="st-pair">
            <IshtaKashta chart={chart} sb={sb} />
            <KalaContext chart={chart} />
          </div>
        </>
      ) : (
        <section className="panel st-none" aria-label="Ṣaḍbala and Bhāva bala">
          <p>
            <Txt>{shadbalaNotComputedReason(chart.warnings)}</Txt>
          </p>
        </section>
      )}
      <Avasthas chart={chart} />
      {chart.strength.bhavaBala && <BhavaBala chart={chart} rows={chart.strength.bhavaBala} />}
      <Vimshopaka chart={chart} />
    </div>
  )
}

interface Convention {
  key: string
  /** The chip's key and value as plain text: the region's accessible name. */
  k: string
  v: string
  /** The same key and value as shown: graha names in the label language, IAST words tagged. */
  kNode: ReactNode
  vNode: ReactNode
  /** The whole setting in words: its label, the option in force and its source or effect for this birth. */
  full: ReactNode
  /** The sources that disagree, when the setting is DISPUTED. */
  sources: readonly string[]
  /** Why the option in force rests on a rule the engine holds unverified (the Unverified tag's tooltip), or absent. */
  unverified?: string
}

/**
 * The conventions in force, as disclosure chips: each opens its full label, citation and (when disputed) the sources
 * that disagree in a region under the strip, so a keyboard or screen-reader user reaches what a tooltip would hide. A
 * disputed convention carries the Settings view's Disputed tag (`Badge`), the one look of that tag in the app.
 *
 * A chip names its grahas as the rows under it do (the U6 rule, model/nameForms.ts): the abbreviation alone in the Latin
 * label modes ("Ra Ke not rated", "Ju Me full", the Natures list's form), the name in Devanagari ("राहु केतु not rated",
 * "गुरु बुध full"), and the Moon by her name in the label language ("Moon pakṣa", "Candra pakṣa", "चन्द्र pakṣa"). The
 * IAST terms (Dṛk, pakṣa) and the English words stay as every chip and label of the app writes them ("गु in 6", "lord
 * श"). The chips were Latin in every mode, so under Devanagari labels the strip wrote "Ra Ke" and "Candra" over rows that
 * read "राहु", "चन्द्र" (cohesion QA).
 */
function Conventions({ chart }: { chart: ChartResult }): React.JSX.Element {
  const { display, mode } = useApp()
  const ctx = chart.strength.context
  const [open, setOpen] = useState<string | null>(null)
  const detailId = useId()
  const required = settingInForce(chart, 'strength.shadbala.required')
  const drik = settingInForce(chart, 'strength.drishti.specialModel')
  const jmFull = getPath(chart.settings, 'strength.shadbala.drik.jupiterMercuryFull') === true
  const moon = settingInForce(chart, 'strength.shadbala.paksha.moonMode', ctx?.moonPakshaMode)
  const bhava = chart.strength.bhavaBala ? settingInForce(chart, 'strength.bhavaBala.bhavaSystem') : null
  const sources = (m: SettingMeta): readonly string[] => m.disputed?.sources.map(readable) ?? []
  // `abs` names grahas alone in a chip (`grahaShort`, the rows' rule), tagged as `GrahaShort` tags them (`absMode`: an
  // abbreviation is no IAST word); `nm` names a graha by its name, in the chips and the detail's prose.
  const abs = (ps: readonly PointId[]): string => ps.map((p) => grahaShort(p, mode, display)).join(' ')
  const absMode: LabelMode = namesOnly(mode, display) ? mode : 'en'
  const nm = (p: PointId): string => grahaName(p, mode)
  const items: Convention[] = []
  if (required)
    items.push({
      key: 'req',
      k: 'Required',
      v: shortLabel(required.label),
      kNode: 'Required',
      vNode: <Txt>{shortLabel(required.label)}</Txt>,
      // The option's note is its citation: "Source: BPHS 27.32–33."
      full: <Txt>{`${required.name}: ${required.label}.${required.note ? ` Source: ${required.note}.` : ''}`}</Txt>,
      sources: sources(required.item),
    })
  // Ṣaḍbala covers the seven grahas (BPHS 27): the nodes written as "Ju Me full" in the Dṛk chip writes its grahas.
  items.push({
    key: 'nodes',
    k: abs(['Ra', 'Ke']),
    v: 'not rated',
    kNode: <Nm mode={absMode}>{abs(['Ra', 'Ke'])}</Nm>,
    vNode: 'not rated',
    full: <Prose parts={['Ṣaḍbala is defined for the seven grahas, ', { n: nm('Su') }, ' to ', { n: nm('Sa') }, ' (BPHS 27); ', { n: nm('Ra') }, ' and ', { n: nm('Ke') }, ' have none.']} />,
    sources: [],
  })
  if (drik)
    items.push({
      key: 'drik',
      k: 'Dṛk',
      v: drik.label + (jmFull ? `, ${abs(['Ju', 'Me'])} full` : ''),
      kNode: <Txt>Dṛk</Txt>,
      vNode: jmFull ? (
        <>
          <Txt>{drik.label}</Txt>, <Nm mode={absMode}>{abs(['Ju', 'Me'])}</Nm> full
        </>
      ) : (
        <Txt>{drik.label}</Txt>
      ),
      full: <Prose parts={[`${drik.name}: ${drik.label}${drik.note ? ` (${drik.note})` : ''}`, ...(jmFull ? ['; the aspects of ', { n: nm('Ju') }, ' and ', { n: nm('Me') }, ' count in full, every other aspect at a quarter'] : []), '.']} />,
      sources: sources(drik.item),
    })
  if (moon) {
    // The catalogue's item label is "Pakṣa bala: Moon": the detail says it once, with the Moon in the label language.
    // The option's note describes the phase curve, not the choice, so the detail says what the choice gives this birth.
    const b = ctx?.moonPakshaBenefic
    const natMo = ctx?.nature?.Mo
    const differs = b !== undefined && natMo !== undefined && (natMo === 1) !== b
    items.push({
      key: 'moon',
      k: `${nm('Mo')} pakṣa`,
      v: moon.label,
      kNode: (
        <>
          <Nm>{nm('Mo')}</Nm> <Txt>pakṣa</Txt>
        </>
      ),
      vNode: <Txt>{moon.label}</Txt>,
      full: (
        <Prose
          parts={[
            'Pakṣa bala of ',
            ...theGraha('Mo', mode),
            `: ${moon.label}.`,
            ...(b === undefined ? [] : [` For this birth her own Pakṣa bala takes the ${b ? 'benefic' : 'malefic'} value`]),
            ...(differs ? ['; as a nature, in Dṛk bala and for ', { n: nm('Me') }, `, she stays ${natMo === 1 ? 'benefic' : 'malefic'}`] : []),
            ...(b === undefined ? [] : ['.']),
          ]}
        />
      ),
      sources: sources(moon.item),
    })
  }
  if (bhava) items.push({ key: 'bhava', k: 'Bhāva bala', v: bhava.label, kNode: <Txt>Bhāva bala</Txt>, vNode: <Txt>{bhava.label}</Txt>, full: <Txt>{`${bhava.name}: ${bhava.label}${bhava.note ? ` (${bhava.note})` : ''}.`}</Txt>, sources: sources(bhava.item) })
  const cur = items.find((c) => c.key === open) ?? null
  return (
    <div className="st-convs">
      <ul className="st-conv" aria-label="Conventions in force">
        {items.map((c) => (
          <li key={c.key}>
            <ConventionChip c={c} open={open === c.key} controls={detailId} onToggle={() => setOpen(open === c.key ? null : c.key)} />
          </li>
        ))}
      </ul>
      <ConventionDetail id={detailId} c={cur} />
    </div>
  )
}

/**
 * A convention as a disclosure chip: the key and the value are one flex item each, so word spaces inside each stay word
 * spaces; a disputed convention carries the Disputed tag, and an option resting on an unverified rule the Unverified tag
 * (its reason in the tag's tooltip). It opens its `ConventionDetail` (`controls`).
 */
function ConventionChip({ c, open, controls, onToggle }: { c: Convention; open: boolean; controls: string; onToggle: () => void }): React.JSX.Element {
  return (
    <button type="button" className="cv" aria-expanded={open} aria-controls={controls} onClick={onToggle}>
      <span className="k">{c.kNode}</span>
      <b>{c.vNode}</b>
      {c.sources.length > 0 && <Badge kind="disputed">Disputed</Badge>}
      {c.unverified && (
        <span className="uv" title={c.unverified}>
          <Badge kind="unverified">Unverified</Badge>
        </span>
      )}
      <Chevron dir={open ? 'up' : 'down'} size={10} />
    </button>
  )
}

/** The open convention's whole setting in words and the sources that disagree; hidden while none is open. */
function ConventionDetail({ id, c }: { id: string; c: Convention | null }): React.JSX.Element {
  return (
    <div id={id} className="st-conv-detail" role="region" aria-label={c ? `${c.k}: ${c.v}` : 'Convention details'} hidden={c === null}>
      {c && (
        <>
          <p>{c.full}</p>
          {c.sources.length > 0 && (
            <>
              <p className="src-h">Sources disagree:</p>
              <ul>
                {c.sources.map((x) => (
                  <li key={x}>
                    <Txt>{x}</Txt>
                  </li>
                ))}
              </ul>
            </>
          )}
        </>
      )}
    </div>
  )
}

function Shadbala({ chart, sb }: { chart: ChartResult; sb: Record<SevenPlanetId, ShadbalaPlanet> }): React.JSX.Element {
  const { f2, num, numerals } = useFigures()
  const { mode } = useApp()
  const sel = useSelectedGraha()
  const headId = useId()
  // W14: each figure by its own engine key (`strengthMarks`): a total and its ratio by the graha's
  // `strength.shadbala.total.<P>`, a rank (it orders all seven ratios) by the row's `strength.shadbala.total`, the
  // requirement by its own key (listed only where the record exists at some birth times only). The bars keep their ink
  // (a picture of the working chart), and their titles take the mark where a value they state is listed (SCOPE C143).
  const m = strengthMarks(chart)
  const v = m.rank || SEVEN_PLANET_IDS.some((p) => m.total(p) || m.required(p))
  const rows = SEVEN_PLANET_IDS.map((p) => {
    const s = sb[p]
    const parts: BarPart[] = SB_PARTS.map((d) => ({ key: d.key, label: d.label, step: d.step, value: s[d.key] / 60 }))
    return { p, s, parts, layout: stackLayout(parts) }
  })
  const domain = barDomain(
    rows.map((r) => r.layout),
    rows.map((r) => r.s.required / 60),
  )
  const ticks = axisTicks(domain, 12)
  const ranks = shadbalaRanks(sb, numerals)
  const ratios = SEVEN_PLANET_IDS.map((p) => sb[p].ratio)
  const collide = rankCollisions(ratios, 2)
  const deducted = deductedLabels(rows.map((r) => r.layout), SB_PARTS)
  return (
    <section className="panel st-sb" aria-labelledby={headId}>
      <PanelHead id={headId} iast="Ṣaḍbala" deva="षड्बल" note={num('six-fold strength · bars and figures in rūpas (60 virūpas)')} varies={v} lead />
      <Conventions chart={chart} />
      <table className="st-bars sb">
        <colgroup>
          <col className="c-g" />
          <col className="c-bar" />
          <col className="c-n" />
          <col className="c-n" />
          <col className="c-ratio" />
          <col className="c-rank" />
        </colgroup>
        <thead>
          <tr>
            <th scope="col">Graha</th>
            <th scope="col" className="axis">
              <span className="visually-hidden"><Txt>Components, rūpa</Txt></span>
              <StrengthAxis domain={domain} ticks={ticks} format={(t) => axisLabel(t, numerals)} />
            </th>
            <th scope="col" className="r">
              Total
            </th>
            <th scope="col" className="r">
              Required
            </th>
            <th scope="col" className="r">
              Ratio
            </th>
            <th scope="col" className="r">
              Rank
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => {
            const ok = r.s.ratio >= 1
            const tv = m.total(r.p)
            const own = `${grahaName(r.p, mode)}: ${r.parts.map((x) => `${x.label} ${f2(x.value)}`).join(', ')}; total ${f2(r.s.rupas)} of ${f2(r.s.required / 60)} required`
            const title = tv || m.required(r.p) || SB_PARTS.some((d) => m.component(d.key, r.p)) ? variesTip(own) : own
            const rankTip = rankTitle(collide, i, ratios, 'ratio', '×', numerals)
            return (
              <tr key={r.p} className={sel === r.p ? 'sel' : undefined}>
                <GrahaCell p={r.p} />
                <td className="bar">
                  <StrengthBar layout={r.layout} domain={domain} ticks={ticks} required={r.s.required / 60} title={title} />
                </td>
                <td className="r t1">
                  <Varies on={tv}>{f2(r.s.rupas)}</Varies>
                </td>
                <td className="r">
                  <Varies on={m.required(r.p)}>{f2(r.s.required / 60)}</Varies>
                </td>
                <td className={`r ratio ${tv ? 'varies' : ok ? 'met' : 'short'}`}>
                  <Varies on={tv}>
                    <span className="v">{f2(r.s.ratio)}×</span>
                  </Varies>
                  {/* A fixed slot in every row, so the figures' right edges line up whether or not a check follows. */}
                  {ok && !tv ? (
                    <span className="ck" role="img" aria-label="meets the required minimum">
                      <Icon name="check" size={12} />
                    </span>
                  ) : (
                    <span className="ck" aria-hidden="true" />
                  )}
                  {/* a marked ratio says no verdict, as it draws no check (SCOPE C143) */}
                  {!ok && !tv && <span className="visually-hidden">below the required minimum</span>}
                </td>
                <td className="r rank" title={m.rank ? variesTip(rankTip) : rankTip}>
                  <Varies on={m.rank} own={rankTip}>
                    {ranks[i]}
                  </Varies>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
      <StrengthLegend parts={SB_PARTS} deduction={deducted.length ? `Negative ${deducted.join(' and ')} bala, deducted` : undefined} required="Required minimum" />
      <AxisZeroNote domain={domain} />
      <RankNote groups={collide} values={ratios} what="ratios" unit="×" name={(i) => [{ n: grahaName(SEVEN_PLANET_IDS[i] ?? 'Su', mode) }]} />
    </section>
  )
}

/** Below zero only when a net total is negative: say so, since the axis then starts left of the zero tick. */
function AxisZeroNote({ domain }: { domain: readonly [number, number] }): React.JSX.Element | null {
  if (domain[0] >= 0) return null
  return <p className="h-note st-note">The axis starts below zero because a total is negative after its deduction.</p>
}

/**
 * Ranks follow the engine's unrounded values, so two rows can print alike and rank apart (Chennai 1980-03-15: Jupiter
 * 0.8682 and Mars 0.8605 both print 0.86×; Jupiter ranks 6, Mars 7). The note under the table names them, with the
 * fewest decimals that show the order, so the table never contradicts itself; it is absent when no two rows collide.
 */
function RankNote({ groups, values, what, unit, name }: { groups: readonly RankCollision[]; values: readonly number[]; what: string; unit: string; name: (i: number) => ProsePart[] }): React.JSX.Element | null {
  const { numerals } = useFigures()
  if (groups.length === 0) return null
  const parts: ProsePart[] = [`Ranks follow the unrounded ${what}: `]
  groups.forEach((g, k) => {
    if (k > 0) parts.push('; ')
    g.indices.forEach((i, j) => {
      const prev = g.indices[j - 1]
      if (j > 0) parts.push(prev !== undefined && sameRank(values[prev], values[i]) ? ' and ' : ' above ')
      parts.push(...name(i), ` (${figure(values[i] ?? Number.NaN, g.digits, numerals)}${unit})`)
    })
  })
  parts.push('.')
  return (
    <p className="h-note st-note rank-note">
      <Prose parts={parts} />
    </p>
  )
}

/** Equal engine values (one rank), as `rankLabels` judges them. */
const sameRank = (a: number | undefined, b: number | undefined): boolean => a !== undefined && b !== undefined && Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b))

/** A rank cell's tooltip when its row prints like another and ranks apart: the value with the decimals that tell them apart. */
function rankTitle(groups: readonly RankCollision[], i: number, values: readonly number[], what: string, unit: string, numerals: Numerals): string | undefined {
  const g = groups.find((x) => x.indices.includes(i))
  return g ? `Ranked on the unrounded ${what}, ${figure(values[i] ?? Number.NaN, g.digits, numerals)}${unit}` : undefined
}

function Components({ chart, sb }: { chart: ChartResult; sb: Record<SevenPlanetId, ShadbalaPlanet> }): React.JSX.Element {
  const { f2 } = useFigures()
  const { display, mode } = useApp()
  const sel = useSelectedGraha()
  const [profile, setProfile] = useState<Profile>('summary')
  const headId = useId()
  const rows = COMPONENT_ROWS.filter((r) => r.in.includes(profile))
  const sv = (k: CompRow['key']): number | null => (k.startsWith('sv') ? Number(k.slice(2)) : null)
  const val = (s: ShadbalaPlanet, k: CompRow['key']): number => {
    const i = sv(k)
    return i === null ? s[k as ShadbalaComponent] : (s.saptavargajaByVarga[i] ?? Number.NaN)
  }
  // W14: each value by its own engine key (`strengthMarks`): `strength.shadbala.<C>.<P>`, a Saptavargaja varga row by
  // `strength.shadbala.saptavargaja.<V>.<P>`, the total by `strength.shadbala.total.<P>`, the requirement by its own
  // (listed only where the record exists at some birth times only). Naisargika bala and the requirement are constants
  // per graha, so they are never marked while the record holds all day. The head's tag summarises the values shown.
  const m = strengthMarks(chart)
  const marked = (k: CompRow['key'], p: SevenPlanetId): boolean => {
    const i = sv(k)
    if (i === null) return m.component(k as ShadbalaComponent, p)
    const v = SV_VARGAS[i]
    return v !== undefined && m.saptavargaja(v, p)
  }
  const any = SEVEN_PLANET_IDS.some((p) => m.total(p) || m.required(p) || rows.some((r) => marked(r.key, p)))
  return (
    <section className="panel st-comp" aria-labelledby={headId}>
      <PanelHead id={headId} title="Components" note="virūpas · the profile changes what is shown, never a number" varies={any}>
        <Segmented
          label="Components shown"
          small
          value={profile}
          onChange={setProfile}
          options={[
            { value: 'summary', label: 'Summary', title: 'The six balas and the totals' },
            { value: 'sthana', label: <Txt>Sthāna</Txt>, title: 'Sthāna bala in its five parts' },
            { value: 'kala', label: <Txt>Kāla</Txt>, title: 'Kāla bala in its nine parts' },
            { value: 'all', label: 'All', title: 'Every part, with Saptavargaja by varga' },
          ]}
        />
      </PanelHead>
      <table className="ptable st-ct">
        <thead>
          <tr>
            <th scope="col">Bala</th>
            {SEVEN_PLANET_IDS.map((p) => (
              <th scope="col" key={p} className={`r${sel === p ? ' on' : ''}`} title={grahaTip(p, mode, display)}>
                <GrahaShort p={p} />
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.key} className={`l${r.level}`}>
              <th scope="row" lang={r.level === 2 ? undefined : 'sa-Latn'}>
                {r.label}
              </th>
              {SEVEN_PLANET_IDS.map((p) => {
                const v = val(sb[p], r.key)
                return (
                  <td key={p} className={`r${v < 0 ? ' neg' : ''}${sel === p ? ' on' : ''}`}>
                    {Number.isFinite(v) ? <Varies on={marked(r.key, p)}>{f2(v)}</Varies> : <None />}
                  </td>
                )
              })}
            </tr>
          ))}
          <tr className="tot">
            <th scope="row">Total</th>
            {SEVEN_PLANET_IDS.map((p) => (
              <td key={p} className={`r${sel === p ? ' on' : ''}`}>
                <Varies on={m.total(p)}>{f2(sb[p].total)}</Varies>
              </td>
            ))}
          </tr>
          <tr className="l0">
            <th scope="row">Required</th>
            {SEVEN_PLANET_IDS.map((p) => (
              <td key={p} className={`r${sel === p ? ' on' : ''}`}>
                <Varies on={m.required(p)}>{f2(sb[p].required)}</Varies>
              </td>
            ))}
          </tr>
        </tbody>
      </table>
    </section>
  )
}

/**
 * A 0–max mini bar with ticks (the Vargas Viṃśopaka grammar, DESIGN §5): track, ink fill, ticks every `every`. `to`: the
 * birth day's highest value, drawn from `value` as the Vargas view's span (`.mb-span`); `value` null: no fill (none known).
 */
function MiniBar({ value, to, max, every, title }: { value: number | null; to?: number; max: number; every: number; title?: string }): React.JSX.Element {
  const ticks: number[] = []
  for (let t = every; t < max; t += every) ticks.push(t)
  const pct = (x: number): number => Math.round(Math.max(0, Math.min(100, (x / max) * 100)) * 1000) / 1000
  return (
    <span className="mb" title={title} aria-hidden="true">
      {ticks.map((t) => (
        <s key={t} style={{ left: `${(t / max) * 100}%` }} />
      ))}
      {value !== null && <i style={{ width: `${pct(value)}%` }} />}
      {value !== null && to !== undefined && <i className="mb-span" style={{ left: `${pct(value)}%`, width: `${pct(to) - pct(value)}%` }} />}
    </span>
  )
}

function IshtaKashta({ chart, sb }: { chart: ChartResult; sb: Record<SevenPlanetId, ShadbalaPlanet> }): React.JSX.Element {
  const { f2, num } = useFigures()
  const sel = useSelectedGraha()
  const headId = useId()
  // W14: each graha's pair by its own engine key, `strength.ishtaKashta.<P>` (it covers both phalas): the figure takes the
  // shared mark and its bar the varies ink, as a Viṃśopaka score and its bar do.
  const m = strengthMarks(chart)
  const any = SEVEN_PLANET_IDS.some((p) => m.ishtaKashta(p))
  return (
    <section className="panel st-ik" aria-labelledby={headId}>
      <PanelHead id={headId} iast="Iṣṭa and Kaṣṭa" deva="इष्ट कष्ट" note={num('phala, 0 to 60 · ticks every 15')} varies={any} />
      <table className="ptable st-ikt">
        <colgroup>
          <col className="c-g" />
          <col />
          <col className="c-v" />
          <col />
          <col className="c-v" />
        </colgroup>
        <thead>
          <tr>
            <th scope="col">Graha</th>
            <th scope="col" colSpan={2}>
              <span lang="sa-Latn">Iṣṭa</span>
            </th>
            <th scope="col" colSpan={2}>
              <span lang="sa-Latn">Kaṣṭa</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {SEVEN_PLANET_IDS.map((p) => {
            const on = m.ishtaKashta(p)
            return (
              <tr key={p} className={sel === p ? 'sel' : undefined}>
                <GrahaCell p={p} />
                <td className={on ? 'is-varies' : undefined}>
                  <MiniBar value={sb[p].ishta} max={60} every={15} />
                </td>
                <td className="r t1">
                  <Varies on={on}>{f2(sb[p].ishta)}</Varies>
                </td>
                <td className={on ? 'is-varies' : undefined}>
                  <MiniBar value={sb[p].kashta} max={60} every={15} />
                </td>
                <td className="r t1">
                  <Varies on={on}>{f2(sb[p].kashta)}</Varies>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </section>
  )
}

/**
 * A graha named in the Kāla bala context, its name in the tooltip. `vy`: inside a varies mark, whose title its own would
 * hide, so it carries the unknown-time title after the name (`variesTip`).
 */
function GrahaRef({ p, vy = false }: { p: SevenPlanetId | null; vy?: boolean }): React.JSX.Element {
  const { display, mode } = useApp()
  if (!p) return <None />
  const tip = grahaTip(p, mode, display)
  return (
    <span className="gref" title={vy ? variesTip(tip) : tip}>
      <GrahaLabel p={p} abClass="gref-ab" nameClass="" spaced />
    </span>
  )
}

/** One row of the Kāla bala context list: the 24 px row grammar of the tables beside it. */
function Kv({ k, title, children }: { k: ReactNode; title?: string; children: ReactNode }): React.JSX.Element {
  return (
    <div className="kv" title={title}>
      <dt>{typeof k === 'string' ? <Txt>{k}</Txt> : k}</dt>
      <dd>{children}</dd>
    </div>
  )
}

function KalaContext({ chart }: { chart: ChartResult }): React.JSX.Element | null {
  const { f2, n } = useFigures()
  const { display, mode } = useApp()
  const ctx = chart.strength.context
  const headId = useId()
  if (!ctx) return null
  // W14: each fact by the engine key of the row of seven that reads it (`strengthMarks`): the birth's class and third
  // by the rows that read them (`strength.shadbala.tribhaga`, `.natonnata`), each lord by its row's key, a graha's nature
  // by `natures.<P>`, a war by its parties' Yuddha keys, the Ahargaṇa by its own `strength.ahargana` (the local mean date
  // of strength §B3.4 turns inside the birth day: at 00:08:53 IST on Chennai 1980-03-15, …474 before and …475 after);
  // the head's tag summarises the marks.
  const m = strengthMarks(chart).context
  const yuddhaOn = (y: { victor: SevenPlanetId; loser: SevenPlanetId }): boolean => m.yuddha(y.victor, y.loser)
  const moonOn = m.moonPaksha(ctx.moonPakshaMode)
  const birth = ctx.birthTimeClass === 'day' ? 'Day' : ctx.birthTimeClass === 'night' ? 'Night' : ctx.birthTimeClass === 'twilight' ? 'Twilight (sandhyā)' : null
  const natures = ctx.nature
  const benefics = natures ? SEVEN_PLANET_IDS.filter((p) => natures[p] === 1) : []
  const malefics = natures ? SEVEN_PLANET_IDS.filter((p) => natures[p] === -1) : []
  // The grahas by their short forms ("Ju Me Ve"), in Devanagari by their names (`namesOnly`: "गुरु बुध शुक्र", the form
  // the lords above take), each with its tooltip.
  const list = (ps: readonly SevenPlanetId[]): React.JSX.Element =>
    ps.length ? (
      <span className={namesOnly(mode, display) ? 'glist solo' : 'glist'}>
        {ps.map((p, i) => (
          <span key={p} title={grahaTip(p, mode, display)}>
            {i > 0 && ' '}
            <Varies on={m.nature(p)} own={grahaTip(p, mode, display)}>
              <GrahaShort p={p} />
            </Varies>
          </span>
        ))}
      </span>
    ) : (
      <None />
    )
  // A twelve-digit day count reads in groups of three.
  const grouped = (x: number): string => toNumerals(String(x).replace(/\B(?=(\d{3})+(?!\d))/g, ','), display.format.numerals)
  // The engine reports the elapsed count whatever the Abda / Māsa setting; the inclusive count only finds the lords.
  const inclusive = getPath(chart.settings, 'strength.shadbala.abdaMasa.aharganaCount') === 'inclusive'
  // strength §B3.2: the Moon's own Pakṣa value counts twice; where the second copy goes follows Sun/Moon ceṣṭā. Her
  // own value is the Moon pakṣa convention's, apart from her nature (Natures, above), which Dṛk bala uses: the row says
  // "own value", and its tooltip says how the two differ when they do.
  const raman = getPath(chart.settings, 'strength.shadbala.sunMoonCheshta') === 'raman'
  // The Moon's key names her in the label language, as her convention chip does ("चन्द्र pakṣa").
  const moonName = grahaName('Mo', mode)
  const theMoon = mode === 'en' ? `the ${moonName}` : moonName
  const word = (b: boolean): string => (b ? 'benefic' : 'malefic')
  const natMo = natures?.Mo
  const natOn = natures !== undefined && SEVEN_PLANET_IDS.some((p) => m.nature(p))
  const any = (birth !== null && m.birth) || m.abda || m.masa || m.vara || m.hora || natOn || (ctx.moonPakshaBenefic !== undefined && moonOn) || (ctx.yuddha ?? []).some(yuddhaOn) || (ctx.ahargana !== undefined && m.ahargana)
  const moon =
    ctx.moonPakshaBenefic === undefined
      ? null
      : {
          text: `own value ${word(ctx.moonPakshaBenefic)} · ${raman ? 'doubled in Pakṣa bala, Ceṣṭā bala 0' : 'counted again as Ceṣṭā bala'}`,
          title:
            (raman
              ? `Her own Pakṣa bala takes the ${word(ctx.moonPakshaBenefic)} value; it is doubled inside Kāla bala, and her Ceṣṭā bala is 0 (Sun/Moon ceṣṭā: Raman).`
              : `Her own Pakṣa bala takes the ${word(ctx.moonPakshaBenefic)} value and counts twice in the total: as Pakṣa bala, and again as her Ceṣṭā bala (Sun/Moon ceṣṭā: BPHS 27.18).`) +
            (natMo !== undefined && (natMo === 1) !== ctx.moonPakshaBenefic ? ` As a nature ${theMoon} stays ${word(natMo === 1)} (Natures, above).` : ''),
        }
  return (
    <section className="panel st-ctx" aria-labelledby={headId}>
      <PanelHead id={headId} iast="Kāla bala" after="context" note="what the engine used" varies={any} />
      <dl className="st-kv">
        {birth && (
          <Kv k="Birth">
            {/* The class and the third are one fact (the part of the day or night): each is marked, the varies words said once, after the third. */}
            <Varies on={m.birth} sr={ctx.tribhaga ? '' : VARIES_SR}>
              <Txt>{birth}</Txt>
            </Varies>
            {ctx.tribhaga && (
              <span className="t3">
                {' · '}
                <Varies on={m.birth}>
                  {THIRD[ctx.tribhaga.part] ?? n(ctx.tribhaga.part + 1)} third of the {ctx.tribhaga.period === 'day' ? 'day' : 'night'}
                </Varies>
              </span>
            )}
          </Kv>
        )}
        <Kv k="Abda lord">
          <Varies on={m.abda}>
            <GrahaRef p={ctx.abdaLord} vy={m.abda} />
          </Varies>
        </Kv>
        <Kv k="Māsa lord">
          <Varies on={m.masa}>
            <GrahaRef p={ctx.masaLord} vy={m.masa} />
          </Varies>
        </Kv>
        <Kv k="Vāra lord">
          <Varies on={m.vara}>
            <GrahaRef p={ctx.varaLord} vy={m.vara} />
          </Varies>
        </Kv>
        <Kv k="Horā lord">
          <Varies on={m.hora}>
            <GrahaRef p={ctx.horaLord} vy={m.hora} />
          </Varies>
        </Kv>
        {natures && (
          <Kv k="Natures" title={`Benefic or malefic, as Dṛk bala, the dṛṣṭi of Bhāva bala and the Pakṣa bala of every graha but ${theMoon} use them. ${theMoon.charAt(0).toUpperCase()}${theMoon.slice(1)}’s own Pakṣa value is the row below.`}>
            benefic <b>{list(benefics)}</b> <span className="t3">·</span> malefic <b>{list(malefics)}</b>
          </Kv>
        )}
        {moon && (
          <Kv
            k={
              <>
                <Nm>{moonName}</Nm> <Txt>pakṣa</Txt>
              </>
            }
            title={moon.title}
          >
            <Varies on={moonOn} own={moon.title}>
              <Txt>{moon.text}</Txt>
            </Varies>
          </Kv>
        )}
        {ctx.yuddha?.map((y) => (
          <Kv key={`${y.victor}${y.loser}`} k="Yuddha">
            <Varies on={yuddhaOn(y)}>
              <GrahaRef p={y.victor} vy={yuddhaOn(y)} /> <span className="t3">defeats</span> <GrahaRef p={y.loser} vy={yuddhaOn(y)} /> <span className="t3">· {f2(y.amount)} virūpas moved</span>
            </Varies>
          </Kv>
        ))}
        {ctx.ahargana !== undefined && (
          <Kv k="Ahargaṇa">
            <Varies on={m.ahargana}>
              <span className="num">{grouped(ctx.ahargana)}</span>
            </Varies>{' '}
            <span className="t3">days from creation, elapsed{inclusive ? ' · lords by the inclusive count' : ''}</span>
          </Kv>
        )}
      </dl>
    </section>
  )
}

/**
 * A Dīptādi clause as shown: the connective words through Txt (IAST words tagged), each relation by its name in the label
 * mode through Nm (its script's lang), its English name in the tooltip where the name is Sanskrit (`data-rel` the
 * engine's relation key), as the Daśā inspector's "Between the lords" writes a relation.
 */
function Clause({ words, mode }: { words: readonly DeeptadiClauseWord[]; mode: LabelMode }): React.JSX.Element {
  return (
    <>
      {words.map((w, i) =>
        'rel' in w ? (
          <span key={i} data-rel={w.rel}>
            <Nm mode={mode} title={mode === 'en' ? undefined : w.english}>
              {w.text}
            </Nm>
          </span>
        ) : (
          <Txt key={i}>{w.text}</Txt>
        ),
      )}
    </>
  )
}

/**
 * The head of a column the engine judges only as a whole on an unknown-time chart (the record's key and no graha's own,
 * `AvasthaColumnMarks.whole`): the head takes the varies mark and says why, and no cell does, so no value is marked as
 * changing that the engine has not judged (W8). Where the engine keys the column per graha the head is plain and the
 * cells are marked one by one.
 */
function WholeColumnHead({ on, what, children }: { on: boolean; what: string; children: ReactNode }): React.JSX.Element {
  const tip = on ? `${what} may change within the birth day: the engine judges this column for the day as a whole, not graha by graha.` : undefined
  return (
    <th scope="col" title={tip}>
      <Varies on={on} sr=", may change with the birth time" title={tip}>
        {children}
      </Varies>
    </th>
  )
}

/**
 * The grahas' avasthās (jaimini-misc §11): the Dīptādi state under the scheme in force (§11.3, E7c), with the clause
 * that decided it and its verse, beside the Bālādi (age, §11.1) and Jāgradādi (alertness, §11.2) states the
 * inspector's Avasthā row names. Every state is the engine's (D24); the view writes the clause's words for its rule id
 * (`deeptadiBasis`); a state resting on a test the engine holds unverified (Phaladīpikā's varga test, jaimini-misc
 * §11.3.9 Q6: its own clause, Śānta or Khala, or a state the engine marks `restsOnVargaTest`, a Śakta raised from Khala)
 * carries the shared Unverified tag after its verse, the reason in the tag's tooltip (W6, `deeptadiUnverifiedReason`, the
 * inspector's rule). A state the engine leaves undefined (the nodes have no Dīptādi or Jāgradādi state) is a dash with
 * the reason in its tooltip. The names are Sanskrit terms in the names module's Sanskrit mode (IAST, or Devanagari under
 * Devanagari labels), as the inspector writes them; the Bālādi and Jāgradādi English words are their tooltips. The
 * clause names a relation by the one relation vocabulary (W2: `deeptadiClauseWords` on `relationName`), in the label
 * mode, its English in the tooltip, as the Daśā "Between the lords" writes it. The scheme is a convention chip in the
 * head, disputed, opening under the head, as the strip above does, the sources that disagree about the scheme in force
 * (BPHS's Khala and Kopa readings are not listed for a Phaladīpikā chart).
 *
 * On an unknown-time chart a state is marked where the engine judges it (W8, `avasthaMarks`), each by its graha's own
 * key, so a state the day cannot move is never marked: a Bālādi state by `avasthas.baladi.<P>` (only the Moon's moves
 * on the e2e chart), a Dīptādi state and the clause that decides it by `avasthas.deeptadi.<P>` (the key covers the
 * state, its rule and its varga-test flag), a Jāgradādi state by `avasthas.jagradadi.<P>` (Saturn's two on the e2e
 * chart). A column head takes the mark only where the engine lists the record's key and no graha's own (`whole`).
 */
function Avasthas({ chart }: { chart: ChartResult }): React.JSX.Element {
  const { mode } = useApp()
  const sel = useSelectedGraha()
  const headId = useId()
  const detailId = useId()
  const [open, setOpen] = useState(false)
  const sm = sanskritMode(mode)
  const dp = chart.avasthas.deeptadi
  const scheme = dp ? settingInForce(chart, 'jaimini.avastha.deeptadiScheme', dp.scheme) : null
  const conv: Convention | null = scheme && dp
    ? {
        key: 'deeptadi',
        k: 'Dīptādi',
        v: scheme.label,
        kNode: <Txt>Dīptādi</Txt>,
        vNode: <Txt>{scheme.label}</Txt>,
        full: <Txt>{`${scheme.name}: ${scheme.label}.${scheme.note ? ` ${scheme.note}` : ''}`}</Txt>,
        // The catalogue's one list covers both schemes: only the disputes of the scheme in force (`deeptadiDisputes`).
        sources: deeptadiDisputes(scheme.item.disputed, dp.scheme).map(readable),
        // A scheme resting on a clause the engine holds unverified says so on its chip (W6), once for the card; each
        // state resting on it is tagged on its own row as well (`deeptadiUnverifiedReason`).
        unverified: DEEPTADI_SCHEME_UNVERIFIED[dp.scheme] ?? undefined,
      }
    : null
  const am = avasthaMarks(chart)
  const dVar = (p: PlanetId): boolean => am.deeptadi.cells.has(p)
  const jVar = (p: PlanetId): boolean => am.jagradadi.cells.has(p)
  const bVar = (p: PlanetId): boolean => am.baladi.cells.has(p)
  const anyCell = PLANET_IDS.some((p) => dVar(p) || jVar(p) || bVar(p))
  const anyWhole = am.deeptadi.whole || am.jagradadi.whole
  const v = anyCell || anyWhole
  // Cells alone: the card's sentence is every card's (`VARIES_MARKED`: the others hold all day). A whole column says so
  // instead, since its unmarked cells may change too.
  const variesTitle = anyWhole
    ? `The birth time is unknown.${anyCell ? ` ${VARIES_MARKED_VALUES}.` : ''} A column head so marked: the engine judges that column for the day as a whole, so any of its values may change.`
    : VARIES_MARKED
  /** A cell's tooltip: its state or why it has none, then, where its state is marked, the unknown-time title (W16). */
  const tip = (t: string, on: boolean): string => (on ? variesTip(t) : t)
  // Why a state is undefined (jaimini-misc §11.2, §11.3.6): both Dīptādi lists rate the seven grahas only; a node has a
  // Jāgradādi state only in a sign where it holds a dignity.
  const noDeeptadi = (p: PlanetId): string =>
    p === 'Ra' || p === 'Ke' ? `${grahaName(p, mode)} has no Dīptādi state: both lists rate the seven grahas only.` : `${grahaName(p, mode)} has no Dīptādi state in this chart.`
  const noJagradadi = (p: PlanetId): string => `${grahaName(p, mode)} has no Jāgradādi state: it holds no dignity in this sign.`
  return (
    <section className="panel st-av" aria-labelledby={headId}>
      <PanelHead id={headId} iast="Avasthā" deva="अवस्था" note="the graha’s state · Dīptādi by the clause that decides it" varies={v} variesTitle={variesTitle}>
        {conv && (
          <ul className="st-conv one" aria-label="Avasthā convention">
            <li>
              <ConventionChip c={conv} open={open} controls={detailId} onToggle={() => setOpen(!open)} />
            </li>
          </ul>
        )}
      </PanelHead>
      {conv && <ConventionDetail id={detailId} c={open ? conv : null} />}
      <table className="ptable st-avt">
        <colgroup>
          <col className="c-g" />
          <col className="c-st" />
          <col />
          <col className="c-st" />
          <col className="c-st" />
        </colgroup>
        <thead>
          <tr>
            <th scope="col">Graha</th>
            <WholeColumnHead on={am.deeptadi.whole} what="The Dīptādi states">
              <Txt>Dīptādi</Txt>
            </WholeColumnHead>
            <WholeColumnHead on={am.deeptadi.whole} what="The clauses deciding the Dīptādi states">
              Decided by
            </WholeColumnHead>
            <th scope="col">
              <Txt>Bālādi</Txt>
            </th>
            <WholeColumnHead on={am.jagradadi.whole} what="The Jāgradādi states">
              <Txt>Jāgradādi</Txt>
            </WholeColumnHead>
          </tr>
        </thead>
        <tbody>
          {PLANET_IDS.map((p) => {
            const d = dp?.byPlanet[p] ?? null
            const basis = d ? deeptadiBasis(d.ruleId) : null
            // W6: the deciding clause's own reason (Śānta, Khala), else the scheme's where the engine marks the state as
            // resting on the varga test (`restsOnVargaTest`: the reference chart's Śakta Ma and Ju).
            const uv = d && dp ? deeptadiUnverifiedReason(d, dp.scheme) : undefined
            const b = chart.avasthas.baladi[p]
            const j = chart.avasthas.jagradadi[p]
            // each state's own tooltip (its other script's name, its English, or why it has none)
            const dTip = d ? (sm === 'hi' ? d.iast : d.devanagari) : dp ? noDeeptadi(p) : undefined
            const bTip = `Bālādi avasthā: ${baladiLabel(b, 'en').toLowerCase()}`
            const jTip = j === 'UNDEFINED' ? noJagradadi(p) : `Jāgradādi avasthā: ${jagradadiLabel(j, 'en').toLowerCase()}`
            return (
              <tr key={p} className={sel === p ? 'sel' : undefined}>
                <GrahaCell p={p} />
                <td title={dTip === undefined ? undefined : tip(dTip, dVar(p))}>
                  <Varies on={dVar(p)} own={dTip}>
                    {d ? <Nm mode={sm} className="st-state">{sm === 'hi' ? d.devanagari : d.iast}</Nm> : <None />}
                  </Varies>
                </td>
                <td className="st-why">
                  {basis ? (
                    <>
                      {/* The clause and its verse are one fact, the engine's rule for the state, marked with it. */}
                      <Varies on={dVar(p)}>
                        <Clause words={deeptadiClauseWords(basis, mode)} mode={mode} />{' '}
                        <span className="t3">
                          <Txt>{basis.verse}</Txt>
                        </span>
                      </Varies>
                      {/* A state resting on a test the engine holds unverified (the Phaladīpikā varga test: its own
                          clause, or the verdict a Śakta or Nipīḍita was raised or lowered from) is never a plain fact
                          credited to the verse: the shared tag after the verse, the reason in its tooltip (W6). */}
                      {uv && (
                        <span className="uv" title={uv}>
                          {' '}
                          <Badge kind="unverified">Unverified</Badge>
                        </span>
                      )}
                    </>
                  ) : (
                    <Varies on={dVar(p)}>
                      <None />
                    </Varies>
                  )}
                </td>
                <td title={tip(bTip, bVar(p))}>
                  <Varies on={bVar(p)} own={bTip}>
                    <Nm mode={sm}>{baladiLabel(b, sm)}</Nm>
                  </Varies>
                </td>
                <td title={tip(jTip, jVar(p))}>
                  <Varies on={jVar(p)} own={jTip}>
                    {j === 'UNDEFINED' ? <None /> : <Nm mode={sm}>{jagradadiLabel(j, sm)}</Nm>}
                  </Varies>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </section>
  )
}

function BhavaBala({ chart, rows }: { chart: ChartResult; rows: readonly BhavaBalaRow[] }): React.JSX.Element {
  const { f2, n, numerals } = useFigures()
  const { display, mode } = useApp()
  const headId = useId()
  const lays = rows.map((r) => {
    const parts: BarPart[] = BB_PARTS.map((d) => ({ key: d.key, label: d.label, step: d.step, value: r[d.key] / 60 }))
    return { r, parts, layout: stackLayout(parts) }
  })
  const domain = barDomain(lays.map((l) => l.layout))
  const ticks = axisTicks(domain, 12)
  const ranks = bhavaBalaRanks(rows, numerals)
  const totals = rows.map((r) => r.total / 60)
  const collide = rankCollisions(totals, 2)
  const deducted = deductedLabels(lays.map((l) => l.layout), BB_PARTS)
  const system = settingInForce(chart, 'strength.bhavaBala.bhavaSystem')
  // The engine judges Bhāva bala only as part of the whole record (`strength`: no bhāva has a key of its own), and every
  // bhāva's total moves with the Lagna, as does the sign of its madhya: each total, rank and sign takes the mark, the
  // bhāva's number never. The bars keep their ink (a picture of the working chart); every title in the row, the bar's
  // and the row head's included, takes the mark (SCOPE C143).
  const v = varies(chart, 'strength')
  const tip = (own: string | undefined): string | undefined => (v ? variesTip(own) : own)
  return (
    <section className="panel st-bb" aria-labelledby={headId}>
      <PanelHead id={headId} iast="Bhāva bala" deva="भावबल" note={`${system ? `${system.label} bhāvas · ` : ''}rūpas`} varies={v} />
      <table className="st-bars bb">
        <colgroup>
          <col className="c-g" />
          <col className="c-bar" />
          <col className="c-n" />
          <col className="c-rank" />
        </colgroup>
        <thead>
          <tr>
            <th scope="col">
              <Txt>Bhāva</Txt>
            </th>
            <th scope="col" className="axis">
              <span className="visually-hidden"><Txt>Components, rūpa</Txt></span>
              <StrengthAxis domain={domain} ticks={ticks} format={(t) => axisLabel(t, numerals)} />
            </th>
            <th scope="col" className="r">
              Total
            </th>
            <th scope="col" className="r">
              Rank
            </th>
          </tr>
        </thead>
        <tbody>
          {lays.map(({ r, parts, layout }, i) => {
            const head = `Bhāva ${n(r.bhava)}: ${signHeadTip(r.sign, mode, display)}`
            const rankTip = rankTitle(collide, i, totals, 'total', '', numerals)
            return (
              <tr key={r.bhava}>
                <th scope="row" title={tip(head)}>
                  <span className="bh">{n(r.bhava)}</span>
                  <Varies on={v} own={head}>
                    <SignShort s={r.sign} className="gname" />
                  </Varies>
                </th>
                <td className="bar">
                  <StrengthBar layout={layout} domain={domain} ticks={ticks} title={tip(`Bhāva ${n(r.bhava)}: ${parts.map((x) => `${x.label} ${f2(x.value)}`).join(', ')}; total ${f2(r.total / 60)}`)} />
                </td>
                <td className="r t1">
                  <Varies on={v}>{f2(r.total / 60)}</Varies>
                </td>
                <td className="r rank" title={tip(rankTip)}>
                  <Varies on={v} own={rankTip}>
                    {ranks[i]}
                  </Varies>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
      <StrengthLegend parts={BB_PARTS} deduction={deducted.length ? `Negative ${deducted.join(' and ')}, deducted` : undefined} />
      <RankNote groups={collide} values={totals} what="totals" unit="" name={(i) => [`bhāva ${n(rows[i]?.bhava ?? i + 1)}`]} />
    </section>
  )
}

function Vimshopaka({ chart }: { chart: ChartResult }): React.JSX.Element | null {
  const { f2, n, num } = useFigures()
  const sel = useSelectedGraha()
  const headId = useId()
  const vs = chart.vargas.vimshopaka
  const grahas = PLANET_IDS.filter((p) => SCHEMES.some((s) => vs[s.key][p]))
  // Each score over the birth day by the one lookup the Vargas view and the strata read (vargaView `vimshopakaDay`;
  // ruling C7): under a known time the score; under an unknown time VA2's day range, printed plain (`9.15–14.00`), the
  // score alone where the day holds it, and `undetermined` in the shared mark where the engine gives none. None prints
  // the working moment's score: one number misstates an unknown-time chart. The tag only where a cell is undetermined.
  const vr = variesOf(chart)
  const dayOf = (scheme: VimshopakaScheme, p: PlanetId): VimshopakaDay | null => vimshopakaDay(chart, scheme, p, vr)
  const text = (sd: DayRange | null): string => (sd === null ? UNDETERMINED : sd.lo === sd.hi ? f2(sd.lo) : num(scoreDayText(sd)))
  const days = grahas.flatMap((p) => SCHEMES.map((s) => dayOf(s.key, p))).filter((d): d is VimshopakaDay => d !== null)
  const v = days.some((d) => d.score === null)
  // the figures' column takes the widest figure (a range is wider than a score), one width in every column, so the four
  // bar tracks stay one width and their lengths compare
  const figW = Math.max(40, ...days.map((d) => Math.ceil(kitMeasure(text(d.score), 12, 400)) + 1))
  // the UNVERIFIED Viṃśopaka settings in force, named with their Badges under the head as the Vargas table's note names
  // them (SCOPE C151, C142): the scores below are those settings' (U6 §2.3)
  const rules = unverifiedRules(chart.settings.vargas.vimshopaka)
  if (grahas.length === 0) return null
  // The Vargas view's Viṃśopaka bars (DESIGN §5 `.vb`): one quantity, one drawing on both tabs, the day's span included.
  return (
    <section className="panel st-vs" aria-labelledby={headId}>
      <PanelHead id={headId} iast="Viṃśopaka bala" deva="विंशोपक" note={num('of 20 · ticks at 5, 10 and 15')} varies={v} variesTitle={VARIES_MARKED} />
      {rules.length > 0 && (
        <p className="h-note st-vs-rules">
          Rules in force: <RuleItems rules={rules} />.
        </p>
      )}
      <table className="ptable st-vst" style={{ '--vs-fig': `${figW}px` } as CSSProperties}>
        <colgroup>
          <col className="c-g" />
          {SCHEMES.map((s) => (
            <col key={s.key} className="c-vs" />
          ))}
        </colgroup>
        <thead>
          <tr>
            <th scope="col">Graha</th>
            {SCHEMES.map((s) => (
              <th scope="col" key={s.key}>
                <span lang="sa-Latn">{s.label}</span> <span className="t3">{n(s.count)}</span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {grahas.map((p) => (
            <tr key={p} className={sel === p ? 'sel' : undefined}>
              <GrahaCell p={p} />
              {SCHEMES.map((s) => {
                const d = dayOf(s.key, p)
                if (!d)
                  return (
                    <td key={s.key}>
                      <None />
                    </td>
                  )
                const sd = d.score
                const grades = d.grades === null ? UNDETERMINED : d.grades.map((g) => GRADE_WORDS[g] ?? g).join(' or ')
                const said = sd === null ? UNDETERMINED : sd.lo === sd.hi ? `${f2(sd.lo)} of ${n(20)}` : `${num(truncFixed(sd.lo, 2))} to ${num(truncFixed(sd.hi, 2))} of ${n(20)} over the birth day`
                return (
                  <td key={s.key} className={sd === null ? 'is-varies' : undefined}>
                    <span className="vb" title={`${s.label}: ${said}, ${grades}`}>
                      <MiniBar value={sd?.lo ?? null} to={sd && sd.lo < sd.hi ? sd.hi : undefined} max={20} every={5} />
                      <span className="v">
                        {sd === null ? (
                          // the shared mark with its own title: no value is shown, so not the varies mark's (W16)
                          <span className="st-undet vy" title={UNDETERMINED_TITLE}>
                            {UNDETERMINED}
                          </span>
                        ) : sd.lo === sd.hi ? (
                          f2(sd.lo)
                        ) : (
                          <span className="st-rng" title={num(scoreRangeTitle(sd))}>
                            {num(scoreDayText(sd))}
                            <span className="visually-hidden"> over the birth day</span>
                          </span>
                        )}
                      </span>
                    </span>
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  )
}
