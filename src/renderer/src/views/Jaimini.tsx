/**
 * Jaimini and special points (jaimini-misc.md; plan-redesign §3.8; docs/spec/redesign/U6.md). Owner U6.
 *
 * Cara kārakas (§6.1) with the scheme stated, vacant roles spelled out and ties tagged, beside Tārā bala (§10); the
 * ārūḍha padas (§7) with the co-lord decisions, beside the kārakāṃśa (§6.2) as a fact and its D9 chart; special lagnas
 * (§8) beside the upagrahas (§9), with a single Gulika = Māndi row when the engine reports them equal; and rāśi dṛṣṭi
 * (§5), whose sign rows select a sign (the inspector follows) and hatch the signs it aspects in the chart. Every value
 * is the engine's (D24). On an unknown-time chart, a panel whose facts the birth time decides says so.
 */
import { createContext, Fragment, useContext, useId, useState, type ReactNode } from 'react'
import type { ArgalaAtReference, ArgalaEntry, ArgalaReference, ArudhaSet, ChartResult, PlanetId, PointId, TimeUpagraha, VargaKey } from '@shared/types'
import { PLANET_IDS } from '@shared/types'
import { KARAKA_NAMES } from '@shared/constants/labels'
import { toNumerals } from '@shared/format'
import { ChartView } from '../components/ChartView'
import { Icon } from '../components/Icon'
import { Badge, Nm, None, Segmented, SrText, Txt } from '../components/ui'
import { VARIES_SR, VARIES_TITLE } from '../components/planetFacts'
import { mappedSign } from '../model/interaction'
import { Ab, GrahaShort, SignShort, useNamesOnly } from '../components/NameForms'
import { ARGALA_OUTCOME_WORDS, ARGALA_RULE_TEXT, KARAKA_DAY_MARKED, KARAKA_DAY_TITLE, KARAKA_SCHEME_TEXT, KARAKAMSHA_DAY_MARKED, KARAKAMSHA_UNDETERMINED_MARKED, POINT_ROW_NAMES, TARA_NAMES, UNDETERMINED_MARKED, VARIES_MARKED, VARIES_MARKED_VALUES, arcInSignAt, argalaReferenceLabel, arudhaSetOf, arudhaVargas, karakaDayRange, karakaFmt, karakamshaTag, karakaRows, karakaSchemeUnverified, pointRowCode, polarReason, rahuConvention, recordMarks, saLabel, shownLongitude, type PointRowCode } from '../model/jaiminiView'
import { arudhaRowLabel, chartTokenSet } from '../model/labels'
import { chartsForm, grahaName, grahaTitle, signTitle } from '../model/nameForms'
import { pointAbbr, sanskritMode, signAbbr, signName } from '../model/names'
import { displayZone, fmtTime } from '../model/time'
import { onUtcScale } from '../model/intakeView'
import { vargaTitle } from '../model/vargaNames'
import { truncFixed, UNDETERMINED_TITLE } from '../model/vargaView'
import { useApp, useSelection, useSelectionOnly } from '../state'
import { tabIdOf } from '../instruments/kit/bus'
import { KarakaLadder, useKarakaDay } from '../instruments/karaka/KarakaLadder'
import { dayOf, holderAllDay, holdersWords, karakamshaDayWords, karakamshaGroups, karakamshaVaries, type Clock, type KlDay, type KlDayRank } from '../instruments/karaka/layout'

type ProsePart = string | { n: string } | { g: PointId }

/**
 * Why the Scorpio / Aquarius co-lord won (jaimini-misc §7.3, PVR §15.5.1), as a clause after "Ma over Ke": the deciding
 * step in words, the grahas it names written as the lords before it (`GrahaShort`: abbreviations, one line at 1280;
 * names in Devanagari). `other` is the co-lord that lost: rule 0 names it (it occupies the sign, so the lord is the
 * other one).
 */
function coLordReason(rule: string, other: PointId | null): readonly ProsePart[] {
  switch (rule) {
    case '0':
      return other ? [{ g: other }, ' occupies the sign'] : ['the other co-lord occupies the sign']
    case '1':
      return ['conjoined with more grahas']
    case '2':
      return ['joined or aspected by more of ', { g: 'Ju' }, ', ', { g: 'Me' }, ' and its dispositor']
    case '3':
      return ['exalted']
    case '4':
      return ['in the stronger sign (dual, fixed, movable)']
    case '5':
      return ['further advanced in its sign']
    case 'fallback':
      return ['tied on every step: the Parāśarī lord']
    case 'parashariSingle':
      return ['the Parāśarī lord (setting)']
    default:
      return [rule]
  }
}

/**
 * Running copy whose graha and sign names follow the label language (display §2.2): the literal runs go through Txt
 * (their IAST words tagged), each name through Nm and each graha through GrahaShort (its script's lang), so no name is
 * a fixed IAST or English literal.
 */
function Prose({ parts }: { parts: readonly ProsePart[] }): React.JSX.Element {
  return <>{parts.map((x, i) => (typeof x === 'string' ? <Txt key={i}>{x}</Txt> : 'n' in x ? <Nm key={i}>{x.n}</Nm> : <GrahaShort key={i} p={x.g} />))}</>
}

/** Facts the birth time decides, on an unknown-time chart (unknown-time UT-7, `ChartResult.indeterminate`). */
const varies = (chart: ChartResult, key: string): boolean => chart.indeterminate?.includes(key) === true

/**
 * The neutral mark of a panel whose values depend on the unknown birth time (the chart banner promises it): only over
 * values that are themselves marked, never a card-wide tag (W14). Its title over values marked one by one (the Upagraha
 * card, each by-time row by its own key and each Sun-based row's figure and sign by theirs; the Special lagnas; the Tārā
 * bala rows, each by its graha's key) is the Strength and Aṣṭakavarga views' sentence, `VARIES_MARKED` (jaiminiView,
 * W17); a record judged only as a whole has its own (`wholeTag`).
 */
function VariesTag({ title = VARIES_MARKED }: { title?: string }): React.JSX.Element {
  return (
    <span className="tag varies" title={title}>
      varies with birth time
    </span>
  )
}

/**
 * A table cell's class and tooltip for a value the unknown birth time decides (W14: by the shown fact's own engine key):
 * the shared varies mark (`vy`: grey, the dotted rule, the cue that is not colour) and the unknown-time title after the
 * cell's own title. `cls` is the cell's class without the mark.
 */
function vyCell(on: boolean, cls: string, title?: string): { className: string | undefined; title: string | undefined } {
  if (!on) return { className: cls || undefined, title }
  return { className: `${cls} vy`.trim(), title: title ? `${title}. ${VARIES_TITLE}` : VARIES_TITLE }
}

/**
 * A fact the unknown birth time leaves open with no engine day range (R-U): `undetermined` in the shared varies mark
 * (W16), its title saying no value is shown.
 */
function Undetermined(): React.JSX.Element {
  return (
    <span className="vy" title={UNDETERMINED_TITLE}>
      undetermined
    </span>
  )
}

/** What a screen reader hears after a marked value (`VARIES_SR`); nothing for an unmarked one. */
function VariesSr({ on }: { on: boolean }): React.JSX.Element | null {
  return on ? <SrText>{VARIES_SR}</SrText> : null
}

/**
 * A record the engine judges only as a whole on an unknown-time chart (`RecordMarks.whole`: its key, none of its items'),
 * in words: `what` its facts ("the kārakas"), `per` the unit it is not judged by ("role").
 */
interface WholeRecord {
  what: string
  per: string
}

/** What a screen reader hears after a head or fact of a record judged as a whole: it may change, not that it does. */
const WHOLE_SR = ', may change with the birth time'

/** The tooltip of a head or fact so marked (Strength's `WholeColumnHead` sentence, for this record). */
const wholeTitle = (subject: string, r: WholeRecord): string => `${subject} may change within the birth day: the engine judges ${r.what} for the day as a whole, not ${r.per} by ${r.per}.`

/** A card's tag over a record judged as a whole: which marks it summarises, and that any value of the record may change. */
const wholeTag = (r: WholeRecord, cells: boolean): string =>
  `The birth time is unknown.${cells ? ` ${VARIES_MARKED_VALUES}.` : ''} A column head or a fact so marked: the engine judges ${r.what} for the day as a whole, so any of these values may change.`

/**
 * The head of a column whose record the engine judges only as a whole (`RecordMarks.whole`; Strength's
 * `WholeColumnHead`): the head takes the shared mark and says why, and no cell does, so no value is marked as moving
 * that the engine has not judged, and none is shown as fixed (W14).
 */
function WholeHead({ on, subject, record, scope = 'col', colSpan, className, children }: { on: boolean; subject: string; record: WholeRecord; scope?: 'col' | 'colgroup'; colSpan?: number; className?: string; children: ReactNode }): React.JSX.Element {
  return (
    <th scope={scope} colSpan={colSpan} className={className} title={on ? wholeTitle(subject, record) : undefined}>
      {on ? (
        <span className="vy">
          {children}
          <SrText>{WHOLE_SR}</SrText>
        </span>
      ) : (
        children
      )}
    </th>
  )
}

/**
 * The varies sentence of the marked fact a titled name sits in (`MarkedFact`): a graha button, a sign or a co-lord
 * inside one adds it to its own tooltip, which the pointer meets before the fact's (W16: the dotted rule and the
 * unknown-time title together). Null outside a marked fact.
 */
const FactTip = createContext<string | null>(null)

/** A name's own tooltip, with the varies sentence of the marked fact it sits in. */
function useTip(base: string): string {
  const tip = useContext(FactTip)
  return tip ? `${base}. ${tip}` : base
}

/**
 * A fact outside a table (a factline's sign, a kārakāṃśa, a co-lord decision) marked on an unknown birth time: by its
 * own key (`on`: the unknown-time title and `VARIES_SR`), or, where the engine judges its record only as a whole
 * (`whole`), with the "may change" words. Nothing otherwise.
 */
function MarkedFact({ on, whole, subject, children }: { on: boolean; whole: WholeRecord | null; subject: string; children: ReactNode }): React.JSX.Element {
  if (!on && !whole) return <>{children}</>
  const tip = on ? VARIES_TITLE : whole ? wholeTitle(subject, whole) : ''
  return (
    <span className="vy" title={tip}>
      <FactTip.Provider value={tip}>{children}</FactTip.Provider>
      <SrText>{on ? VARIES_SR : WHOLE_SR}</SrText>
    </span>
  )
}

/** The words of the three Jaimini records an unknown birth time can leave open as a whole (`recordMarks`). */
const KARAKAS_WHOLE: WholeRecord = { what: 'the cara kārakas', per: 'role' }
const ARUDHAS_WHOLE: WholeRecord = { what: 'the ārūḍha padas', per: 'pada' }
const ARGALA_WHOLE: WholeRecord = { what: 'the argalā', per: 'place' }

/*
 * One form per graha and per sign in Devanagari (`useNamesOnly`, model/nameForms.ts: the rule the three U6 views share):
 * the view writes each one by its name, never its short form beside the name nor alone. A short form written alone in
 * a table under a fact that names the sign would write one sign two ways in one card. The short form stays in the
 * tooltip. A longitude keeps the app's one form, the sign's short form before its figure (`LonCells`, as the inspector
 * writes it); a Latin code ("AK", "A12", "BL") beside a Devanagari name stays. The Latin label modes write the
 * abbreviation, and the name where the row has room for it. `GrahaShort` writes a graha where the Latin modes write its
 * abbreviation alone (the lord used, the co-lords and their reasons).
 */

/**
 * A longitude's two cells, in the app's one form (DESIGN §2.2; the Overview planet table, the inspector, Gocara):
 * the sign's abbreviation, then the position in the sign with unpadded degrees, `Pi 7°17′34″`. The sign is a cell of
 * its own (left-aligned, as narrow as the column's widest abbreviation) and the figure a right-aligned cell, so the
 * column keeps two rails under its one "Longitude" head: every sign starts on one x and every ″ ends on one x. Under
 * an absolute style (`absolute-dms`, `decimal`) the figure is the whole longitude and the sign cell is empty.
 */
function LonCells({ lon, vy = false, signVy = vy }: { lon: number; vy?: boolean; signVy?: boolean }): React.JSX.Element {
  const { display, mode } = useApp()
  const l = shownLongitude(lon, display)
  // `vy`: the unknown birth time decides the longitude (its row's engine key), so the figure takes the mark; `signVy`:
  // it decides the sign too (the sign takes the mark), by default with the figure. A Sun-based upagraha's sign has a key
  // of its own: it moves only on the day its point crosses a sign.
  return (
    <>
      <td {...vyCell(signVy && l.sign !== null, 'ls', l.sign === null ? undefined : signTitle(l.sign, mode))}>{l.sign !== null && <Ab>{signAbbr(l.sign, display.labels.script)}</Ab>}</td>
      <td {...vyCell(vy, vy ? 'lf' : 'lf t1')}>
        {l.figure}
        <VariesSr on={vy} />
      </td>
    </>
  )
}

/**
 * A sign-only point (the Varṇada Lagna, jaimini-misc §8.4: no degree) in a longitude column: its abbreviation in the
 * sign cell, on the signs' rail, and the empty value where the figure stands. `vy`: the sign varies with the unknown
 * birth time; the missing degree cannot, so its dash is never marked.
 */
function SignOnlyCells({ s, title, vy = false }: { s: number; title: string; vy?: boolean }): React.JSX.Element {
  const { display } = useApp()
  return (
    <>
      <td {...vyCell(vy, 'ls', title)}>
        <Ab>{signAbbr(s, display.labels.script)}</Ab>
        <VariesSr on={vy} />
      </td>
      <td className="lf" title={title}>
        <None />
      </td>
    </>
  )
}

/**
 * A longitude column with no value (a polar day): the sign cell empty and, where the figure stands, the reason in words
 * (`polarReason`, the engine's sentence its tooltip), or the empty value when the engine gave none. `vy`: the row's
 * engine key is listed on an unknown birth time, so another birth time may give the value.
 */
function AbsentCells({ reason, vy = false }: { reason: { text: string | null; title: string | undefined } | null; vy?: boolean }): React.JSX.Element {
  return (
    <>
      <td className="ls" />
      <td {...vyCell(vy, 'lf')}>
        {reason?.text ? (
          <span className="t3" title={reason.title}>
            {reason.text}
          </span>
        ) : (
          <None title={reason?.title} />
        )}
        <VariesSr on={vy} />
      </td>
    </>
  )
}

/**
 * A panel's head: the IAST name or an English title with its Devanagari gloss, the unknown-time tag, and a note (its
 * full wording, when it has one, in the tooltip). Every title is in the UI face, as on every screen's panels (the
 * display face is for identity: chart names, dates, sheet titles); the IAST name alone carries `lang`. The view has no
 * lead title (the 19/24 of the Daśā lanes, Ṣaḍbala and Aṣṭakavarga): those name the one instrument their view is, and
 * Jaimini's cards are peers, none named for the view, so a "Jaimini" lead would only repeat the view bar's tab.
 * `children`: the card's control (the argalā reference), at the head's right end as Strength's card controls stand.
 * In a pair the note has a line of its own under the title (jaimini.css), as on Aṣṭakavarga.
 */
function PanelHead({ id, iast, title, deva, note, noteTitle, varies: v, variesTitle, children }: { id: string; iast?: string; title?: string; deva?: string; note?: ReactNode; noteTitle?: string; varies?: boolean; variesTitle?: string; children?: ReactNode }): React.JSX.Element {
  return (
    <header className="jm-head">
      <h2 id={id}>
        {iast ? <span lang="sa-Latn">{iast}</span> : title}
        {deva && (
          <>
            {/* A space the eye does not see parts the name from its gloss in the accessible name ("Upagraha उपग्रह"). */}
            <span className="visually-hidden"> </span>
            <span className="deva-gloss" lang="sa-Deva">
              {deva}
            </span>
          </>
        )}
      </h2>
      {v && <VariesTag title={variesTitle} />}
      {note && (
        <span className="h-note" title={noteTitle}>
          {typeof note === 'string' ? <Txt>{note}</Txt> : note}
        </span>
      )}
      {children && <div className="jm-actions">{children}</div>}
    </header>
  )
}

/**
 * A graha as `Su Sun` (`Su Sūrya` in IAST; `शनि` alone in Devanagari, `useNamesOnly`): a 24 px button that focuses it
 * (the inspector follows).
 */
function GrahaBtn({ p }: { p: PlanetId }): React.JSX.Element {
  const { display, mode } = useApp()
  const { selection, select } = useSelectionOnly()
  const solo = useNamesOnly()
  const on = selection?.kind === 'graha' && selection.code === p
  const ab = pointAbbr(p, display)
  const title = useTip(solo ? chartsForm(grahaTitle(p, mode), ab, grahaName(p, mode)) : grahaTitle(p, mode))
  return (
    <button type="button" className="jm-g" data-graha={p} aria-pressed={on} title={title} onClick={() => select(on ? null : { kind: 'graha', code: p })}>
      {solo ? (
        <Nm className="gname solo">{grahaName(p, mode)}</Nm>
      ) : (
        <>
          <Ab className="gab">{ab}</Ab>
          <Nm className="gname">{grahaName(p, mode)}</Nm>
        </>
      )}
    </button>
  )
}

/**
 * A sign as `Sg Sagittarius` (`Sg Dhanus` in IAST), in the label mode; the other forms are the tooltip. In Devanagari
 * the name alone, as the graha buttons (`useNamesOnly`). In running text, where the abbreviation is the whole name, the
 * name is written once. `slot`: the abbreviation in the graha buttons' slot (`.gab`, then the 6 px gap), so a sign fact
 * lines up with a graha fact above or below it; there the name column is always filled, the name written even where it
 * repeats the abbreviation, so no row looks as if its name were missing.
 */
function SignText({ s, slot }: { s: number; slot?: boolean }): React.JSX.Element {
  const { display, mode } = useApp()
  const ab = signAbbr(s, display.labels.script)
  const name = signName(s, mode)
  const solo = useNamesOnly()
  const soloTip = useTip(chartsForm(signTitle(s, mode), ab, name))
  const tip = useTip(signTitle(s, mode))
  if (solo)
    return (
      <span className={slot ? 'sg slot' : 'sg'} title={soloTip}>
        <b>
          <Nm className="solo">{name}</Nm>
        </b>
      </span>
    )
  return (
    <span className={slot ? 'sg slot' : 'sg'} title={tip}>
      <b>
        <Ab className={slot ? 'gab' : undefined}>{ab}</Ab>
      </b>
      {(slot || name !== ab) && (
        <>
          {!slot && ' '}
          <Nm className={slot ? 'gname' : undefined}>{name}</Nm>
        </>
      )}
    </span>
  )
}

/**
 * The view: three rows of paired cards, then rāśi dṛṣṭi and argalā. Every card of a pair is its head and its body
 * (`jm-body`), and the pair shares one head row (jaimini.css `.jm-row`, subgrid): both bodies start on one line however
 * many lines either head takes (an unknown-time tag, a narrow column), and the two cards end level. The Kāraka Ladder
 * (T1-07; docs/spec/redesign/IN-karaka.md) stands full width under the first row, under its companion, the Cara kāraka
 * table.
 */
export function Jaimini({ chart, idPrefix = '' }: { chart: ChartResult; idPrefix?: string }): React.JSX.Element {
  const tabId = tabIdOf(idPrefix)
  return (
    <div className="view-jaimini jm-root">
      <div className="jm-row">
        <Karakas chart={chart} tabId={tabId} />
        <Tara chart={chart} />
      </div>
      <KarakaLadder chart={chart} tabId={tabId} />
      <div className="jm-row">
        <Arudhas chart={chart} />
        <Karakamsha chart={chart} tabId={tabId} />
      </div>
      <div className="jm-row r3">
        <SpecialLagnas chart={chart} />
        <Upagrahas chart={chart} />
      </div>
      <RasiDrishti chart={chart} />
      {chart.argala && <Argala chart={chart} argala={chart.argala.byReference} />}
    </div>
  )
}

// ---------------------------------------------------------------------------------------------------
// Cara kārakas and kārakāṃśa
// ---------------------------------------------------------------------------------------------------

/** The engine's `KARAKA_TIE` message for one kāraka, keyed by its code. */
function tieMessages(chart: ChartResult): Map<string, string> {
  return new Map(chart.warnings.filter((w) => w.code === 'KARAKA_TIE').map((w) => [String(w.data?.karaka ?? ''), w.message]))
}

/**
 * JA4's day ladder for the Cara kāraka table and the Kārakāṃśa card (IN-karaka §13.6): under an unknown birth time,
 * once it has landed, each role's holders and advancement over the birth day, as the Kāraka Ladder reads them (the
 * same request), and the app's clock for their times. Null on a known time, while it runs, or if it failed.
 */
function useKarakaDayOf(chart: ChartResult, tabId: string | null): { day: KlDay; clock: Clock } | null {
  const { display } = useApp()
  const ja4 = useKarakaDay(chart, tabId)
  if (chart.unknownTime === undefined || ja4.s !== 'done') return null
  const zone = displayZone(chart.input, chart.time, display)
  // JA4's instants are UT1: a time to the second is the UTC instant's, as the ladder's (display §9.6.0)
  return { day: dayOf(ja4.v), clock: (jd, seconds = false) => fmtTime(onUtcScale(jd, chart.time.jdUt, chart.time.utcIso), zone, display, seconds) }
}

/**
 * A role's holders in turn over the birth day (IN-karaka §13.6): their codes in the shared varies mark, a tied run
 * followed by `tie` (as the kārakāṃśa's; review 3 of the JA layers), the shared arrow between them (`then` for a screen
 * reader, as the spoken list says them), the times in the title. A tie is heard as the ladder says it, `Mo and Sa
 * tied`: the slash and the tag are hidden from the screen reader, which hears ` and ` and ` tied`.
 */
function DayHolders({ karaka, rk, clock }: { karaka: string; rk: KlDayRank; clock: Clock }): React.JSX.Element {
  return (
    <span className="vy kh" data-holders={rk.runs.map((run) => run.planets.join('/') || '-').join(' ')} title={`${karaka}: ${holdersWords(clock, rk)}. ${KARAKA_DAY_TITLE}`}>
      {rk.runs.map((run, i) => (
        <Fragment key={i}>
          {i > 0 && (
            <>
              <Icon name="arrowr" size={10} className="kh-arw" />
              <SrText> then </SrText>
            </>
          )}
          {run.planets.length ? (
            run.planets.map((p, j) => (
              <Fragment key={p}>
                {j > 0 && <TieSlash />}
                <GrahaShort p={p} className="gab" />
              </Fragment>
            ))
          ) : (
            <None />
          )}
          {run.planets.length > 1 && (
            <>
              {' '}
              <span className="tag" aria-hidden="true">
                tie
              </span>
              <SrText> tied</SrText>
            </>
          )}
        </Fragment>
      ))}
      <SrText>{VARIES_SR}</SrText>
    </span>
  )
}

/** The slash between tied grahas, heard as ` and ` (IN-karaka §13.6). */
function TieSlash(): React.JSX.Element {
  return (
    <>
      <span aria-hidden="true">/</span>
      <SrText> and </SrText>
    </>
  )
}

/** A role's advancement over the birth day, truncated to the minute, in the varies mark where its two ends differ. */
function DayRange({ karaka, rk }: { karaka: string; rk: KlDayRank }): React.JSX.Element {
  const { display } = useApp()
  if (rk.lo === null || rk.hi === null) return <None />
  const text = toNumerals(karakaDayRange(rk.lo, rk.hi), display.format.numerals)
  if (karakaDayRange(rk.lo, rk.lo) === karakaDayRange(rk.lo, rk.hi)) return <>{text}</>
  return (
    <span className="vy" title={`${karaka} over the birth day: advanced ${text}. ${KARAKA_DAY_TITLE}`}>
      {text}
      <SrText>{VARIES_SR}</SrText>
    </span>
  )
}

function Karakas({ chart, tabId }: { chart: ChartResult; tabId: string | null }): React.JSX.Element {
  const { display, mode } = useApp()
  const num = (x: string): string => toNumerals(x, display.format.numerals)
  // a kāraka's advancement or Rāhu's degree in its sign in the longitudes' figures, a tied role's as the engine compares
  // it, to the whole second (`karakaFmt`: one figure for the role on the table and the ladder, IN-karaka §2)
  const arc = (x: number, tied: boolean): string => arcInSignAt(x, karakaFmt(display, tied))
  /** How Rāhu's two figures relate under that rule (IN-karaka §2). */
  const rahuFigures = (tied: boolean): string => {
    const c = rahuConvention(karakaFmt(display, tied))
    return `each figure is ${c.rule} as computed, so the two ${c.sum}`
  }
  const rahuName = grahaName('Ra', mode)
  const saMode = sanskritMode(mode)
  const k = chart.karakas
  const headId = useId()
  // the Kāraka Ladder's link (display §9.1's shared hover): a graha hovered in either marks its row in the other
  const { selection, hover, setHover } = useSelection()
  const hovered = hover?.kind === 'graha' ? hover.code : null
  const ties = tieMessages(chart)
  // R-K, R-U: under an unknown birth time no advancement is printed at the working instant (each one undetermined: none
  // has an engine day range until JA2 and JA4; IN-karaka §7)
  const unknown = chart.unknownTime !== undefined
  // the scheme in the ladder's wording (W17), with the shared Unverified badge where the engine flags it (W6)
  const scheme = KARAKA_SCHEME_TEXT[k.scheme]
  const unverified = karakaSchemeUnverified(chart.warnings, k.scheme)
  // Rāhu moves backwards: the engine ranks it by 30° less its degree in the sign (jaimini-misc §6.1).
  const rahu = k.assignments.some((a) => a.planet === 'Ra')
  // One treatment of a role with the Kāraka Ladder (IN-karaka §7, R-U): a holder the engine lists by its role's key
  // (`karakas.<role>`), or every holder where it lists the record alone, reads undetermined, as the ladder's Graha
  // column does, and names no graha (no button, hover link or selection wash); the others hold all day. Where the
  // engine judges the kārakas only as a whole, the Graha and Advanced heads keep their W14 mark and say why. The head's
  // tag stands over the undetermined values.
  const vm = recordMarks(chart, 'karakas')
  const rows = karakaRows(k)
  // once JA4 has landed, each role over the birth day as the ladder reads it (IN-karaka §13.6); before, as §7
  const dayOfChart = useKarakaDayOf(chart, tabId)
  // every role by its kāraka, one vacant at the working instant too (a tie at noon): JA4 has its holders over the day;
  // only the scheme's own vacant PiK has no rank (IN-karaka §13.6)
  const rankOf = (r: (typeof rows)[number]): KlDayRank | undefined => dayOfChart?.day.ranks.get(r.karaka)
  const holderOpen = (r: (typeof rows)[number]): boolean => !dayOfChart && unknown && !r.vacant && (vm.whole || vm.item(r.karaka))
  const open = unknown && rows.some((r) => r.advancement !== null)
  return (
    <section className="panel jm-k" aria-labelledby={headId}>
      <PanelHead
        id={headId}
        iast="Cara kāraka"
        deva="चरकारक"
        note={
          <>
            <Txt>{num(`${scheme.short} · by advancement in the sign`)}</Txt>
            {unverified && (
              <span className="uv" title={unverified}>
                <Badge kind="unverified">Unverified</Badge>
              </span>
            )}
          </>
        }
        noteTitle={`${scheme.long(rahuName)}.`}
        varies={dayOfChart !== null || vm.whole || open}
        variesTitle={dayOfChart ? KARAKA_DAY_MARKED : vm.whole ? wholeTag(KARAKAS_WHOLE, false) : UNDETERMINED_MARKED}
      />
      <div className="jm-body">
        {/* the day ranges' 112 px Advanced column from the first paint under an unknown time, not from JA4's landing: the
            column grew as the layer landed (R-R, C62; IN-karaka §13.6) */}
        <table className={`ptable jm-kt${unknown ? ' kt-day' : ''}`}>
          <colgroup>
            <col className="c-k" />
            <col />
            <col className="c-adv" />
          </colgroup>
          <thead>
            <tr>
              <th scope="col">
                <Txt>Kāraka</Txt>
              </th>
              {/* the whole-record words only before JA4 lands: the day ladder then states each role (IN-karaka §13.6) */}
              <WholeHead on={vm.whole && !dayOfChart} subject="The graha holding each role" record={KARAKAS_WHOLE}>
                Graha
              </WholeHead>
              <WholeHead on={vm.whole && !dayOfChart} subject="The advancements" record={KARAKAS_WHOLE} className="r">
                Advanced
              </WholeHead>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const rk = rankOf(r)
              const one = rk ? holderAllDay(rk) : null
              const held = rk ? (one ? [one] : []) : holderOpen(r) ? [] : r.planets
              const sel = selection?.kind === 'graha' && held.includes(selection.code as PlanetId)
              const tie = r.planets.length > 1
              const fromEnd = held.includes('Ra') && r.advancement !== null
              return (
                <tr
                  key={r.karaka}
                  data-k={r.karaka}
                  className={`${sel ? 'sel' : ''}${r.vacant && !rk ? ' dim' : ''}${held.some((p) => p === hovered) ? ' kl-on' : ''}`.trim() || undefined}
                  onMouseEnter={held.length ? () => setHover({ kind: 'graha', code: held[0]! }) : undefined}
                  onMouseLeave={held.length ? () => setHover(null) : undefined}
                >
                  {/* The kāraka's name in the label language (Devanagari in the Devanagari mode, else IAST: a Sanskrit
                      name, written in IAST in English too), its other script in the tooltip. */}
                  <th scope="row" title={saMode === 'hi' ? KARAKA_NAMES[r.karaka].iast : KARAKA_NAMES[r.karaka].devanagari}>
                    <span className="kc">{r.karaka}</span>
                    <Nm mode={saMode}>{saMode === 'hi' ? KARAKA_NAMES[r.karaka].devanagari : KARAKA_NAMES[r.karaka].iast}</Nm>
                  </th>
                  <td>
                    {rk && dayOfChart ? (
                      one ? (
                        <span className="gs">
                          <GrahaBtn p={one} />
                        </span>
                      ) : (
                        <DayHolders karaka={r.karaka} rk={rk} clock={dayOfChart.clock} />
                      )
                    ) : r.vacant ? (
                      <span className="vacant">
                        <Txt>{num(r.vacant)}</Txt>
                      </span>
                    ) : holderOpen(r) ? (
                      <Undetermined />
                    ) : (
                      <span className="gs">
                        {r.planets.map((p) => (
                          <GrahaBtn key={p} p={p} />
                        ))}
                        {tie && (
                          <span className="tag" title={ties.get(r.karaka) ?? 'These grahas have the same advancement.'}>
                            tie
                          </span>
                        )}
                      </span>
                    )}
                  </td>
                  {rk ? (
                    <td className="r t1">
                      <DayRange karaka={r.karaka} rk={rk} />
                    </td>
                  ) : unknown && r.advancement !== null ? (
                    <td className="r" title={fromEnd ? `${rahuName}’s advancement counts from the end of its sign` : undefined}>
                      <Undetermined />
                    </td>
                  ) : (
                    <td className="r t1" title={fromEnd ? `${rahuName} stands at ${arc(chart.bodies.Ra.degInSign, tie)} in its sign; its advancement counts from the end of the sign; ${rahuFigures(tie)}` : undefined}>
                      {r.advancement === null ? <None /> : arc(r.advancement, tie)}
                    </td>
                  )}
                </tr>
              )
            })}
          </tbody>
        </table>
        {rahu && (
          <p className="h-note jm-foot">
            <Prose parts={[{ n: rahuName }, num(' moves backwards, so its advancement is 30° less its degree in the sign.')]} />
          </p>
        )}
      </div>
    </section>
  )
}

/**
 * The kārakāṃśa over the birth day (IN-karaka §13.6), its `dd`: each Ātmakāraka of the day with the D9 signs of its
 * stretches, the shared arrow and `D9` between, as the ladder's row writes them (`in navāṃśa` for a screen reader), a tie
 * for the AK its own item (`Mo/Sa tie`, heard `Mo and Sa tied as AK`: JA4 gives no sign there), the times in the title.
 * Each fact is in the varies mark where it varies, as the ladder decides it (`karakamshaVaries`, W8, W14; review 1 of
 * the S11 wave 3: one mark over the whole day marked an AK held all day, and a sign held all day): an item's grahas (with
 * a tie's `tie`) and its signs each a mark of their own, a child of the `dd` (a box mark, which keeps the view's
 * underline, base.css), each saying it varies after its own words (review 2 of the S11 wave 3: one `varies` after the
 * whole value did not say which fact varies), and a marked item's grahas set off from its signs by `; in navāṃśa`;
 * `D9` and ` · ` outside every mark (W8; review b2r2 of the S11 green-up:
 * the underline ran under them), each keeping its spaces (`.kk-fix`: a flex item trims them).
 */
function DayKarakamsha({ d, clock }: { d: KlDay; clock: Clock }): React.JSX.Element {
  const vary = karakamshaVaries(d)
  const marked = vary.grahas || vary.signs
  const words = `${karakamshaDayWords(clock, d)}.`
  // each mark titled as a marked value is (`KARAKA_DAY_TITLE`), the day's words on the whole value
  const mark = (on: boolean, node: React.ReactNode): React.ReactNode =>
    on ? (
      <span className="vy" title={`${words} ${KARAKA_DAY_TITLE}`}>
        {node}
        <SrText>{VARIES_SR}</SrText>
      </span>
    ) : (
      node
    )
  return (
    <dd className="kk" title={marked ? `${words} ${KARAKA_DAY_TITLE}` : words}>
      {karakamshaGroups(d).map((gp, i) => (
        <Fragment key={gp.planets.join('/')}>
          {i > 0 && <span className="t3 kk-fix"> · </span>}
          {mark(
            vary.grahas,
            <>
              {gp.planets.map((p, j) => (
                <Fragment key={p}>
                  {j > 0 && <TieSlash />}
                  <GrahaShort p={p} className="gab" />
                </Fragment>
              ))}
              {gp.planets.length > 1 && (
                <>
                  {' '}
                  <span className="tag" data-kk="tie" aria-hidden="true">
                    tie
                  </span>
                  <SrText> tied as AK</SrText>
                </>
              )}
            </>,
          )}
          {/* a tie's item has no sign (JA4 gives none there): no arrow, no `D9` and no mark (review 2 of the S11 wave
              3: an empty titled mark stood there where the signs vary) */}
          {gp.signs.length > 0 && (
            <>
              <Icon name="arrowr" size={10} className="kh-arw" />
              {/* after the grahas' own `varies`, a clause break: `Sa, varies with birth time; in navāṃśa Cp` (review 1
                  of the S11 wave 4: `… varies with birth time in navāṃśa Cp` said Sa varies within the sign) */}
              <SrText>{vary.grahas ? '; in navāṃśa ' : ' in navāṃśa '}</SrText>
              <span className="t3 kk-fix" aria-hidden="true">
                {'D9 '}
              </span>
              {mark(
                vary.signs,
                gp.signs.map((s, j) => (
                  <Fragment key={s}>
                    {j > 0 && ' '}
                    <b data-kk={s}>
                      <SignShort s={s} />
                    </b>
                  </Fragment>
                )),
              )}
            </>
          )}
        </Fragment>
      ))}
    </dd>
  )
}

function Karakamsha({ chart, tabId }: { chart: ChartResult; tabId: string | null }): React.JSX.Element {
  const kk = chart.karakas.karakamsha
  const { mode, display } = useApp()
  const headId = useId()
  // A tie for the Ātmakāraka is several AK assignments: every one is a candidate (jaimini-misc §6.1–6.2).
  const aks = chart.karakas.assignments.flatMap((a) => (a.karaka === 'AK' && a.planet ? [a.planet] : []))
  const tie = tieMessages(chart).get('AK') ?? 'These grahas have the same advancement: each is the Ātmakāraka.'
  // One treatment with the Kāraka Ladder's kārakāṃśa row (IN-karaka §7, R-U): under an unknown birth time the
  // Ātmakāraka reads undetermined by its role's key (`karakas.AK`), and the kārakāṃśa by `karakas.karakamsha` or the
  // AK's key, as do both where the engine lists the record alone; the others hold all day.
  const vm = recordMarks(chart, 'karakas')
  const unknown = chart.unknownTime !== undefined
  // once JA4 has landed, the day's Ātmakāraka and kārakāṃśa as the ladder reads them (IN-karaka §13.6); before, as §7
  const dayOfChart = useKarakaDayOf(chart, tabId)
  const akRank = dayOfChart?.day.ranks.get(chart.karakas.assignments[0]?.karaka ?? 'AK')
  const akAllDay = akRank ? holderAllDay(akRank) : null
  const akOpen = !dayOfChart && unknown && aks.length > 0 && (vm.whole || vm.item('AK'))
  const kkOpen = !dayOfChart && unknown && Boolean(kk) && (vm.whole || vm.item('karakamsha') || vm.item('AK'))
  // The head's tag stands over the card's own kāraka facts that vary (W14, never a card-wide tag over facts that cannot
  // vary): once JA4 has landed, the Ātmakāraka where it changes hands and each fact of the kārakāṃśa that varies, as the
  // ladder decides it (`karakamshaVaries`); before, the facts that read undetermined (review 2 of the S11 wave 3: on a
  // steady day, the AK held all day in one D9 sign, the tag stood over plain values once JA4 landed). Its title names
  // what the D9 chart's own dotted values mean too, where it has any (W16, W17: the card's two kinds of mark).
  const kv = dayOfChart ? karakamshaVaries(dayOfChart.day) : null
  const tagged = kv ? (akRank !== undefined && akAllDay === null) || kv.grahas || kv.signs : akOpen || kkOpen
  const d9 = chartTokenSet(chart, 'D9', 'lagna', display)
  const d9Marked = d9 !== null && (d9.lagnaVaries || d9.tokens.some((t) => t.varies))
  const lines = dayOfChart ? KARAKAMSHA_DAY_MARKED : vm.whole ? wholeTag(KARAKAS_WHOLE, false) : KARAKAMSHA_UNDETERMINED_MARKED
  return (
    <section className="panel jm-kk" aria-labelledby={headId}>
      <PanelHead id={headId} iast="Kārakāṃśa" deva="कारकांश" note="the Ātmakāraka’s navāṃśa" varies={tagged} variesTitle={karakamshaTag(lines, d9Marked)} />
      <div className="jm-body">
        <dl className="jm-kv">
          <dt lang="sa-Latn">Ātmakāraka</dt>
          <dd>
            {dayOfChart && akRank ? (
              akAllDay ? (
                <span className="gs">
                  <GrahaBtn p={akAllDay} />
                </span>
              ) : (
                <DayHolders karaka="AK" rk={akRank} clock={dayOfChart.clock} />
              )
            ) : aks.length === 0 ? (
              <None />
            ) : akOpen ? (
              <Undetermined />
            ) : (
              <span className="gs">
                {aks.map((p) => (
                  <GrahaBtn key={p} p={p} />
                ))}
                {aks.length > 1 && (
                  <span className="tag" title={tie}>
                    tie
                  </span>
                )}
              </span>
            )}
          </dd>
          <dt lang="sa-Latn">Kārakāṃśa</dt>
          {dayOfChart ? (
            <DayKarakamsha d={dayOfChart.day} clock={dayOfChart.clock} />
          ) : (
            <dd className="kk">
              {!kk ? (
                <None />
              ) : kkOpen ? (
                <Undetermined />
              ) : (
                <>
                  {kk.candidates.map((c, i) => (
                    <span key={c.planet} className="cand">
                      {i > 0 && <span className="t3"> or </span>}
                      <SignText s={c.d9Sign} slot />
                      {kk.ambiguous && (
                        <span className="t3">
                          {' '}
                          (<Nm>{grahaName(c.planet, mode)}</Nm>)
                        </span>
                      )}
                    </span>
                  ))}
                  {kk.ambiguous && (
                    <span className="tag" title="The Ātmakāraka is tied: each tied graha’s navāṃśa is a candidate.">
                      tie
                    </span>
                  )}
                </>
              )}
            </dd>
          )}
        </dl>
        {/* The kārakāṃśa is a fixed fact, not a selection: the chart does not light it (the accent wash is the focus
            bhāva's); the fact above names the sign. */}
        <div className="jm-chart d9">
          <ChartView chart={chart} varga="D9" chartId="jm-karakamsha" title="D9 Navāṃśa" heading caption={false} size={310} />
        </div>
      </div>
    </section>
  )
}

// ---------------------------------------------------------------------------------------------------
// Ārūḍhas, special lagnas, upagrahas, tārā
// ---------------------------------------------------------------------------------------------------

/**
 * "Scorpio co-lord Ma over Ke · Ke occupies the sign": the sign, the lord, the co-lord it beat and why, in the label
 * language. On an unknown birth time the decision (the lord, the one it beat and why) takes the mark by its own key
 * (`on`) or as part of a record judged whole (`whole`); the sign it is about cannot move.
 */
function CoLord({ sign0, r, on = false, whole = null }: { sign0: number; r: ArudhaSet['coLords']['scorpio']; on?: boolean; whole?: WholeRecord | null }): React.JSX.Element {
  const { mode } = useApp()
  const other = r.candidates.find((c) => c !== r.lord) ?? null
  const subject = `The ${signName(sign0, mode)} co-lord and the reason`
  const tip = on ? VARIES_TITLE : whole ? wholeTitle(subject, whole) : null
  const t = (base: string): string => (tip ? `${base}. ${tip}` : base)
  return (
    <div className="co">
      <span className="t3">
        <Nm>{signName(sign0, mode)}</Nm> co-lord
      </span>{' '}
      <MarkedFact on={on} whole={whole} subject={subject}>
        <b title={t(grahaTitle(r.lord, mode))}>
          <GrahaShort p={r.lord} />
        </b>
        {other && (
          <>
            <span className="t3"> over </span>
            <span className="lost" title={t(grahaTitle(other, mode))}>
              <GrahaShort p={other} />
            </span>
          </>
        )}
        <span className="t3">
          {' · '}
          <Prose parts={coLordReason(String(r.rule), other)} />
        </span>
      </MarkedFact>
    </div>
  )
}

/**
 * The ārūḍha padas of one varga (jaimini-misc §7, §7.4): the D1 by default, any charted varga from the selector on the
 * facts' line (the engine's `arudhas.byVarga`, each set from that varga's own lagna and the grahas' signs in it, with its
 * own Upapada and co-lord decisions). The facts, the table and the co-lord sentences are all the chosen varga's; the
 * selector sits on the facts' line because it chooses what that line and the table under it say.
 */
function Arudhas({ chart }: { chart: ChartResult }): React.JSX.Element {
  const { display, mode } = useApp()
  const num = (x: string): string => toNumerals(x, display.format.numerals)
  const [chosen, setChosen] = useState<VargaKey>('D1')
  const vargas = arudhaVargas(chart)
  const varga: VargaKey = vargas.includes(chosen) ? chosen : 'D1'
  const a: ArudhaSet = arudhaSetOf(chart, varga)
  const headId = useId()
  const solo = useNamesOnly()
  // The two named padas in one pattern, each with the pada it is (the table's "A1 (AL)" and "A12 (UL)"): the Upapada
  // is A12 or A2 by `arudha.upapadaHouse` and the varga's lagna, so its pada is a fact, and the Ārūḍha lagna states its own alike.
  const named: readonly [string, number, number][] = [
    ['AL', 1, a.al],
    ['UL', a.ulHouse, a.ul],
  ]
  // W14: each pada's sign by its own key (`arudhas.<K>.A<n>`), the lord used by `arudhas.<K>.A<n>.lord`, the Upapada by
  // `arudhas.<K>.UL` (its house and sign) or its pada's, a co-lord decision by `arudhas.<K>.colord.<sign>`; where the
  // engine judges the padas only as a whole (the record's key alone), the Rāśi and Lord used heads, the AL and UL signs
  // and the co-lord decisions take the mark with the words "may change", and no cell does.
  const vm = recordMarks(chart, 'arudhas')
  const whole = vm.whole ? ARUDHAS_WHOLE : null
  const padaOn = (n: number): boolean => vm.item(`${varga}.A${n}`)
  const lordOn = (n: number): boolean => vm.item(`${varga}.A${n}.lord`)
  const namedOn = (code: string, house: number): boolean => padaOn(house) || (code === 'UL' && vm.item(`${varga}.UL`))
  const coOn = (sign: 'scorpio' | 'aquarius'): boolean => vm.item(`${varga}.colord.${sign}`)
  const cells = a.padas.some((p) => padaOn(p.house) || lordOn(p.house)) || named.some(([code, house]) => namedOn(code, house)) || coOn('scorpio') || coOn('aquarius')
  return (
    <section className="panel jm-a" aria-labelledby={headId}>
      <PanelHead id={headId} iast="Ārūḍha pada" deva="आरूढ पद" note="BPHS 29 · counted from each house lord" varies={vm.whole || cells} variesTitle={vm.whole ? wholeTag(ARUDHAS_WHOLE, cells) : VARIES_MARKED} />
      <div className="jm-body">
        <div className="factline">
          {named.map(([code, house, sign]) => (
            <span key={code} className="f">
              {code} <span className="t3">{num(`A${house}`)}</span>{' '}
              <MarkedFact on={namedOn(code, house)} whole={whole} subject={code === 'AL' ? 'The Ārūḍha Lagna' : 'The Upapada'}>
                <SignText s={sign} />
              </MarkedFact>
            </span>
          ))}
          {vargas.length > 1 && (
            <select
              className="jm-vsel"
              aria-label="Ārūḍha padas of the varga"
              title="The ārūḍha padas of this varga, from its own lagna and the grahas’ signs in it"
              value={varga}
              onChange={(e) => setChosen(e.target.value as VargaKey)}
            >
              {vargas.map((k) => (
                <option key={k} value={k} lang="sa-Latn">
                  {vargaTitle(k)}
                </option>
              ))}
            </select>
          )}
        </div>
        <table className="ptable jm-at">
          <colgroup>
            <col className="c-pada" />
            <col />
            <col className="c-lord" />
          </colgroup>
          <thead>
            <tr>
              <th scope="col">Pada</th>
              <WholeHead on={vm.whole} subject="The padas’ signs" record={ARUDHAS_WHOLE}>
                <Txt>Rāśi</Txt>
              </WholeHead>
              <WholeHead on={vm.whole} subject="The lords used" record={ARUDHAS_WHOLE}>
                Lord used
              </WholeHead>
            </tr>
          </thead>
          <tbody>
            {a.padas.map((p) => (
              <tr key={p.house} className={p.house === 1 || p.house === a.ulHouse ? 'named' : undefined}>
                <th scope="row">{num(arudhaRowLabel(p.house, a.ulHouse))}</th>
                <td {...vyCell(padaOn(p.house), '')}>
                  {/* The sign in a slot as wide as its script's widest abbreviation (the longitudes' slot), or in
                      Devanagari its widest name (`useNamesOnly`), so every tag starts on one x. */}
                  <b title={solo ? chartsForm(signTitle(p.sign, mode), signAbbr(p.sign, display.labels.script), signName(p.sign, mode)) : signTitle(p.sign, mode)}>
                    {solo ? <Nm className="pslot solo">{signName(p.sign, mode)}</Nm> : <Ab className="pslot">{signAbbr(p.sign, display.labels.script)}</Ab>}
                  </b>
                  {p.exceptionApplied && (
                    <span className="tag" title="The pada fell in the house itself or in the seventh from it, so the tenth from where it fell is taken (BPHS 29.4–5).">
                      tenth taken
                    </span>
                  )}
                  <VariesSr on={padaOn(p.house)} />
                </td>
                <td {...vyCell(lordOn(p.house), '', solo ? chartsForm(grahaTitle(p.lordUsed, mode), pointAbbr(p.lordUsed, display), grahaName(p.lordUsed, mode)) : grahaTitle(p.lordUsed, mode))}>
                  <GrahaShort p={p.lordUsed} />
                  <VariesSr on={lordOn(p.house)} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="jm-co">
          <CoLord sign0={7} r={a.coLords.scorpio} on={coOn('scorpio')} whole={whole} />
          <CoLord sign0={10} r={a.coLords.aquarius} on={coOn('aquarius')} whole={whole} />
        </div>
      </div>
    </section>
  )
}

/** "1 h 12 min after sunrise (3.0 ghaṭī)": both truncated (display §4). */
function elapsedText(minutes: number, ghatis: number | null, num: (s: string) => string): string {
  const total = Math.floor(minutes)
  const h = Math.floor(total / 60)
  const m = total % 60
  const g = ghatis === null ? '' : ` (${num(truncFixed(ghatis, 1))} ghaṭī)`
  return `${h > 0 ? `${num(String(h))} h ` : ''}${num(String(m))} min after sunrise${g}`
}

/**
 * A special lagna's or upagraha's row head: its Latin code (`pointRowCode`: two ASCII letters, Kāla's "Ka"), then its
 * name in the label language (Devanagari in the Devanagari mode, else IAST), the other script in the tooltip. `same`:
 * the one Gulika = Māndi row.
 */
function PointHead({ code, same }: { code: PointRowCode; same?: boolean }): React.JSX.Element {
  const { mode } = useApp()
  const sa = sanskritMode(mode)
  const one = saLabel(POINT_ROW_NAMES[code], mode)
  const md = saLabel(POINT_ROW_NAMES.Md, mode)
  const name = same ? { text: `${one.text} = ${md.text}`, other: `${one.other} = ${md.other}` } : one
  return (
    <th scope="row" title={name.other}>
      <span className="kc">
        {pointRowCode(code)}
      </span>
      <Nm mode={sa} className="gname">
        {name.text}
      </Nm>
    </th>
  )
}

function SpecialLagnas({ chart }: { chart: ChartResult }): React.JSX.Element {
  const { display, mode } = useApp()
  const s = chart.specialLagnas
  const headId = useId()
  const num = (x: string): string => toNumerals(x, display.format.numerals)
  // Śrī lagna needs no sunrise (jaimini-misc §8.5): only the others take the engine's polar reason.
  const polar = polarReason(chart, 'specialLagnas')
  const rows: [PointRowCode, number | null, boolean][] = [
    ['BL', s.bhava, true],
    ['HL', s.hora, true],
    ['GL', s.ghati, true],
    ['SL', s.sree, false],
    ['PP', s.pranapada, true],
  ]
  // W14: on an unknown birth time the engine's one key for the special lagnas (`specialLagnas`) covers every value the
  // card shows, each read from the birth moment (the elapsed time, the Lagna, the Moon): each is marked, and the head's
  // tag summarises them. The Varṇada Lagna's missing degree is no fact the day can move, and is never marked.
  const v = varies(chart, 'specialLagnas')
  const absent = (byDay: boolean): React.JSX.Element => <AbsentCells reason={byDay ? polar : null} vy={v} />
  const elapsed = s.elapsedMinutes === null ? polar.text : elapsedText(s.elapsedMinutes, s.ghatis, num)
  return (
    <section className="panel jm-sl" aria-labelledby={headId}>
      <PanelHead
        id={headId}
        title="Special lagnas"
        deva="विशेष लग्न"
        note={
          elapsed &&
          (v ? (
            <span className="vy" title={VARIES_TITLE}>
              <Txt>{elapsed}</Txt>
              <VariesSr on />
            </span>
          ) : (
            elapsed
          ))
        }
        varies={v}
        variesTitle={VARIES_MARKED}
      />
      <div className="jm-body">
        <table className="ptable jm-slt jm-lt">
          <colgroup>
            <col />
            <col className="c-ls" />
            <col className="c-lf" />
          </colgroup>
          <thead>
            <tr>
              <th scope="col">Point</th>
              <th scope="col" colSpan={2} className="r">
                Longitude
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map(([code, lon, byDay]) => (
              <tr key={code}>
                <PointHead code={code} />
                {lon === null ? absent(byDay) : <LonCells lon={lon} vy={v} />}
              </tr>
            ))}
            <tr>
              <PointHead code="VL" />
              {s.varnadaSign === null ? absent(true) : <SignOnlyCells s={s.varnadaSign} vy={v} title={`${signTitle(s.varnadaSign, mode)}: the Varṇada Lagna is a sign, so it has no degree (BPHS 5.13–14)`} />}
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  )
}

function Upagrahas({ chart }: { chart: ChartResult }): React.JSX.Element {
  const { display, mode } = useApp()
  const u = chart.upagrahas
  const zone = displayZone(chart.input, chart.time, display)
  const headId = useId()
  const num = (x: string): string => toNumerals(x, display.format.numerals)
  const sun: [PointRowCode, number, string][] = [
    ['Dh', u.dhuma, 'dhuma'],
    ['Vy', u.vyatipata, 'vyatipata'],
    ['Pv', u.parivesha, 'parivesha'],
    ['IC', u.indrachapa, 'indrachapa'],
    ['UK', u.upaketu, 'upaketu'],
  ]
  const same = u.gulikaEqualsMandi === true
  const timed: [PointRowCode, TimeUpagraha | null, string][] = [
    ...(same
      ? ([['Gk', u.gulika, 'gulika']] as [PointRowCode, TimeUpagraha | null, string][])
      : ([
          ['Gk', u.gulika, 'gulika'],
          ['Md', u.mandi, 'mandi'],
        ] as [PointRowCode, TimeUpagraha | null, string][])),
    ['Kl', u.kaala, 'kaala'],
    ['Mr', u.mrityu, 'mrityu'],
    ['Ap', u.ardhaprahara, 'ardhaprahara'],
    ['Yg', u.yamaghantaka, 'yamaghantaka'],
  ]
  // W14: each row by its own engine keys. A by-time row's longitude, Rises and Part by `upagrahas.<key>` (listed on every
  // unknown birth time); a Sun-based row's figure by `upagrahas.<key>` (the Sun never stands still) and its sign by
  // `upagrahas.<key>.sign`, listed only on a day its point crosses a sign (unknown-time §UT-7.2, jaimini-misc §9.1). The
  // head's tag only summarises the values so marked.
  const rowVaries = (key: string): boolean => varies(chart, `upagrahas.${key}`)
  const v = [...timed, ...sun].some(([, , key]) => rowVaries(key))
  const polar = polarReason(chart, 'upagrahas')
  const gk = saLabel(POINT_ROW_NAMES.Gk, mode).text
  const md = saLabel(POINT_ROW_NAMES.Md, mode).text
  return (
    <section className="panel jm-u" aria-labelledby={headId}>
      <PanelHead
        id={headId}
        iast="Upagraha"
        deva="उपग्रह"
        note={same ? <Prose parts={[{ n: gk }, ' and ', { n: md }, ' coincide under the conventions in force']} /> : 'from the Sun, and from the day and night parts'}
        varies={v}
        variesTitle={VARIES_MARKED}
      />
      {/* W18: the two tables stand side by side, row by row, so a Sun-based row's marks and the by-time row's beside it
          are one line's though not siblings; base.css's `.vy-line` gives every mark of the two the Devanagari depth
          when any of them holds Devanagari (a by-time row's sign), as the Special lagnas' rows beside them take it. */}
      <div className="jm-body jm-ucols vy-line">
        <table className="ptable jm-ut jm-lt sun">
          <colgroup>
            <col />
            <col className="c-ls" />
            <col className="c-lf" />
          </colgroup>
          <thead>
            <tr>
              <th scope="col">From the Sun</th>
              <th scope="col" colSpan={2} className="r">
                Longitude
              </th>
            </tr>
          </thead>
          <tbody>
            {sun.map(([code, lon, key]) => (
              <tr key={code}>
                <PointHead code={code} />
                <LonCells lon={lon} vy={rowVaries(key)} signVy={rowVaries(`${key}.sign`)} />
              </tr>
            ))}
          </tbody>
        </table>
        <table className="ptable jm-ut jm-lt timed">
          <colgroup>
            <col />
            <col className="c-ls" />
            <col className="c-lf" />
            <col className="c-time" />
            <col className="c-part" />
          </colgroup>
          <thead>
            <tr>
              <th scope="col">By time</th>
              <th scope="col" colSpan={2} className="r">
                Longitude
              </th>
              <th scope="col" className="r">
                Rises
              </th>
              <th scope="col" className="r">
                Part
              </th>
            </tr>
          </thead>
          <tbody>
            {timed.map(([code, t, key]) => {
              const vy = rowVaries(key)
              return (
                <tr key={code}>
                  <PointHead code={code} same={code === 'Gk' && same} />
                  {t ? <LonCells lon={t.lon} vy={vy} /> : <AbsentCells reason={polar} vy={vy} />}
                  <td {...vyCell(vy, 'r')}>
                    {t ? fmtTime(t.instantJdUt, zone, display) : <None />}
                    <VariesSr on={vy} />
                  </td>
                  <td {...vyCell(vy, 'r')}>
                    {t ? `${t.night ? 'night' : 'day'} ${num(String(t.portion))}` : <None />}
                    <VariesSr on={vy} />
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </section>
  )
}

function Tara({ chart }: { chart: ChartResult }): React.JSX.Element {
  const { display, mode } = useApp()
  // The tārā's name in the label language (Devanagari in the Devanagari mode, else IAST), the other script its tooltip.
  const tara = (n: keyof typeof TARA_NAMES): { text: string; other: string } => saLabel(TARA_NAMES[n], mode)
  const { selection } = useSelectionOnly()
  const headId = useId()
  const num = (x: number): string => toNumerals(String(x), display.format.numerals)
  return (
    <section className="panel jm-t" aria-labelledby={headId}>
      <PanelHead id={headId} iast="Tārā bala" deva="तारा बल" note="counted from the Moon’s nakṣatra" varies={PLANET_IDS.some((p) => varies(chart, `tara.${p}`))} variesTitle={VARIES_MARKED} />
      <div className="jm-body">
        <table className="ptable jm-tt">
          <colgroup>
            <col className="c-g" />
            <col className="c-n" />
            <col />
          </colgroup>
          <thead>
            <tr>
              <th scope="col">Graha</th>
              <th scope="col" className="r">
                Count
              </th>
              <th scope="col">
                <Txt>Tārā</Txt>
              </th>
            </tr>
          </thead>
          <tbody>
            {PLANET_IDS.map((p) => {
              const t = chart.tara[p]
              const sel = selection?.kind === 'graha' && selection.code === p
              // W14/W16: a tārā the unknown birth time decides (its graha's own key, `tara.<P>`) carries the shared
              // varies mark on its count and its tārā, as the upagrahas' values do, not a "varies" word beside it.
              const vy = varies(chart, `tara.${p}`)
              return (
                <tr key={p} className={sel ? 'sel' : undefined}>
                  <th scope="row">
                    <GrahaBtn p={p} />
                  </th>
                  <td {...vyCell(vy, 'r')}>{num(t.count)}</td>
                  <td {...vyCell(vy, '', tara(t.name).other)}>
                    <span className={vy ? undefined : 't3'}>{num(t.tara)}</span> <Nm mode={sanskritMode(mode)}>{tara(t.name).text}</Nm>
                    <VariesSr on={vy} />
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </section>
  )
}

// ---------------------------------------------------------------------------------------------------
// Rāśi dṛṣṭi
// ---------------------------------------------------------------------------------------------------

function RasiDrishti({ chart }: { chart: ChartResult }): React.JSX.Element {
  const { display, mode } = useApp()
  const { selection, select } = useSelectionOnly()
  const headId = useId()
  // The sign in focus anywhere: a sign, or the sign of a house in the chart it was picked in (0..11).
  const s1 = selection && selection.kind !== 'graha' ? mappedSign(selection, chart.lagna.sign + 1, 'same-sign') : null
  const from = s1 === null ? null : s1 - 1
  const targets = from === null ? [] : (chart.dignity.rasiAspects[from] ?? []).map((s) => s + 1)
  // In Devanagari the rows and the aspect lists write each sign by its name alone (`useNamesOnly`: one form per sign).
  const namesOnly = useNamesOnly()
  const caption: ReactNode = (
    <span className="cap">
      {from === null ? (
        'Press a sign in the table: the signs it aspects are hatched.'
      ) : (
        <>
          Hatched: the signs <Nm>{signName(from, mode)}</Nm> aspects.
        </>
      )}
    </span>
  )
  return (
    <section className="panel jm-d" aria-labelledby={headId}>
      <PanelHead id={headId} iast="Rāśi dṛṣṭi" deva="राशि दृष्टि" note="BPHS 8 · sign to sign" />
      <div className="jm-dcols">
        <table className="ptable jm-dt">
          <colgroup>
            <col className="c-sign" />
            <col />
          </colgroup>
          <thead>
            <tr>
              <th scope="col">
                <Txt>Rāśi</Txt>
              </th>
              <th scope="col">Aspects</th>
            </tr>
          </thead>
          <tbody>
            {chart.dignity.rasiAspects.map((list, s) => {
              const on = from === s
              return (
                <tr key={s} className={on ? 'sel' : undefined}>
                  <th scope="row">
                    <button type="button" className="jm-s" aria-pressed={on} title={signTitle(s, mode)} onClick={() => select(on ? null : { kind: 'sign', s: s + 1 })}>
                      {namesOnly ? (
                        <Nm className="gname solo">{signName(s, mode)}</Nm>
                      ) : (
                        <>
                          <Ab className="gab">{signAbbr(s, display.labels.script)}</Ab>
                          <Nm className="gname">{signName(s, mode)}</Nm>
                        </>
                      )}
                    </button>
                  </th>
                  <td>
                    {list.map((t, i) => (
                      <span key={t} className="asp" title={signTitle(t, mode)}>
                        {i > 0 && <span className="t3">, </span>}
                        {namesOnly ? <Nm>{signName(t, mode)}</Nm> : <Ab>{signAbbr(t, display.labels.script)}</Ab>}
                      </span>
                    ))}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
        <div className="jm-chart">
          <ChartView chart={chart} varga="D1" chartId="jm-drishti" title="Rāśi dṛṣṭi" heading caption={caption} aspects="rasi" extraHighlight={targets} size={340} />
        </div>
      </div>
    </section>
  )
}

// ---------------------------------------------------------------------------------------------------
// Argalā
// ---------------------------------------------------------------------------------------------------

/** The grahas of an argalā or obstruction place by their short forms (in Devanagari by name), or the empty value. */
function GrahaList({ ps }: { ps: readonly PlanetId[] }): React.JSX.Element {
  const { display, mode } = useApp()
  const solo = useNamesOnly()
  if (ps.length === 0) return <None />
  return (
    <span className="gl">
      {ps.map((p, i) => (
        <span key={p} title={solo ? chartsForm(grahaTitle(p, mode), pointAbbr(p, display), grahaName(p, mode)) : grahaTitle(p, mode)}>
          {i > 0 && ' '}
          <GrahaShort p={p} />
        </span>
      ))}
    </span>
  )
}

/**
 * One argalā pair's outcome (points §7.5), the engine's, in words; `none` says why it is empty in its tooltip. `vy`: the
 * unknown birth time decides it (the pair's own key), so it takes the shared mark, its empty value included (another
 * birth time may give an outcome).
 */
function ArgalaOutcomeCell({ e, vy = false }: { e: ArgalaEntry; vy?: boolean }): React.JSX.Element {
  const words = ARGALA_OUTCOME_WORDS[e.outcome]
  if (e.outcome === 'none')
    return (
      <td {...vyCell(vy, 'oc', e.rule === 'points.argala.vipareeta' ? 'Fewer than three malefics in the 3rd: no viparīta argalā' : 'No graha in the argalā place: nothing to obstruct')}>
        <None />
        <VariesSr on={vy} />
      </td>
    )
  return (
    <td {...vyCell(vy, `oc ${e.outcome}`)}>
      {e.outcome === 'argala' ? (
        <b>
          <Txt>{words}</Txt>
        </b>
      ) : (
        <Txt>{words}</Txt>
      )}
      <VariesSr on={vy} />
    </td>
  )
}

/**
 * Argalā and virodhārgalā (points §7; BPHS 31.2–9): for one reference at a time, a bhāva of the D1 (whole signs from the
 * Lagna) or the Ārūḍha Lagna, chosen in the head, the five pairs the engine reports in its order (2/12, 4/10, 11/3, the
 * secondary 5/9 and the viparīta 3/11): each place counted from the reference, its sign and its grahas, and the
 * engine's outcome by count (more grahas prevail; equal counts are a tie, strength not compared). A reference counted
 * backwards (the Ketu reversal setting) says so on the facts' line.
 */
function Argala({ chart, argala }: { chart: ChartResult; argala: readonly ArgalaAtReference[] }): React.JSX.Element | null {
  const { display, mode } = useApp()
  const num = (x: string): string => toNumerals(x, display.format.numerals)
  const [ref, setRef] = useState<ArgalaReference>(1)
  const headId = useId()
  const at = argala.find((r) => r.reference === ref) ?? argala[0]
  if (!at) return null
  const where = (r: ArgalaAtReference): string => (r.reference === 'AL' ? 'the Ārūḍha Lagna' : `bhāva ${num(String(r.reference))}`)
  const vip = at.entries.some((e) => e.rule === 'points.argala.vipareeta' && e.givers.length > 0)
  // W14: the reference's sign by its own key (`argala.<R>`), each pair (its two signs, their grahas and the outcome) by
  // `argala.<R>.<a>/<b>`; the counts are fixed. Where the engine judges the argalā only as a whole (the record's key
  // alone), the reference's sign and the Argalā, Virodhārgalā and Outcome heads take the mark with the words "may
  // change", and no cell does.
  const vm = recordMarks(chart, 'argala')
  const whole = vm.whole ? ARGALA_WHOLE : null
  const pairOn = (e: ArgalaEntry): boolean => vm.item(`${at.reference}.${e.houses.join('/')}`)
  const refOn = vm.item(String(at.reference))
  const cells = refOn || at.entries.some(pairOn)
  return (
    <section className="panel jm-ag" aria-labelledby={headId}>
      <PanelHead id={headId} iast="Argalā" deva="अर्गला" note="BPHS 31 · more grahas prevail" varies={vm.whole || cells} variesTitle={vm.whole ? wholeTag(ARGALA_WHOLE, cells) : VARIES_MARKED}>
        <Segmented
          small
          label="Argalā counted from"
          value={at.reference}
          onChange={setRef}
          options={argala.map((r) => ({ value: r.reference, label: num(argalaReferenceLabel(r.reference)), title: `Counted from ${where(r)}: ${signTitle(r.sign, mode)}` }))}
        />
      </PanelHead>
      <p className="factline">
        <span className="f">
          <Txt>{`Counted from ${where(at)}`}</Txt>{' '}
          <MarkedFact on={refOn} whole={whole} subject="The sign counted from">
            <SignText s={at.sign} />
          </MarkedFact>
        </span>
        {at.reversed && at.reversedBy && (
          <span className="f">
            counted backwards: <Nm>{grahaName(at.reversedBy, mode)}</Nm> in the sign
          </span>
        )}
      </p>
      <table className="ptable jm-agt">
        <colgroup>
          <col className="c-rule" />
          <col className="c-h" />
          <col className="c-s" />
          <col />
          <col className="c-h" />
          <col className="c-s" />
          <col />
          <col className="c-oc" />
        </colgroup>
        <thead>
          <tr>
            <th scope="col">Rule</th>
            <WholeHead on={vm.whole} subject="The argalā places’ signs and grahas" record={ARGALA_WHOLE} scope="colgroup" colSpan={3}>
              <Txt>Argalā</Txt>
            </WholeHead>
            <WholeHead on={vm.whole} subject="The obstruction places’ signs and grahas" record={ARGALA_WHOLE} scope="colgroup" colSpan={3}>
              <Txt>Virodhārgalā</Txt>
            </WholeHead>
            <WholeHead on={vm.whole} subject="The outcomes" record={ARGALA_WHOLE}>
              Outcome
            </WholeHead>
          </tr>
        </thead>
        <tbody>
          {at.entries.map((e) => {
            const rule = ARGALA_RULE_TEXT[e.rule]
            const vy = pairOn(e)
            return (
              <tr key={e.houses.join('/')}>
                <th scope="row" title={rule.title}>
                  <Txt>{rule.name}</Txt>
                </th>
                <td className="r hn">
                  {num(String(e.houses[0]))}
                </td>
                <td {...vyCell(vy, '')}>
                  <SignText s={e.signs[0]} />
                </td>
                <td {...vyCell(vy, 'gs-cell')}>
                  <GrahaList ps={e.givers} />
                </td>
                <td className="r hn">
                  {num(String(e.houses[1]))}
                </td>
                <td {...vyCell(vy, '')}>
                  <SignText s={e.signs[1]} />
                </td>
                <td {...vyCell(vy, 'gs-cell')}>
                  <GrahaList ps={e.obstructors} />
                </td>
                <ArgalaOutcomeCell e={e} vy={vy} />
              </tr>
            )
          })}
        </tbody>
      </table>
      {vip && (
        <p className="h-note jm-foot">
          <Txt>With viparīta argalā the malefics in the third give argalā rather than obstruct the eleventh’s (P. V. R. Narasimha Rao, section 10.6; disputed).</Txt>
        </p>
      )}
    </section>
  )
}
