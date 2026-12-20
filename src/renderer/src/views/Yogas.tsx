/**
 * The Yogas view (view bar 6; docs/spec/redesign/S2.md, owner S2): the `core@1` catalogue as a traditional list and
 * condition table (Combinations), and the functional natures of BPHS ch. 34 for the Lagna (Functional natures), the two
 * chosen in the view bar's slot as Strength's Ṣaḍbala / Aṣṭakavarga.
 *
 * Engine values only (D24): every word comes from `model/yogas.ts` lookups over the engine's ids; the view evaluates
 * no condition, decides no presence, counts nothing and grades nothing. No score and no prose: the only number about
 * yogas is the engine's `presentCount`, and the only sentences are the rule's source notes.
 *
 * `PanelHead`, `VariesTag`, `GrahaBtn` and `SignText` are copies of `views/Jaimini.tsx`'s local functions (S2 §3.4), and
 * the `--fill` measure is Overview's (S2 §3.3), copied, not imported: neither file is S2's.
 */
import { Fragment, useCallback, useId, useLayoutEffect, useRef, useState, type Dispatch, type ReactNode, type SetStateAction } from 'react'
import type { ChartResult, FunctionalPlanet, PlanetId, YogaResultItem, YogaRuleCheck } from '@shared/types'
import { PLANET_IDS } from '@shared/types'
import { toNumerals } from '@shared/format'
import { Icon } from '../components/Icon'
import { Ab, GrahaShort, SignShort, useNamesOnly } from '../components/NameForms'
import { factVaries, VARIES_SR, VARIES_TITLE } from '../components/planetFacts'
import { Badge, Chevron, Nm, Segmented, SrText, Txt } from '../components/ui'
import { chartsForm, grahaName, grahaTitle, signTitle } from '../model/nameForms'
import { dignityLabel, langOf, pointAbbr, sanskritMode, signAbbr, signName } from '../model/names'
import * as Y from '../model/yogas'
import { ViewBarSlot } from '../shell/ViewBar'
import { sectionDef } from '../shell/viewRegistry'
import { useWorkspace } from '../shell/workspace'
import { useApp, useSelection, useSelectionOnly } from '../state'
import { setView, tabIdOf, useInstrumentView } from '../instruments/kit/bus'
import { CARD_PAD_X, EDGE_FLOOR, figurePlace, tierOf, YOGA_ID, YOGA_SURFACE } from '../instruments/yoga/model'
import { useCollapsed } from '../instruments/ui/InstrumentCard'
import { YogaFigures } from '../instruments/yoga/YogaFigures'
import { requestSettingsSection } from './Settings'

type ViewProps = { chart: ChartResult; sub?: string; onSub?: (s: string) => void; idPrefix: string }

/** Facts the birth time decides, on an unknown-time chart (unknown-time UT-7, `ChartResult.indeterminate`). */
const varies = (chart: ChartResult, key: string): boolean => chart.indeterminate?.includes(key) === true

/** The focused graha, when the app's focus object is one of the nine (S2 §9); else null. */
function useFocusedGraha(): PlanetId | null {
  const { selection } = useSelectionOnly()
  return selection?.kind === 'graha' && Y.isGraha(selection.code) ? selection.code : null
}

/** Opens Settings on the yogas section (as `views/Vargas.tsx` opens its own). */
function useOpenYogaSettings(): () => void {
  const ws = useWorkspace()
  return () => {
    requestSettingsSection('calc:yogas')
    ws.dispatch({ t: 'overlay', overlay: { kind: 'settings' } })
  }
}

/**
 * The section: the view bar's slot (the `Yoga detail` segment where column 2 shows one card at a time, then the
 * sub-view switch, `Segmented`, small, "Yogas view"), then the page. The Disputed disclosure's state is kept here, so a
 * switch to Functional natures and back keeps it (and React `Activity` keeps it across tab switches). The selected yoga
 * is the Yoga Figures instrument's reference, kept per chart tab in the instrument bus (IN-yoga §7, R-Q), and so is
 * column 2's segment where the figure and the conditions card do not both fit (IN-yoga §1: `segment` 'figure', else
 * Conditions); a page outside a chart tab (no tab id) keeps both here.
 */
export function Yogas({ chart, sub, onSub, idPrefix }: ViewProps): React.JSX.Element {
  const subs = sectionDef('yogas').subs ?? []
  const cur = sub === 'natures' ? 'natures' : 'list'
  const tabId = tabIdOf(idPrefix)
  const busKey = useInstrumentView(tabId, YOGA_ID).reference ?? null
  const [ownKey, setOwnKey] = useState<string | null>(null)
  const selKey = tabId ? busKey : ownKey
  // a yoga change clears Show how's step (`mode`), so a yoga picked again starts at rest (IN-yoga §13.4); the yoga shown
  // picked again never reaches here (`Combinations`)
  const setSelKey = useCallback((k: string) => (tabId ? setView(tabId, YOGA_ID, { reference: k, mode: undefined }) : setOwnKey(k)), [tabId])
  const busSeg = useInstrumentView(tabId, YOGA_ID).segment
  const [ownSeg, setOwnSeg] = useState<Col2>('conditions')
  const seg: Col2 = tabId ? (busSeg === 'figure' ? 'figure' : 'conditions') : ownSeg
  const setSeg = useCallback((v: Col2) => (tabId ? setView(tabId, YOGA_ID, { segment: v === 'figure' ? 'figure' : undefined }) : setOwnSeg(v)), [tabId])
  const [readingsOpen, setReadingsOpen] = useState(false)
  // the figure's place, measured by Combinations from its row, and the figure card's collapse (the kit's one state for
  // every mounted card of the surface): where column 2 shows one card at a time, the `Yoga detail` segment stands in the
  // view bar (IN-yoga §1)
  const [place, setPlace] = useState<FigPlace>({ place: 'segment', s: EDGE_FLOOR })
  const figCollapsed = useCollapsed(YOGA_SURFACE, YOGA_ID)
  const detail = cur === 'list' && (chart.yogas?.yogas.length ?? 0) > 0 && place.place !== 'stacked' && !figCollapsed
  return (
    <>
      <ViewBarSlot>
        {/* One root for the slot's two segments (IN-yoga §1, A8), its items set with no gap, so the divider stands 8 px
            from each (as Vargas'). The `Yoga detail` segment comes first, so the `Yogas view` segment at the slot's end
            stands where it stood when the other goes (Functional natures, the figure collapsed, the stacked tier), as
            Dashas keeps its Lanes segment first. */}
        <div className="view-yogas yo-vb">
          {detail && (
            <div className="yo-seg">
              <Segmented label="Yoga detail" small value={seg} onChange={setSeg} options={COL2_OPTIONS} />
              <span className="vdiv" aria-hidden="true" />
            </div>
          )}
          <Segmented label="Yogas view" small value={cur} onChange={(v) => onSub?.(v)} options={subs.map((s) => ({ value: s.id, label: <Txt>{s.label}</Txt> }))} />
        </div>
      </ViewBarSlot>
      <div className="view-yogas yo-root">
        {cur === 'natures' ? (
          <Natures chart={chart} />
        ) : (
          <Combinations chart={chart} idPrefix={idPrefix} selKey={selKey} onSelect={setSelKey} readingsOpen={readingsOpen} onReadings={setReadingsOpen} seg={seg} onSeg={setSeg} place={place} onPlace={setPlace} figCollapsed={figCollapsed} />
        )}
      </div>
    </>
  )
}

// ---------------------------------------------------------------------------------------------------
// Shared pieces (copied from views/Jaimini.tsx, S2 §3.4)
// ---------------------------------------------------------------------------------------------------

/** The neutral mark of a panel or row whose values depend on the unknown birth time (the chart banner promises it). */
function VariesTag({ short }: { short?: boolean }): React.JSX.Element {
  return (
    <span className="tag varies" title="The birth time is unknown: these values are the working chart’s, and they change with the birth time.">
      {short ? 'varies' : 'varies with birth time'}
    </span>
  )
}

/**
 * A panel's head: the IAST name or an English title with its Devanagari gloss (and, for a yoga, its instance in
 * text-2), the unknown-time tag, a note, and the card's control at the head's right end.
 */
function PanelHead({ id, iast, title, deva, after, note, noteTitle, varies: v, children }: { id: string; iast?: string; title?: ReactNode; deva?: string; after?: ReactNode; note?: ReactNode; noteTitle?: string; varies?: boolean; children?: ReactNode }): React.JSX.Element {
  return (
    <header className="yo-head">
      <h2 id={id}>
        {iast ? <span lang="sa-Latn">{iast}</span> : title}
        {deva && (
          <>
            {/* A space the eye does not see parts the name from its gloss in the accessible name ("Yoga योग"). */}
            <span className="visually-hidden"> </span>
            <span className="deva-gloss" lang="sa-Deva">
              {deva}
            </span>
          </>
        )}
        {after}
      </h2>
      {v && <VariesTag />}
      {note && (
        <span className="h-note" title={noteTitle}>
          {typeof note === 'string' ? <Txt>{note}</Txt> : note}
        </span>
      )}
      {children && <div className="yo-actions">{children}</div>}
    </header>
  )
}

/**
 * A graha as `Su Sun` (`Su Sūrya` in IAST; the name alone in Devanagari): a 24 px button that focuses it app-wide.
 * `varies` (a participant the unknown birth time can change, S2 §4.2): its words drawn as a value the birth time decides
 * (`.yo-varies`), its title led by the varies title, and ", varies with birth time" ending its accessible name. Hovered,
 * it sets the tab's shared hover, which the Yoga Figures chart marks; the chart's hover of its graha marks it back
 * (`data-linked`), and a hover never selects (IN-yoga §7, T-LINK).
 */
function GrahaBtn({ p, varies: v = false }: { p: PlanetId; varies?: boolean }): React.JSX.Element {
  const { display, mode } = useApp()
  const { selection, select, hover, setHover } = useSelection()
  const solo = useNamesOnly()
  const on = selection?.kind === 'graha' && selection.code === p
  const linked = hover?.kind === 'graha' && hover.code === p
  const ab = pointAbbr(p, display)
  const title = solo ? chartsForm(grahaTitle(p, mode), ab, grahaName(p, mode)) : grahaTitle(p, mode)
  const words = solo ? (
    <Nm className="gname solo">{grahaName(p, mode)}</Nm>
  ) : (
    <>
      <Ab className="gab">{ab}</Ab>
      <Nm className="gname">{grahaName(p, mode)}</Nm>
    </>
  )
  return (
    <button
      type="button"
      className="yo-g"
      data-graha={p}
      data-varies={v || undefined}
      {...(linked ? { 'data-linked': '' } : {})}
      aria-pressed={on}
      title={v ? `${VARIES_TITLE} ${title}` : title}
      onClick={() => select(on ? null : { kind: 'graha', code: p })}
      onMouseEnter={() => setHover({ kind: 'graha', code: p })}
      onMouseLeave={() => setHover(null)}
    >
      {v ? (
        <>
          <span className="yo-varies vy">{words}</span>
          <span className="visually-hidden">{VARIES_SR}</span>
        </>
      ) : (
        words
      )}
    </button>
  )
}

/** A sign as `Sg Sagittarius` (`Sg Dhanus` in IAST), in the label mode; in Devanagari the name alone. */
function SignText({ s }: { s: number }): React.JSX.Element {
  const { display, mode } = useApp()
  const ab = signAbbr(s, display.labels.script)
  const name = signName(s, mode)
  const solo = useNamesOnly()
  if (solo)
    return (
      <span className="sg" title={chartsForm(signTitle(s, mode), ab, name)}>
        <b>
          <Nm className="solo">{name}</Nm>
        </b>
      </span>
    )
  return (
    <span className="sg" title={signTitle(s, mode)}>
      <b>
        <Ab>{ab}</Ab>
      </b>
      {name !== ab && (
        <>
          {' '}
          <Nm>{name}</Nm>
        </>
      )}
    </span>
  )
}

/**
 * Copy with graha runs (`GrahaShort`), ordinals in the numerals in force, and "tārāgraha" with its title; a sign by its
 * name in the label mode (as the by-verdict head's "Mīna Lagna") and a functional flag by its name in the label mode's
 * Sanskrit script (as the Derivation card's flag rows), for functional §2.9's notes (S2 §5.2). A graha run the sentence
 * qualifies itself (`bare`: "a waning Moon owning a kendra", "the Libra Moon") is a noun of the prose, not a label: the
 * Latin label modes write it by its name in the mode ("Moon", IAST "Candra"), never the abbreviation an adjective would
 * clip ("a waning Mo"); in Devanagari it is the name, as every graha run is (`GrahaShort`). A graha run read from the
 * Lagna (`lagna`: a Viparīta label's 6th, 8th or 12th lord) is drawn as the Value it restates when `lagnaVaries` (the
 * engine's `houses` indeterminate, ruling W14): the shared varies mark, `data-varies="lagna"`; the cell holding it
 * carries the title and the spoken words (`ConditionTable`).
 */
function Parts({ parts, lagnaVaries = false }: { parts: readonly Y.Part[]; lagnaVaries?: boolean }): React.JSX.Element {
  const { display, mode } = useApp()
  const numerals = display.format.numerals
  return (
    <>
      {parts.map((x, i) => {
        if (typeof x === 'string') return <Txt key={i}>{x}</Txt>
        if ('g' in x && x.lagna && lagnaVaries)
          return (
            <span key={i} className="yo-varies vy" data-varies="lagna" title={VARIES_TITLE}>
              <GrahaShort p={x.g} />
            </span>
          )
        if ('g' in x) return x.bare && mode !== 'hi' ? <Nm key={i}>{grahaName(x.g, mode)}</Nm> : <GrahaShort key={i} p={x.g} />
        if ('la' in x) return <LagnaName key={i} la={x.la} />
        if ('o' in x) return <Fragment key={i}>{Y.partPlain(x, numerals)}</Fragment>
        if ('tara' in x)
          return (
            <span key={i} className="tara" title={Y.TARA_TITLE}>
              <Txt>{x.tara}</Txt>
            </span>
          )
        if ('s' in x) return <Nm key={i}>{signName(x.s, mode)}</Nm>
        if ('f' in x)
          return (
            <Nm key={i} mode={sanskritMode(mode)}>
              {Y.flagName(x.f, mode)}
            </Nm>
          )
        return <Fragment key={i}>{toNumerals(x.num, numerals)}</Fragment>
      })}
    </>
  )
}

/**
 * The Lagna by its name in the label mode's Sanskrit script (`Y.lagnaText`): "the Lagna" in the English and IAST modes,
 * `लग्न` in Devanagari, as the chart header ("मीन लग्न") and the inspector's Kuja line ("from लग्न") write it.
 */
function LagnaName({ la = 'Lagna' }: { la?: 'the Lagna' | 'Lagna' }): React.JSX.Element {
  const { mode } = useApp()
  const t = Y.lagnaText(la, mode)
  return (
    <>
      {t.article}
      <Nm mode={t.script}>{t.name}</Nm>
    </>
  )
}

/**
 * A value the unknown birth time decides, as the Vargas and Overview views draw one (`.yo-varies`, the shared varies mark
 * `.vy`: text-3, a dotted underline at the shared depth, W16, W18); the run that holds it says so in its title and to a
 * screen reader (`VARIES_SR`).
 */
function Varies({ on, children }: { on: boolean; children: ReactNode }): React.JSX.Element {
  return on ? <span className="yo-varies vy">{children}</span> : <>{children}</>
}

/**
 * The empty value (ruling W15, S2 §6.6): a fact value or a table cell with nothing to show is a "—" in text-3, hidden from
 * a screen reader, which hears "none" in its place (`SrText`: left out of a copy, which holds the "—" that is seen). One
 * token across the view: never a blank, never the word "none" beside a "—" on the same card (QA final2/663: Grahas read
 * "none" above Placed "—" and Functional "—"). `title`: why it is empty (§6.6: "Not counted from itself"). `varies`: an
 * empty value the unknown birth time decides (an absent item's Grahas, Placed and Functional when the engine says its
 * participants can vary; an empty by-verdict row when the engine's `functional` is indeterminate) keeps the varies mark,
 * as any value the birth time decides: the "—" is the shared mark itself (`.yo-varies vy`, titled), so beside other
 * marks in one run it stands at their depth (W18: the depth is set per parent), and it holds ", varies with birth time"
 * after "none", unless the run that holds it speaks once for all its marks (`sr={false}`). The spoken words stay inside
 * the one element so a dd's empty value is one item on one line (a sibling, absolutely placed, measured as a second line
 * 11 px in: e2e yogas.mjs `ddLineStarts`, the by-verdict Slightly auspicious and Yogakāraka rows).
 */
function NoValue({ title, varies: v = false, sr = true }: { title?: string; varies?: boolean; sr?: boolean }): React.JSX.Element {
  const dash = (
    <>
      <span aria-hidden="true">—</span>
      <SrText>none</SrText>
    </>
  )
  if (!v)
    return (
      <span className="t3" title={title}>
        {dash}
      </span>
    )
  return (
    <span className="t3 yo-varies vy" title={title ? `${VARIES_TITLE} ${title}` : VARIES_TITLE}>
      {dash}
      {sr && <span className="visually-hidden">{VARIES_SR}</span>}
    </span>
  )
}

/** Grahas as `GrahaShort` runs joined by `sep` ("Ma–Ve", "Mo, Ve"). */
function GrahaList({ list, sep }: { list: readonly PlanetId[]; sep: string }): React.JSX.Element {
  return (
    <>
      {list.map((p, i) => (
        <Fragment key={p}>
          {i > 0 && sep}
          <GrahaShort p={p} />
        </Fragment>
      ))}
    </>
  )
}

/** The error well (DESIGN §5 Empty state): the `--negative` warn icon and a sentence that says what to do next. */
function ErrorWell({ text }: { text: string }): React.JSX.Element {
  return (
    <div className="empty-well is-error">
      <Icon name="warn" size={14} />
      <p>{text}</p>
    </div>
  )
}

/** A 24 px text button that opens Settings on the yogas section. */
function ChangeButton({ label, ariaLabel }: { label: string; ariaLabel: string }): React.JSX.Element {
  const open = useOpenYogaSettings()
  return (
    <button type="button" className="yo-btn" aria-label={ariaLabel} onClick={open}>
      {label}
    </button>
  )
}

// ---------------------------------------------------------------------------------------------------
// Combinations (S2 §4)
// ---------------------------------------------------------------------------------------------------

/** The segment's options (IN-yoga §1): the traditional card first. */
const COL2_OPTIONS: readonly { value: Col2; label: ReactNode }[] = [
  { value: 'conditions', label: 'Conditions' },
  { value: 'figure', label: 'Yoga Figures' },
]

/** Column 2's segment (IN-yoga §1): the conditions card or the Yoga Figures card. */
type Col2 = 'conditions' | 'figure'

/** The figure's place and edge (IN-yoga §1, `figurePlace`). */
type FigPlace = ReturnType<typeof figurePlace>

/**
 * The withheld figure's closing sentence (IN-yoga §1, IK.md §7): the companion is the Conditions card, named as a card
 * and where it stands: behind the segment, above the figure in the stacked tier, below it beside a collapsed figure.
 */
const COMPANION = {
  figure: { sentence: "The Conditions card is the engine's output." },
  above: { sentence: "The Conditions card above is the engine's output." },
  below: { sentence: "The Conditions card below is the engine's output." },
} as const

/**
 * The list card and column 2 (IN-yoga §1), in one row exactly the workspace's remaining content height (`--fill`, as
 * Overview's canvas): the listbox scrolls inside its card, the conditions card's body inside its card. The `Yoga detail`
 * segment stands in the view bar before the `Yogas view` segment (A8; the section draws both), so column 2's card starts
 * at the row's top and the row's card titles keep one baseline (C58); it shows the conditions card (its default, I1:
 * tradition first) or the Yoga Figures card, the chart's edge from the row's height and column 2's width
 * (`figurePlace`, measured with `--fill` and handed to the section, `onPlace`). Collapsed (I1), the figure card is its
 * title row above the conditions card, which takes the rest of the column; the segment stands aside until the card is
 * expanded again, which shows the figure. Stacked: the conditions card, then the figure card, each at its natural height
 * (I1: tradition first at every size).
 */
function Combinations({ chart, idPrefix, selKey, onSelect, readingsOpen, onReadings, seg, onSeg, place, onPlace, figCollapsed }: { chart: ChartResult; idPrefix: string; selKey: string | null; onSelect: (k: string) => void; readingsOpen: boolean; onReadings: (o: boolean) => void; seg: Col2; onSeg: (v: Col2) => void; place: FigPlace; onPlace: Dispatch<SetStateAction<FigPlace>>; figCollapsed: boolean }): React.JSX.Element {
  const rowRef = useRef<HTMLDivElement>(null)
  // the figure card's collapse (`figCollapsed`, IN-yoga §1): the kit's one state for every mounted card of the surface
  // (a state storage refused to keep included), read by the section, so the column and the view bar change in the same
  // render as the card, and in every other chart tab's view when it shows; Expand shows the figure again
  const onFigureCollapse = (collapsed: boolean): void => {
    if (!collapsed) onSeg('figure')
  }
  // Overview.tsx's `--fill` (S2 §3.3): the row is the workspace's content height below its own top. A shown tab's host
  // joins the document before its content's layout effects run (C147), so the first measure finds the workspace; it is
  // still looked up on every measure, so a row measured out of the document is measured again by its own resize once
  // it joins.
  //
  // A hidden page (another section, another chart tab, the Settings route: React `Activity` unmounts this effect) drops
  // its measure, so it shows again at the 360 px floor and is measured from there, never at the old height. The old
  // height is stale whenever the workspace got shorter meanwhile: the Settings round trip of Change rule adds a line to
  // the "saved with other settings" banner, and the first layout after it overflowed the workspace by 13 px. That frame
  // never paints (the measure follows in the same frame), but the workspace's scrollbar, there since the long Settings
  // page, stayed after the overflow went (QA S2-q1: the cards 11 px narrower at 1440 × 900 with the Raman variant).
  useLayoutEffect(() => {
    const el = rowRef.current
    if (!el) return
    let ws: HTMLElement | null = null
    const ro = new ResizeObserver(() => fit())
    const fit = (): void => {
      const host = el.closest<HTMLElement>('.workspace')
      if (host !== ws) {
        if (ws) ro.unobserve(ws)
        ws = host
        if (ws) ro.observe(ws)
      }
      if (!ws || !el.getClientRects().length) {
        el.style.removeProperty('--fill') // detached or a hidden tab: measured when it shows
        return
      }
      // The workspace's height as laid out (to 1/64 px), not `clientHeight`, which is rounded to a whole pixel: under the
      // two-line banner the workspace is 650.5 px high, `clientHeight` said 651, and the row measured from it ended half
      // a pixel past the content box, enough for the workspace's auto scrollbar (QA S2-q1, the Raman render at 1440).
      const cs = getComputedStyle(ws)
      const wr = ws.getBoundingClientRect()
      const inner = wr.height - (parseFloat(cs.borderTopWidth) || 0) - (parseFloat(cs.borderBottomWidth) || 0)
      const pb = parseFloat(cs.paddingBottom) || 0
      const top = el.getBoundingClientRect().top - wr.top - ws.clientTop + ws.scrollTop
      el.style.setProperty('--fill', `${Math.max(0, Math.floor(inner - pb - top))}px`)
      // the figure's place and edge (IN-yoga §1) from the row as now laid out: the tier is the view root's container
      // width (the tiers' container queries), the height the row's own (unused when stacked: each card at its natural
      // height); the same place keeps the same object, so a resize that changes neither re-renders nothing
      const col2 = el.querySelector<HTMLElement>(':scope > .yo-col2')
      const rootW = el.parentElement?.getBoundingClientRect().width ?? 0
      if (col2) {
        const next = figurePlace(el.getBoundingClientRect().height, tierOf(rootW), col2.getBoundingClientRect().width - CARD_PAD_X)
        onPlace((p) => (p.place === next.place && p.s === next.s ? p : next))
      }
    }
    ro.observe(el)
    fit()
    return () => {
      ro.disconnect()
      el.style.removeProperty('--fill')
    }
  }, [onPlace])
  const y = chart.yogas
  if (!y) return <ErrorWell text={Y.YOGAS_MISSING} />
  const groups = Y.listGroups(y.yogas)
  // Default and fallback (the key vanished after a settings change): the first Present row, else the first row.
  const sel = y.yogas.find((i) => i.key === selKey) ?? groups.present[0] ?? y.yogas[0] ?? null
  // the yoga shown picked again (a click on its row, ↑ or Home on the first row) changes nothing: its Show how step and
  // its isolated legend row stand, the default yoga's included, which no reference names yet (IN-yoga §13.4)
  const pick = (k: string): void => {
    if (k !== sel?.key) onSelect(k)
  }
  // what column 2 shows: the segment's one card, or both (the figure collapsed above the conditions card; stacked)
  const stacked = place.place === 'stacked'
  const show: Col2 | 'both' = stacked || figCollapsed ? 'both' : seg
  return (
    <div className="yo-row" ref={rowRef}>
      <YogaList chart={chart} idPrefix={idPrefix} groups={groups} sel={sel} onSelect={pick} />
      {sel && (
        <div className="yo-col2" data-place={place.place} data-show={show}>
          {stacked && <ConditionsCard chart={chart} item={sel} readingsOpen={readingsOpen} onReadings={onReadings} />}
          {show !== 'conditions' && <YogaFigures chart={chart} item={sel} s={place.s} companionWhere={COMPANION[show === 'figure' ? 'figure' : stacked ? 'above' : 'below']} tabId={tabIdOf(idPrefix)} onCollapsedChange={onFigureCollapse} />}
          {show !== 'figure' && !stacked && <ConditionsCard chart={chart} item={sel} readingsOpen={readingsOpen} onReadings={onReadings} />}
        </div>
      )}
    </div>
  )
}

/**
 * Scrolls the listbox, and only the listbox, so the option of `key` lies wholly inside its content box and below its
 * group's sticky heading (`revealScrollTop`, model/yogas.ts: `block: 'nearest'`, the least scroll, none when it already
 * shows). Brought up from below, a group's first row lands under its own heading, which shows whole (QA: "Present at
 * the working moment" was cut in half above Sunaphā); the listbox's bottom padding is kept under a row brought up from
 * below, never the card's edge. A hidden tab (no boxes) is left for its next resize.
 */
function revealOption(lb: HTMLElement, key: string | null): void {
  if (key === null || !lb.getClientRects().length) return
  // Only in the row's measured box: a page shown again lays out once at the 360 px floor before its `--fill` comes
  // (Combinations), and a reveal in that box would move the list for nothing. The measure resizes the listbox, which
  // reveals again.
  if (!lb.closest<HTMLElement>('.yo-row')?.style.getPropertyValue('--fill')) return
  const opt = [...lb.querySelectorAll<HTMLElement>('[role="option"]')].find((o) => o.dataset.key === key)
  if (!opt) return
  const cs = getComputedStyle(lb)
  const gh = opt.parentElement?.querySelector<HTMLElement>(':scope > .yo-gh') ?? null
  const ghs = gh ? getComputedStyle(gh) : null
  const edge = lb.getBoundingClientRect().top + lb.clientTop
  const r = opt.getBoundingClientRect()
  lb.scrollTop = Y.revealScrollTop(
    { scrollTop: lb.scrollTop, viewH: lb.clientHeight, padTop: parseFloat(cs.paddingTop) || 0, padBottom: parseFloat(cs.paddingBottom) || 0, scrollH: lb.scrollHeight },
    { top: r.top - edge + lb.scrollTop, h: r.height },
    { h: gh ? gh.getBoundingClientRect().height : 0, stickyTop: ghs?.position === 'sticky' ? parseFloat(ghs.top) || 0 : null },
  )
}

/** The list card (S2 §4.1): Present, then Not present, each in the engine's order; one listbox, one tab stop. */
function YogaList({ chart, idPrefix, groups, sel, onSelect }: { chart: ChartResult; idPrefix: string; groups: { present: YogaResultItem[]; absent: YogaResultItem[] }; sel: YogaResultItem | null; onSelect: (k: string) => void }): React.JSX.Element {
  const { display } = useApp()
  const numerals = display.format.numerals
  const headId = useId()
  const y = chart.yogas!
  // The engine states no count when the birth time is unknown (yogas §5.3): "not counted", drawn as the shared varies
  // mark (ruling W16). No card-wide tag stands beside the title (W14): most rows of the list are decided for the whole
  // birth day, and each row, and each group count, marks its own (S2 §4.1).
  const notCounted = y.presentCount === null
  const countsVary = Y.groupCountsVary(y.presentCount, y.yogas)
  const order = [...groups.present, ...groups.absent].map((i) => i.key)
  // The selected row stays in view inside the listbox (S2 §8 `block: 'nearest'`), and only the listbox scrolls: never
  // `scrollIntoView`, which also scrolls the workspace and every other ancestor. On a selection change (a keyboard move,
  // a click on a half-shown row), on mount (the page is remounted at scrollTop 0 by the switch back from Functional
  // natures) and whenever the listbox's box changes (a window resize, a banner that shortens the workspace): QA S2-q1
  // found the selected row cut by the card's bottom edge after a sub-view switch at 1280 × 800.
  const lbRef = useRef<HTMLDivElement>(null)
  const key = sel?.key ?? null
  const keyRef = useRef(key)
  useLayoutEffect(() => {
    const lb = lbRef.current
    if (!lb) return
    const ro = new ResizeObserver(() => revealOption(lb, keyRef.current))
    ro.observe(lb)
    return () => ro.disconnect()
  }, [])
  useLayoutEffect(() => {
    keyRef.current = key
    if (lbRef.current) revealOption(lbRef.current, key)
  }, [key])
  const onKeyDown = (e: React.KeyboardEvent): void => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || !order.length) return
    const i = sel ? order.indexOf(sel.key) : -1
    let j: number
    if (e.key === 'ArrowDown') j = Math.min(order.length - 1, i + 1)
    else if (e.key === 'ArrowUp') j = Math.max(0, i - 1)
    else if (e.key === 'Home') j = 0
    else if (e.key === 'End') j = order.length - 1
    else return
    e.preventDefault()
    e.stopPropagation()
    onSelect(order[j]!)
  }
  return (
    <section className="panel yo-list" aria-labelledby={headId}>
      <PanelHead
        id={headId}
        iast="Yoga"
        deva="योग"
        note={
          notCounted ? (
            <>
              <span className="yo-varies vy" title={`${Y.NOT_COUNTED_TITLE} ${Y.COUNT_TITLE}`}>
                {Y.countNote(null, numerals)}
              </span>
              <span className="visually-hidden">{VARIES_SR}</span>
            </>
          ) : (
            Y.countNote(y.presentCount, numerals)
          )
        }
        noteTitle={Y.COUNT_TITLE}
      />
      {groups.present.length === 0 && (
        <div className="empty-well yo-none">
          <Icon name="info" size={14} />
          <p>{Y.NO_YOGA_PRESENT}</p>
        </div>
      )}
      {/* The frame takes the card's edges and draws the listbox's focus ring over its sticky headings (yogas.css). */}
      <div className="yo-lbw">
        <div ref={lbRef} className="yo-lb" role="listbox" tabIndex={0} aria-labelledby={headId} aria-activedescendant={sel ? Y.optionId(idPrefix, sel.key) : undefined} onKeyDown={onKeyDown}>
          {groups.present.length > 0 && <YogaGroup present items={groups.present} unknownTime={notCounted} countVaries={countsVary} idPrefix={idPrefix} sel={sel} onSelect={onSelect} />}
          {groups.absent.length > 0 && <YogaGroup present={false} items={groups.absent} unknownTime={notCounted} countVaries={countsVary} idPrefix={idPrefix} sel={sel} onSelect={onSelect} />}
        </div>
      </div>
    </section>
  )
}

/**
 * A group of the listbox under its heading, the plain "Present" / "Not present" (`Y.groupTitle`). Under an unknown birth
 * time each row says whether its own outcome varies (its dotted name, `YogaOption`, ruling W8), and the heading's title
 * says that the rows are grouped at the working moment (`Y.groupHeadTitle`): a heading that said so in its words stood
 * over rows decided for the whole birth day, whose cards read the plain status (QA S2-q1/38). The count is the rows the
 * group holds at the working moment: when some row's outcome can vary (`countVaries`, `Y.groupCountsVary`) it is drawn as
 * the shared varies mark, titled and spoken so (ruling W14: at another instant "Present 7" could read 3 or 10).
 */
function YogaGroup({ present, items, unknownTime, countVaries, idPrefix, sel, onSelect }: { present: boolean; items: readonly YogaResultItem[]; unknownTime: boolean; countVaries: boolean; idPrefix: string; sel: YogaResultItem | null; onSelect: (k: string) => void }): React.JSX.Element {
  const { display } = useApp()
  const id = useId()
  const focused = useFocusedGraha()
  const n = toNumerals(String(items.length), display.format.numerals)
  return (
    <div role="group" aria-labelledby={id} className="yo-grp">
      <div className="yo-gh" title={Y.groupHeadTitle(present, unknownTime) ?? undefined}>
        <span id={id}>{Y.groupTitle(present)}</span>
        {countVaries ? (
          <span className="n" data-varies="true">
            <span className="yo-varies vy" title={VARIES_TITLE}>
              {n}
            </span>
            <span className="visually-hidden">{VARIES_SR}</span>
          </span>
        ) : (
          <span className="n">{n}</span>
        )}
      </div>
      {items.map((it) => (
        <YogaOption key={it.key} item={it} idPrefix={idPrefix} selected={sel?.key === it.key} focused={focused} onSelect={onSelect} />
      ))}
    </div>
  )
}

/**
 * A yoga instance as the list row writes it (`Y.instanceLabel`, ruling W1: the inspector's Flags line formats an instance
 * through the same function): the name in the label mode's Sanskrit script, then the instance's grahas in text-2, each
 * by `GrahaShort` (the abbreviation in the Latin label modes, the name in Devanagari), joined by an en dash. Its text is
 * `Y.instanceText` of the same label (unit test).
 */
export function InstanceName({ label }: { label: Y.InstanceLabel }): React.JSX.Element {
  return (
    <span className="yo-nm">
      <Nm mode={label.name.script}>{label.name.text}</Nm>
      {label.grahas.length > 0 && (
        <span className="yo-inst">
          {' '}
          <GrahaList list={label.grahas} sep={label.sep} />
        </span>
      )}
    </span>
  )
}

/**
 * One row: the relation mark (while a graha is focused), the instance (`InstanceName`), and the tags. Under an unknown
 * birth time a row whose outcome can differ at another instant of the birth date (`Y.presenceVaries`, the engine's
 * decision, ruling W8) draws its name as a value the birth time decides, as its card's status and the inspector's
 * Flags line mark it (`.yo-varies`: text-3, dotted; the row's title led by the varies title; ", varies with birth time"
 * after the name; `data-varies`); a row the engine decides for the whole birth day is plain, as its card is. The
 * `cancelled` tag is part of that outcome (yogas §4.1: whether some listed cancellation applies), so on a row whose
 * outcome can vary it is marked on its frame (`Frame`, rulings W14, W16, W18: at another instant the yoga is absent, or
 * present with no cancellation in force, as Kemadruma's `kendraFromLagna` decides it), spoken once by the row's own
 * ", varies with birth time" (`sr` false). `minor` is fixed by the yoga's id and stays plain; `Unverified` is the
 * shared Badge (W6).
 */
function YogaOption({ item, idPrefix, selected, focused, onSelect }: { item: YogaResultItem; idPrefix: string; selected: boolean; focused: PlanetId | null; onSelect: (k: string) => void }): React.JSX.Element {
  const { mode } = useApp()
  const name = Y.yogaName(item.id)
  const inst = Y.instanceLabel(item, mode)
  const rel = focused ? Y.relationOf(item, focused) : null
  const rule = Y.rulePhrase(item)
  const ruleText = rule ? Y.plainText(rule) : Y.RULE_NOT_DESCRIBED
  const title = name.family ? `${name.family}: ${ruleText}` : ruleText
  const v = Y.presenceVaries(item)
  return (
    <div
      id={Y.optionId(idPrefix, item.key)}
      className="yo-opt"
      role="option"
      aria-selected={selected}
      data-key={item.key}
      data-present={item.present}
      data-related={rel ?? undefined}
      data-varies={v || undefined}
      title={v ? `${VARIES_TITLE} ${title}` : title}
      onClick={() => onSelect(item.key)}
    >
      <span className="yo-mk" aria-hidden="true">
        {rel === 'part' && <span className="mk part" title={Y.RELATION_WORDS.part.title} />}
        {rel === 'named' && <span className="mk named" title={Y.RELATION_WORDS.named.title} />}
      </span>
      {v ? (
        <span className="yo-nmw">
          <span className="yo-varies vy">
            <InstanceName label={inst} />
          </span>
          <span className="visually-hidden">{VARIES_SR}</span>
        </span>
      ) : (
        <InstanceName label={inst} />
      )}
      <span className="yo-tags">
        {Y.cancelled(item) && (
          <Frame on={v} sr={false}>
            cancelled
          </Frame>
        )}
        {item.minor && <span className="tag">minor</span>}
        {inst.unverified && <Badge kind="unverified">Unverified</Badge>}
      </span>
      {rel && rel !== 'none' && <span className="visually-hidden">{Y.RELATION_WORDS[rel].spoken}</span>}
    </div>
  )
}

/** The conditions card (S2 §4.2): facts, the readings, the conditions, the cancellations and the notes. */
function ConditionsCard({ chart, item, readingsOpen, onReadings }: { chart: ChartResult; item: YogaResultItem; readingsOpen: boolean; onReadings: (o: boolean) => void }): React.JSX.Element {
  const { display, mode } = useApp()
  const numerals = display.format.numerals
  const headId = useId()
  const readingsId = useId()
  const name = Y.yogaName(item.id)
  // The head's title is the IAST name with its Devanagari gloss (as every card head); its instance is the list's (W1).
  const inst = Y.instanceLabel(item, mode)
  const rule = Y.rulePhrase(item)
  const disputes = Y.ruleDisputes(item)
  const variant = Y.VARIANT_SETTING[item.id]
  const ruleTitle = Y.ruleInForceTitle(item.id, item.ruleVariant) ?? undefined
  const src = Y.sourceDisplay(item.source)
  const runs = Y.placedRuns(chart, item.participants)
  const fn = chart.functional
  // Unknown birth time: each sign, house and verdict the engine marks indeterminate (unknown-time UT-7) is drawn as the
  // Overview's Grahas table draws the same fact (`cellVaryKeys`: a graha's sign is `bodies.<P>.sign`, its house the
  // `houses`), and the functional verdicts follow `functional` (the Lagna's natures).
  const houseVaries = factVaries(chart, 'houses')
  const fnVaries = factVaries(chart, 'functional')
  // The item's outcome and its participants are marked by the engine's presence-level decision (yogas §4, ruling W8):
  // an item that reads the Lagna but has one outcome all day (Rucaka with Mars in Leo all day) carries no varies tag,
  // no "at the working moment" and no unknown-time sentence; its Lagna-read Values and Results stay dotted below.
  const reason = Y.unknownTimeReason(item)
  const partsVary = Y.participantsVary(item)
  return (
    <section className="panel yo-card" data-yoga={item.key} aria-labelledby={headId}>
      <PanelHead
        id={headId}
        iast={name.known ? name.iast : undefined}
        title={name.known ? undefined : name.iast}
        deva={name.known ? name.deva : undefined}
        after={
          inst.grahas.length > 0 && (
            <span className="yo-hinst">
              {' '}
              <GrahaList list={inst.grahas} sep={inst.sep} />
            </span>
          )
        }
        note={Y.statusText(item)}
        varies={Y.presenceVaries(item)}
      />
      <div className="yo-body">
        <dl className="yo-facts">
          <dt>Rule</dt>
          <dd className="yo-rule" title={ruleTitle}>
            <span className="yo-rtext">{rule ? <Parts parts={rule} /> : Y.RULE_NOT_DESCRIBED}</span>
            {(disputes.length > 0 || variant) && (
              <span className="yo-ctl">
                {disputes.length > 0 && (
                  <button type="button" className="yo-disc" aria-label="Disputed readings of this rule" aria-expanded={readingsOpen} aria-controls={readingsId} onClick={() => onReadings(!readingsOpen)}>
                    <Badge kind="disputed">Disputed</Badge>
                    <Chevron dir={readingsOpen ? 'up' : 'down'} size={10} />
                  </button>
                )}
                {variant && <ChangeButton label="Change rule" ariaLabel={`Change the ${name.iast} rule in Settings`} />}
              </span>
            )}
          </dd>
          <dt>Source</dt>
          <dd className="yo-src" title={src.full}>
            <Txt>{src.short}</Txt>
          </dd>
          <dt title={Y.GRAHAS_DT_TITLE}>Grahas</dt>
          <dd className="yo-grahas" data-varies={partsVary || undefined}>
            {item.participants.length ? item.participants.map((p) => <GrahaBtn key={p} p={p} varies={partsVary} />) : <NoValue varies={partsVary} />}
          </dd>
          {/* Placed and Functional restate the participants (ruling W14): when the engine says they can vary, each graha
              run (or the empty value) is marked here as in Grahas above, beside the sign, house and verdict marks of their
              own keys; one run, one title led by the varies title, one spoken ", varies with birth time". */}
          <dt>Placed</dt>
          <dd className="yo-placed">
            {runs.length ? (
              runs.map((r, i) => {
                const signVaries = factVaries(chart, `bodies.${r.p}.sign`)
                const v = partsVary || signVaries || houseVaries
                return (
                  <Fragment key={r.p}>
                    {i > 0 && ', '}
                    <span className="yo-run" data-varies={v ? [partsVary && 'graha', signVaries && 'sign', houseVaries && 'house'].filter(Boolean).join(' ') : undefined} title={`${v ? `${VARIES_TITLE} ` : ''}${Y.placedTitle(r.p, r.sign, r.house, numerals)}`}>
                      <Varies on={partsVary}>
                        <GrahaShort p={r.p} />
                      </Varies>{' '}
                      <Varies on={signVaries}>
                        <SignShort s={r.sign} />
                      </Varies>{' '}
                      <Varies on={houseVaries}>{Y.ordinalText(r.house, numerals)}</Varies>
                      {v && <span className="visually-hidden">{VARIES_SR}</span>}
                    </span>
                  </Fragment>
                )
              })
            ) : (
              <NoValue varies={partsVary} />
            )}
          </dd>
          <dt>Functional</dt>
          <dd className="yo-fn">
            {fn && item.participants.length ? (
              item.participants.map((p, i) => {
                const rec = fn.byPlanet[p]
                const verdictVaries = fnVaries && !!rec
                const v = partsVary || verdictVaries
                return (
                  <Fragment key={p}>
                    {i > 0 && ', '}
                    <span className="yo-run" data-varies={v ? [partsVary && 'graha', verdictVaries && 'verdict'].filter(Boolean).join(' ') : undefined} title={v ? VARIES_TITLE : undefined}>
                      <Varies on={partsVary}>
                        <GrahaShort p={p} />
                      </Varies>{' '}
                      {rec ? (
                        <Varies on={verdictVaries}>
                          <span className="yo-verdict">{Y.VERDICT_WORDS[rec.verdict]}</span>
                        </Varies>
                      ) : (
                        <NoValue varies={partsVary} sr={false} />
                      )}
                      {v && <span className="visually-hidden">{VARIES_SR}</span>}
                    </span>
                  </Fragment>
                )
              })
            ) : (
              // with no record to read (an old result without natures) the "—" says nothing the birth time decides
              <NoValue varies={partsVary && !!fn} />
            )}
          </dd>
        </dl>
        {disputes.length > 0 && (
          <div id={readingsId} className="yo-readings" role="region" aria-label="Disputed readings of this rule" hidden={!readingsOpen}>
            <p className="src-h">Sources disagree:</p>
            <ul>
              {disputes.map((r, i) => {
                const p = Y.readingParts(r)
                return (
                  <li key={i}>
                    {p.lead && <Txt>{p.lead}</Txt>}
                    <Parts parts={p.parts} />
                    {p.tail && <Txt>{p.tail}</Txt>}
                  </li>
                )
              })}
            </ul>
          </div>
        )}
        <ConditionTable item={item} lagnaVaries={houseVaries} />
        <CheckTable title="Cancellations" deva="भङ्ग" item={item} checks={item.cancellations} lagnaVaries={houseVaries} />
        {item.modifiers.length > 0 && <CheckTable title="Modifiers" item={item} checks={item.modifiers} lagnaVaries={houseVaries} />}
        {item.flags.map((f) => (
          <p key={f} className="yo-note">
            <Badge kind="unverified">Unverified</Badge> <Txt>{Y.FLAG_SENTENCES[f]}</Txt>
          </p>
        ))}
        {reason && (
          <p className="yo-note">
            <Parts parts={Y.APPLICABILITY_PARTS[reason]} />
          </p>
        )}
      </div>
    </section>
  )
}

/** A caption row over a table: its h3 (with a Devanagari gloss) and a note. */
function Caption({ id, title, deva, note }: { id: string; title: string; deva?: string; note?: string }): React.JSX.Element {
  return (
    <div className="yo-cap">
      <h3 id={id}>
        {title}
        {deva && (
          <>
            <span className="visually-hidden"> </span>
            <span className="deva-gloss" lang="sa-Deva">
              {deva}
            </span>
          </>
        )}
      </h3>
      {note && <span className="h-note">{note}</span>}
    </div>
  )
}

/**
 * A pass or fail, or applies / holds, as a glyph and a word (S2 §4.2): colour never the only signal. Under an unknown
 * birth time a result the working Lagna decides (`varies`: `Y.passReadsLagna` with the engine's `houses` indeterminate)
 * has its word drawn as the Value beside it (`.yo-varies`, titled and spoken as varying, ruling W8); the glyph keeps the
 * row's tone, so pass and fail still read apart.
 */
function Result({ ok, word, tone, varies: v = false }: { ok: boolean; word: string; tone: 't1' | 't2' | 't3'; varies?: boolean }): React.JSX.Element {
  return (
    <span className={`yo-res ${tone}`} data-varies={v ? 'lagna' : undefined}>
      <Icon name={ok ? 'check' : 'x'} size={12} />
      {v ? (
        <span className="yo-varies vy" title={VARIES_TITLE}>
          {word}
          <span className="visually-hidden">{VARIES_SR}</span>
        </span>
      ) : (
        word
      )}
    </span>
  )
}

/**
 * The conditions table: one row per engine condition, in engine order, lettered by group. `lagnaVaries` (the engine's
 * `houses` indeterminate) dots each Value the working Lagna decides (`ValueCell`) and each Result it decides (`Result`,
 * `Y.passReadsLagna`: a count from the Lagna; a lordship's "passes" holds at every Lagna and stays plain), and a label's
 * graha read from the Lagna (a Viparīta's "Ma in the 6th, 8th or 12th", `{ g, lagna }`: the lord its row A states as its
 * Value), drawn as that Value (ruling W14): the cell's title led by the varies title, ", varies with birth time" once.
 */
function ConditionTable({ item, lagnaVaries }: { item: YogaResultItem; lagnaVaries: boolean }): React.JSX.Element {
  const capId = useId()
  const letters = Y.groupLetters(item.conditions)
  return (
    <>
      <Caption id={capId} title="Conditions" note={Y.CONDITIONS_NOTE} />
      <table className="ptable yo-cl" aria-labelledby={capId}>
        <colgroup>
          <col className="c-grp" />
          <col />
          <col className="c-val" />
          <col className="c-res" />
        </colgroup>
        <thead>
          <tr>
            <th scope="col">Group</th>
            <th scope="col">Condition</th>
            <th scope="col">Value</th>
            <th scope="col">Result</th>
          </tr>
        </thead>
        <tbody>
          {item.conditions.map((c, i) => {
            const l = Y.conditionLabel(item, c)
            const start = i > 0 && letters[i] !== letters[i - 1]
            const lv = lagnaVaries && !!l?.parts.some((x) => typeof x === 'object' && 'g' in x && x.lagna)
            return (
              <tr key={c.id} data-cond={c.id} data-group={c.group} data-pass={c.pass} className={start ? 'g-start' : undefined}>
                <td className="yo-gl">{letters[i]}</td>
                <td className="yo-lbl" data-varies={lv ? 'lagna' : undefined} title={lv ? (l?.title ? `${VARIES_TITLE} ${l.title}` : VARIES_TITLE) : l?.title}>
                  {l ? <Parts parts={l.parts} lagnaVaries={lagnaVaries} /> : Y.CONDITION_NOT_DESCRIBED}
                  {lv && <span className="visually-hidden">{VARIES_SR}</span>}
                  {l?.unverified && <Badge kind="unverified">Unverified</Badge>}
                </td>
                <td className="yo-val">
                  <ValueCell c={c} lagnaVaries={lagnaVaries} />
                </td>
                <td>
                  <Result ok={c.pass} word={Y.passWord(c.pass)} tone={c.pass ? 't1' : 't3'} varies={lagnaVaries && Y.passReadsLagna(c)} />
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </>
  )
}

/**
 * The cancellations (or modifiers) table: the label, its conditions' values, and the engine's boolean in words. Under an
 * unknown birth time a check one of whose conditions counts from the Lagna has its result dotted as varying (`Result`).
 */
function CheckTable({ title, deva, item, checks, lagnaVaries }: { title: string; deva?: string; item: YogaResultItem; checks: readonly YogaRuleCheck[]; lagnaVaries: boolean }): React.JSX.Element {
  const capId = useId()
  if (!checks.length)
    return (
      <>
        <Caption id={capId} title={title} deva={deva} />
        <p className="yo-note yo-none-rule">None in this rule.</p>
      </>
    )
  const sources = Y.cancelSources(checks)
  return (
    <>
      <Caption id={capId} title={title} deva={deva} note={item.present ? undefined : Y.CANCEL_ABSENT_NOTE} />
      <table className="ptable yo-cx" aria-labelledby={capId}>
        <colgroup>
          <col />
          <col className="c-val" />
          <col className="c-res2" />
        </colgroup>
        <thead>
          <tr>
            <th scope="col">{title === 'Modifiers' ? 'Modifier' : 'Cancellation'}</th>
            <th scope="col">Value</th>
            <th scope="col">Result</th>
          </tr>
        </thead>
        <tbody>
          {checks.map((x) => {
            const l = Y.CANCEL_LABELS[x.ruleId]
            const tone = x.applies ? (item.present ? 't1' : 't2') : 't3'
            return (
              <tr key={x.ruleId} data-rule={x.ruleId} data-applies={x.applies}>
                <td className="yo-lbl">{l ? <Parts parts={l.parts} /> : Y.CANCELLATION_NOT_DESCRIBED}</td>
                <td className="yo-val">
                  {x.conditions.map((c, i) => (
                    <Fragment key={c.id}>
                      {i > 0 && '; '}
                      <ValueCell c={c} lagnaVaries={lagnaVaries} />
                    </Fragment>
                  ))}
                </td>
                <td>
                  <Result ok={x.applies} word={Y.cancelResultWord(x.applies, item.present)} tone={tone} varies={lagnaVaries && x.conditions.some(Y.passReadsLagna)} />
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
      {sources.length > 0 && (
        <p className="yo-note">
          <Txt>{`Sources: ${sources.join('; ')}.`}</Txt>
        </p>
      )}
    </>
  )
}

type CellCondition = { factKey: string; value: YogaResultItem['conditions'][number]['value'] }

/**
 * A condition's value. Under an unknown birth time (`lagnaVaries`: the engine's `houses` indeterminate) a value the
 * working Lagna decides (`Y.valueReadsLagna`: a count from the Lagna, a lordship) is drawn as the Placed fact draws the
 * house above it (`.yo-varies`), titled and spoken so: the same fact is never dotted in one place and plain in the other.
 * Such a value follows the Lagna through the signs it rises in over the birth date, so the mark says nothing about the
 * other rows; a value counted from the Moon or a graha stays under the card's varies tag.
 */
function ValueCell({ c, lagnaVaries }: { c: CellCondition; lagnaVaries: boolean }): React.JSX.Element {
  if (!lagnaVaries || !Y.valueReadsLagna(c)) return <ValueText c={c} />
  return (
    <span className="yo-varies vy" data-varies="lagna" title={VARIES_TITLE}>
      <ValueText c={c} />
      <span className="visually-hidden">{VARIES_SR}</span>
    </span>
  )
}

/** A condition's value (S2 §6.6), by its fact key's name; never the raw value. */
function ValueText({ c }: { c: CellCondition }): React.JSX.Element {
  const { display, mode } = useApp()
  const numerals = display.format.numerals
  const v = Y.factValue(c)
  switch (v.k) {
    case 'ord':
      return <>{Y.ordinalText(v.n, numerals)}</>
    case 'dash':
      return <NoValue title={v.title} />
    case 'grahas':
      return v.list.length ? <GrahaList list={v.list} sep=", " /> : <NoValue />
    case 'dignity': {
      const d = dignityLabel(v.key, mode)
      return d ? <Nm>{d.full}</Nm> : <NoValue />
    }
    case 'word':
      return <>{v.text}</>
    case 'sign':
      return <SignText s={v.s} />
    case 'graha':
      return <GrahaShort p={v.p} />
    case 'nums':
      return <>{toNumerals(v.list.join(', '), numerals)}</>
    case 'unknown':
      return <NoValue />
  }
}

// ---------------------------------------------------------------------------------------------------
// Functional natures (S2 §5)
// ---------------------------------------------------------------------------------------------------

/** The page: the table full width, then the derivation and the by-verdict list side by side. */
function Natures({ chart }: { chart: ChartResult }): React.JSX.Element {
  const fn = chart.functional
  const natures = chart.natures
  if (!fn || !natures) return <ErrorWell text={Y.NATURES_MISSING} />
  return (
    <div className="fn-page">
      <NaturesTable chart={chart} />
      <div className="fn-row">
        <Derivation chart={chart} />
        <ByVerdict chart={chart} />
      </div>
    </div>
  )
}

/**
 * A value of the natures page that the working Lagna decides, under an unknown birth time: drawn as the Combinations
 * card's Functional fact and the inspector's Roles chips draw the same roles (`.yo-varies`, titled), with the spoken
 * words when `sr` (a cell or a chip; a head's own varies tag says them beside a title or a note).
 */
function LagnaVaries({ on, sr, title, children }: { on: boolean; sr?: boolean; title?: string; children: ReactNode }): React.JSX.Element {
  if (!on) return <>{children}</>
  return (
    <>
      <span className="yo-varies vy" title={title ? `${VARIES_TITLE} ${title}` : VARIES_TITLE}>
        {children}
      </span>
      {sr && <span className="visually-hidden">{VARIES_SR}</span>}
    </>
  )
}

/**
 * A tag or a badge of the natures page: a Flags chip, a Notes tag, the Derivation's conflict tag and its notes' tags.
 * Under an unknown birth time, where the working Lagna decides its word (`on`; rulings W14, W16), the frame itself is the
 * shared varies mark (`tag vy`, `badge badge-<kind> vy`), and base.css's one rule for a marked tag or badge greys its
 * word (the `aria-hidden` child) and dots it inside the 17 px frame, which keeps its ring and fill (W18). This view draws
 * no rule of its own inside a frame (css-scope.test.ts): its own, 2 px under the baseline with skip-ink on, was cut round
 * the g of `Rājayoga-kāraka` (QA S2-q3 52). The frame's title leads with the varies title; its word is spoken from a
 * visually hidden copy (`spoken`, else the word), then ", varies with birth time" unless the run that holds the frame
 * speaks once for its marks (`sr` false: a Derivation row or note). A word in the label mode's Sanskrit script
 * (`script`: a flag's name) carries its `lang` on the drawn word itself, where base.css reads a Devanagari word's depth,
 * and on the spoken copy. Plain (`on` false) it is the tag, or the shared `Badge`, it always was.
 */
function Frame({ on, badge, className, flag, title, script, spoken, sr = true, children }: { on: boolean; badge?: 'disputed'; className?: string; flag?: string; title?: string; script?: 'iast' | 'hi'; spoken?: string; sr?: boolean; children: string }): React.JSX.Element {
  const tag = className ? `tag ${className}` : 'tag'
  if (!on) {
    if (badge) return <Badge kind={badge}>{children}</Badge>
    return (
      <span className={tag} data-flag={flag} title={title}>
        {spoken ? (
          <>
            <span aria-hidden="true">{children}</span>
            <span className="visually-hidden">{spoken}</span>
          </>
        ) : script ? (
          <Nm mode={script}>{children}</Nm>
        ) : (
          children
        )}
      </span>
    )
  }
  // a badge is the shared Badge's own frame (ui.tsx `badge badge-<kind>`), marked here: Badge itself takes no mark
  const frame = badge ? `badge badge-${badge}` : tag
  return (
    <span className={`${frame} vy`} data-flag={flag} data-varies="true" title={title ? `${VARIES_TITLE} ${title}` : VARIES_TITLE}>
      <span aria-hidden="true" lang={script ? langOf(script) : undefined} className={script === 'hi' ? 'deva' : undefined}>
        {children}
      </span>
      <span className="visually-hidden">
        {script ? <Nm mode={script}>{spoken ?? children}</Nm> : (spoken ?? children)}
        {sr && VARIES_SR}
      </span>
    </span>
  )
}

/** The Natural cell's word: drawn as the Vargas view draws a value the birth time decides when it varies. */
function NaturalWord({ word, on }: { word: string; on: boolean }): React.JSX.Element {
  if (!on) return <>{word}</>
  return (
    <span className="yo-varies vy">
      {word}
      <span className="visually-hidden">{VARIES_SR}</span>
    </span>
  )
}

function NaturesTable({ chart }: { chart: ChartResult }): React.JSX.Element {
  const { display, mode } = useApp()
  const numerals = display.format.numerals
  const headId = useId()
  const fn = chart.functional!
  const natures = chart.natures!
  const focused = useFocusedGraha()
  const tie = chart.warnings.find((w) => w.code === 'NATURE_TIE_BREAK')?.message ?? null
  const basis = Y.basisLabel(fn.basis)
  // Unknown birth time: the whole page is the working Lagna's (the head's tag, which summarises the marks below), and each
  // fact the Lagna decides is dotted where it is stated (ruling W14), as the Combinations card and the inspector dot it:
  // the Lagna's sign (`lagna`), the houses a graha rules (`houses`, the Overview's Owns), and its verdict, role flags,
  // the verse its verdict comes from and the notes on it (`functional`: each Lagna has its own verse of BPHS ch. 34, its
  // own disputes and qualifications). The Natural word follows `natures.<P>` (the Moon's phase, Mercury's company),
  // which no Lagna decides; Rāhu and Ketu's cells (Not classified, BPHS 34.16) never vary.
  const fnV = varies(chart, 'functional')
  const lordV = varies(chart, 'houses')
  const srcV = fnV && Y.sourceWordVaries(fn.basis)
  return (
    <section className="panel fn-table" aria-labelledby={headId}>
      <PanelHead
        id={headId}
        title="Functional natures"
        note={
          <>
            <LagnaVaries on={varies(chart, 'lagna')}>
              <Nm>{signName(fn.lagnaSign, mode)}</Nm>
            </LagnaVaries>{' '}
            <LagnaName /> · {basis}
          </>
        }
        noteTitle={Y.settingsSentence('yogas.functional.basis')}
        varies={fnV}
      >
        <ChangeButton label="Change basis" ariaLabel="Change the functional nature basis in Settings" />
      </PanelHead>
      <table className="ptable fn-t" aria-labelledby={headId}>
        <colgroup>
          <col className="c-graha" />
          <col className="c-nat" />
          <col className="c-lord" />
          <col className="c-fn" />
          <col className="c-src" />
          <col className="c-flags" />
          <col className="c-notes" />
        </colgroup>
        <thead>
          <tr>
            <th scope="col">Graha</th>
            <th scope="col">Natural</th>
            <th scope="col">Lord of</th>
            <th scope="col">Functional</th>
            <th scope="col">Source</th>
            <th scope="col" className="c-flags">
              Flags
            </th>
            <th scope="col" className="c-notes">
              Notes
            </th>
          </tr>
        </thead>
        <tbody>
          {PLANET_IDS.map((p) => {
            const n = natures.byPlanet[p]
            const rec = fn.byPlanet[p]
            const v = varies(chart, `natures.${p}`)
            return (
              <tr key={p} data-graha={p} className={focused === p ? 'sel' : undefined}>
                <th scope="row">
                  <GrahaBtn p={p} />
                </th>
                <td className="fn-nat" title={Y.naturalTitle(n, { varies: v, tieBreakMessage: tie })}>
                  <NaturalWord word={Y.NATURE_WORDS[n.nature]} on={v} />
                </td>
                <td className="fn-lord" data-varies={(rec && lordV) || undefined}>
                  {rec ? (
                    <LagnaVaries on={lordV} sr>
                      {toNumerals(rec.housesRuled.join(', '), numerals)}
                    </LagnaVaries>
                  ) : (
                    <NoValue />
                  )}
                </td>
                {rec ? <RecordCells rec={rec} varies={fnV} sourceVaries={srcV} /> : <NodeCells />}
              </tr>
            )
          })}
        </tbody>
      </table>
    </section>
  )
}

/**
 * Functional, Source, Flags and Notes of a graded graha (Su..Sa). `varies` (the engine's `functional` indeterminate)
 * dots the verdict, as the inspector's Roles chips beside the table dot the same roles, and marks each flag chip and
 * each Notes tag on its frame (`Frame`: whether the table and the derivation differ, and the verse's disputes and
 * qualifications, are the working Lagna's); `sourceVaries` (`functional` indeterminate and a basis under which the Source word changes with the
 * Lagna, `Y.sourceWordVaries`) dots the verse cited (ruling W14).
 */
function RecordCells({ rec, varies: v, sourceVaries: sv }: { rec: FunctionalPlanet; varies: boolean; sourceVaries: boolean }): React.JSX.Element {
  const { display, mode } = useApp()
  const numerals = display.format.numerals
  const ref = Y.refShown(rec.ref, numerals)
  const notes = Y.recordNotes(rec)
  return (
    <>
      <td className="fn-v t1" data-varies={v || undefined}>
        <LagnaVaries on={v} sr>
          {Y.VERDICT_WORDS[rec.verdict]}
        </LagnaVaries>
      </td>
      <td className="fn-src" data-varies={sv || undefined} title={ref.derived ? ref.full : undefined}>
        <LagnaVaries on={sv} sr title={ref.derived ? ref.full : undefined}>
          {ref.short}
        </LagnaVaries>
      </td>
      <td className="fn-flags c-flags">
        {Y.FLAG_ORDER.filter((f) => rec.flags[f]).map((f) => (
          <Frame key={f} on={v} flag={f} title={Y.flagTitle(f, rec, numerals)} script={sanskritMode(mode)}>
            {Y.flagName(f, mode)}
          </Frame>
        ))}
      </td>
      <td className="fn-notes c-notes">
        {notes.differs && (
          <Frame on={v} className="fn-differs" title={Y.CONFLICT_TEXT} spoken={Y.CONFLICT_TEXT}>
            differs
          </Frame>
        )}
        {notes.disputed && (
          <Frame on={v} badge="disputed">
            Disputed
          </Frame>
        )}
        {notes.qualified && <Frame on={v}>Qualified</Frame>}
      </td>
    </>
  )
}

/** Rāhu and Ketu: not classified (BPHS 34.16). */
function NodeCells(): React.JSX.Element {
  return (
    <>
      <td className="fn-v" title={Y.NOT_CLASSIFIED_TITLE}>
        {Y.NOT_CLASSIFIED}
      </td>
      <td className="fn-src">{Y.NODE_REF}</td>
      <td className="fn-flags c-flags" />
      <td className="fn-notes c-notes" />
    </>
  )
}

/**
 * One run of a derivation row: its copy (with the Lagna run where it names it), its title, and, when the unknown birth
 * time decides it (`on`), the dotted grammar of a value the birth time decides with the varies title before its own.
 */
function DerivRunText({ run, on }: { run: Y.DerivRun; on: boolean }): React.JSX.Element {
  const text = run.parts ? <Parts parts={run.parts} /> : <Txt>{run.text}</Txt>
  if (on)
    return (
      <span className="yo-varies vy" title={run.title ? `${VARIES_TITLE} ${run.title}` : VARIES_TITLE}>
        {text}
      </span>
    )
  return run.title ? <span title={run.title}>{text}</span> : text
}

/** The derivation of the focused graha (Su..Sa), else of the Lagna lord (S2 §5.2). */
function Derivation({ chart }: { chart: ChartResult }): React.JSX.Element {
  const { display, mode } = useApp()
  const numerals = display.format.numerals
  const headId = useId()
  const solo = useNamesOnly()
  const fn = chart.functional!
  const focused = useFocusedGraha()
  const p = focused && fn.byPlanet[focused] ? focused : Y.lagnaLord(fn.byPlanet)
  const rec = p ? fn.byPlanet[p] : undefined
  if (!p || !rec) return <section className="panel fn-deriv" aria-label="Derivation" />
  const d = Y.derivation(rec, fn.lagnaSign, p, numerals)
  // Unknown birth time: the derivation is the working Lagna's (the head's tag), and so is which graha the Lagna lord is
  // (dotted, as the inspector dots "Lagna lord"); a graha the user focused is their choice, not the Lagna's.
  const lordV = focused !== p && varies(chart, 'lagna')
  const fnV = varies(chart, 'functional')
  return (
    <section className="panel fn-deriv" aria-labelledby={headId}>
      <PanelHead
        id={headId}
        title="Derivation"
        note={
          <>
            <LagnaVaries on={lordV}>
              {solo ? (
                <Nm>{grahaName(p, mode)}</Nm>
              ) : (
                <>
                  <GrahaShort p={p} /> <Nm>{grahaName(p, mode)}</Nm>
                </>
              )}
            </LagnaVaries>{' '}
            · {focused === p ? 'focused' : <><LagnaName /> lord</>}
          </>
        }
        varies={fnV}
      />
      <div className="fn-body">
        <dl className="yo-facts fn-dl">
          {d.rows.map((r) => {
            // Unknown birth time (S2 §5.2, §7; rulings W8, W14): each run the working Lagna decides is dotted where the
            // derivation states it, as the natures table above dots the same facts: the ruled houses and their classes
            // (`houses`), the derived rule, the verse of BPHS ch. 34 and its grade, the verdicts and each flag's reason
            // (`functional`); a flag row's name is dotted, and the Shown row's conflict tag is marked on its frame as the
            // table's chips are (`Frame`).
            const rv = r.runs.some((x) => x.reads !== undefined && varies(chart, x.reads))
            return (
              <Fragment key={r.key}>
                <dt>
                  {r.flag ? (
                    <LagnaVaries on={fnV}>
                      <Nm mode={sanskritMode(mode)}>{Y.flagName(r.flag, mode)}</Nm>
                    </LagnaVaries>
                  ) : (
                    <Txt>{r.dt}</Txt>
                  )}
                </dt>
                <dd data-row={r.key} data-varies={rv || undefined}>
                  {r.runs.map((x, i) => (
                    <Fragment key={i}>
                      {i > 0 && ' · '}
                      <DerivRunText run={x} on={x.reads !== undefined && varies(chart, x.reads)} />
                    </Fragment>
                  ))}
                  {/* the conflict tag is the row's last word, so the row's one ", varies with birth time" follows it */}
                  {r.conflict && (
                    <Frame on={fnV} sr={!rv}>
                      {Y.CONFLICT_TEXT}
                    </Frame>
                  )}
                  {rv && <span className="visually-hidden">{VARIES_SR}</span>}
                </dd>
              </Fragment>
            )
          })}
        </dl>
        {/* Unknown birth time (S2 §5.2, §7; ruling W14, QA S2-q2): a note states the working Lagna's verse and its dispute
            or qualification (each Lagna has its own, the sign it names is the head's dotted sign), as the natures table's
            Notes tag for the same graha does: the tag marked on its frame (`Frame`), the sentence one dotted run, both
            titled, spoken once a note after the sentence. It read plain beside the table's dotted Disputed. */}
        {d.notes.map((n, i) => (
          <p key={i} className="yo-note" data-note={n.kind} data-varies={fnV || undefined}>
            {n.kind === 'qualified' ? (
              <Frame on={fnV} className="first" sr={false}>
                Qualified by the verse
              </Frame>
            ) : (
              <Frame on={fnV} badge="disputed" sr={false}>
                Disputed
              </Frame>
            )}{' '}
            <LagnaVaries on={fnV} sr>
              <Parts parts={n.parts} />
            </LagnaVaries>
          </p>
        ))}
      </div>
    </section>
  )
}

/**
 * The per-Lagna list in the form BPHS ch. 34 states it (S2 §5.3): every row always drawn. Its head's note wraps under
 * the title (a second line at 1440, two more at 1280), so the Derivation card beside it shares its head's height
 * (`.fn-row`, yogas.css): the two cards' 24 px fact rows start on one line (QA S2-q1: half a row out of step).
 */
function ByVerdict({ chart }: { chart: ChartResult }): React.JSX.Element {
  const { mode } = useApp()
  const headId = useId()
  const fn = chart.functional!
  const recs = PLANET_IDS.flatMap((p) => {
    const r = fn.byPlanet[p]
    return r ? [[p, r] as const] : []
  })
  const rows: { key: string; dt: string; flag?: Y.FlagKey; list: PlanetId[]; title?: string }[] = [
    ...Y.VERDICTS.map((v) => ({ key: v, dt: Y.VERDICT_WORDS[v], list: recs.filter(([, r]) => r.verdict === v).map(([p]) => p) })),
    ...Y.FLAG_ORDER.map((f) => ({ key: f, dt: Y.FLAG_NAMES[f], flag: f, list: recs.filter(([, r]) => r.flags[f]).map(([p]) => p) })),
    { key: 'nodes', dt: Y.NOT_CLASSIFIED, list: PLANET_IDS.filter((p) => !fn.byPlanet[p]), title: Y.NOT_CLASSIFIED_TITLE },
  ]
  // Unknown birth time: the title's sign is the working Lagna's (dotted, the chart header's "Lagna varies"), and each list
  // under it is the working Lagna's verdicts and flags (`functional`): each graha in it, or the empty value, is dotted
  // (ruling W14: at another Lagna "Slightly auspicious —" can hold grahas), so the head's tag summarises marked rows only.
  // Not classified (Rāhu and Ketu, BPHS 34.16) holds at every Lagna and stays plain.
  const fv = varies(chart, 'functional')
  return (
    <section className="panel fn-verdict" aria-labelledby={headId}>
      <PanelHead
        id={headId}
        title={
          <>
            <LagnaVaries on={varies(chart, 'lagna')}>
              <Nm>{signName(fn.lagnaSign, mode)}</Nm>
            </LagnaVaries>{' '}
            <LagnaName />
          </>
        }
        note={Y.byVerdictNote(fn.basis)}
        varies={fv}
      />
      <div className="fn-body">
        <dl className="yo-facts fn-dl2">
          {rows.map((r) => {
            const v = fv && r.key !== 'nodes'
            return (
              <Fragment key={r.key}>
                <dt>{r.flag ? <Nm mode={sanskritMode(mode)}>{Y.flagName(r.flag, mode)}</Nm> : <Txt>{r.dt}</Txt>}</dt>
                <dd data-row={r.key} data-varies={v || undefined} title={r.title}>
                  {r.list.length ? r.list.map((p) => <GrahaBtn key={p} p={p} varies={v} />) : <NoValue varies={v} />}
                </dd>
              </Fragment>
            )
          })}
        </dl>
      </div>
    </section>
  )
}
