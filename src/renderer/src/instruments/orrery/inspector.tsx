/**
 * The Pañcāṅga Orrery's inspector sections (INSTRUMENTS T1-01 Readout, States and Tests; INSTRUMENTS-PORT §6.7 S15-A1;
 * docs/spec/redesign/IN-orrery.md §3), on the Pañcāṅga view:
 * - Selected cell: the cell a click or Enter selected on the dial or in the limb list, with its span (§5, ruling C70;
 *   model.ts `selectedLine`), or how to select one;
 * - Cells at the instant: the nakṣatra, the pāda and the yoga at the instant, each with its span printed from whole
 *   arc-seconds (ruling R-D), the yoga `avoided` where it is Vyatīpāta or Vaidhṛti (ruling R-C; model.ts `cellLines`);
 * - Kṣaya and vṛddhi: the cycles' udaya words the readout's line 3 and line 4 shorten or leave out: part (i) in its
 *   long form only (`tithi, yoga: not classified (a day of the cycle has no sunrise)`, never a short form and never
 *   `no udaya`, R-T), every kṣaya and vṛddhi element of the classified cycles with its sunrises, the ended ones
 *   included (`past`), each cycle's end, and each near sunrise (model.ts `udayaLines`: the spoken list's lines in the
 *   page's names and numerals, which under Latin labels and numerals are the spoken list's own words).
 * The card publishes each section's lines per tab as it reads them (`publishOrrerySelected`, `publishOrreryCells`,
 * `publishOrreryInspector`);
 * the sections read them, so they state nothing the card has not. The lines are visible text in the label mode's names,
 * each run tagged for its script (`ScriptTxt`: Devanagari `sa-Deva`, IAST `sa-Latn`).
 */
import { useSyncExternalStore } from 'react'
import { registerInspectorSection, type InspectorSectionProps } from '../kit/inspector'
import { pendingText } from '../kit/pending'
import { ScriptTxt } from '../ui/ScriptTxt'
import { LABEL, ORRERY_ID } from './data'

/** A section's lines, each run tagged for its script (IN-orrery §3: a Devanagari name `sa-Deva`, as the limb list's). */
export function InspectorLines({ lines }: { lines: readonly string[] }): React.JSX.Element {
  return (
    <ul className="orr-ins">
      {lines.map((l, i) => (
        <li key={i}>
          <ScriptTxt>{l}</ScriptTxt>
        </li>
      ))}
    </ul>
  )
}

/**
 * A section's lines per tab (null: the record it reads still computing; none yet: the card has not published, which a
 * cold mount shows for one frame, its section rendering before the card's layout effect), and who listens. With no
 * place the view publishes its own words.
 */
function linesStore(): {
  publish: (tabId: string, lines: readonly string[] | null | undefined) => void
  Body: (p: { tabId: string; pending: string }) => React.JSX.Element
} {
  const byTab = new Map<string, readonly string[] | null>()
  const listeners = new Set<() => void>()
  const subscribe = (f: () => void): (() => void) => {
    listeners.add(f)
    return () => listeners.delete(f)
  }
  return {
    publish: (tabId, lines) => {
      const was = byTab.get(tabId)
      if (lines === undefined) byTab.delete(tabId)
      else if (was !== undefined && was !== null && lines !== null && was.length === lines.length && was.every((l, i) => l === lines[i])) return
      else byTab.set(tabId, lines)
      for (const f of listeners) f()
    },
    Body: function OrreryLines({ tabId, pending }) {
      const lines = useSyncExternalStore(subscribe, () => byTab.get(tabId))
      if (!lines)
        return (
          <ul className="orr-ins">
            <li className="t3">{pending}</li>
          </ul>
        )
      return <InspectorLines lines={lines} />
    },
  }
}

const SEL = linesStore()
const CELLS = linesStore()
const UDAYA = linesStore()

/** The selection section's words with no cell selected (and before the card has published). */
export const SEL_NONE = 'None: click a cell, or press Enter on a ring or a limb row'

/** A tab's selected cell (`SEL_NONE` with none); `undefined` when the card (or the view's no-place line) leaves it. */
export const publishOrrerySelected = SEL.publish

/** A tab's cells at the instant (null while the day record computes); `undefined` when the card leaves it. */
export const publishOrreryCells = CELLS.publish
/** A tab's udaya lines (null while PA2 computes); `undefined` when the card (or the view's no-place line) leaves it. */
export const publishOrreryInspector = UDAYA.publish

function SelectedSection({ tabId }: InspectorSectionProps): React.JSX.Element {
  return <SEL.Body tabId={tabId} pending={SEL_NONE} />
}

function CellsSection({ tabId }: InspectorSectionProps): React.JSX.Element {
  return <CELLS.Body tabId={tabId} pending={pendingText(LABEL.day)} />
}

function UdayaSection({ tabId }: InspectorSectionProps): React.JSX.Element {
  return <UDAYA.Body tabId={tabId} pending={pendingText(LABEL.pa2)} />
}

registerInspectorSection({
  id: `${ORRERY_ID}.sel`,
  title: 'Selected cell',
  order: 48,
  applies: (p) => p.section === 'panchanga',
  Body: SelectedSection,
})

registerInspectorSection({
  id: `${ORRERY_ID}.cells`,
  title: 'Cells at the instant',
  order: 49,
  applies: (p) => p.section === 'panchanga',
  Body: CellsSection,
})

registerInspectorSection({
  id: `${ORRERY_ID}.udaya`,
  title: 'Kṣaya and vṛddhi',
  order: 50,
  applies: (p) => p.section === 'panchanga',
  Body: UdayaSection,
})
