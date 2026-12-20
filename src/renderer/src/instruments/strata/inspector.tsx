/**
 * The Varga Strata's inspector section (INSTRUMENTS T1-04, R9; docs/spec/redesign/IN-strata.md §4, §10): on the Vargas
 * view, the Viṃśopaka table of the set the tab's strata show (each scored graha's score, grade and band; under an
 * unknown birth time the day's range of the score and its grades and bands, VA2, or `undetermined` where the engine
 * gave no range, with the grade where it holds), then the focus graha's contributions in the drawing's order, each with
 * its points (the day's range of an open viśva). It is registered at load and rendered by the Inspector's
 * instrument-section hook; it reads the engine's output only, through strata/layout.ts `strataData` (D24).
 */
import { Fragment, useMemo } from 'react'
import type { PlanetId } from '@shared/types'
import { Txt } from '../../components/ui'
import { VARIES_TITLE } from '../../components/planetFacts'
import { langOf } from '../../model/names'
import { truncFixed, UNDETERMINED, UNDETERMINED_TITLE } from '../../model/vargaView'
import { useApp } from '../../state'
import { useInstrumentView } from '../kit/bus'
import { registerInspectorSection, type InspectorSectionProps } from '../kit/inspector'
import { isScheme, listSep, scoreTitle, scoreWords, STRATA_ID, strataData, type StrataData, type StrataRow } from './layout'

/**
 * A row's grade word and `band k of N`, as the score block writes them; where the birth day takes several grades, their
 * words joined as a list is said and `bands a–b of N`. Each IAST grade name is tagged on its own, the joining words not.
 */
function Grade({ d, r }: { d: StrataData; r: StrataRow }): React.JSX.Element {
  const w = scoreWords(d, r)
  const n = w.gradeList.length
  return (
    <>
      {w.gradeList.map((g, i) => (
        <Fragment key={i}>
          {listSep(i, n)}
          {g.lang === 'sa' ? <span lang="sa-Latn">{g.text}</span> : g.text}
        </Fragment>
      ))}
      {w.band && <span className="num">{`, ${d.num(w.band)}`}</span>}
    </>
  )
}

export function StrataSection({ chart, tabId, selection }: InspectorSectionProps): React.JSX.Element {
  const { display, mode } = useApp()
  const m = useInstrumentView(tabId, STRATA_ID).mode
  const scheme = isScheme(m) ? m : 'shodasavarga'
  // the data the strata card reads, kept across a selection or hover change (a cursor move re-renders this section)
  const d = useMemo(() => strataData(chart, scheme, display, mode), [chart, scheme, display, mode])
  const focus = selection?.kind === 'graha' ? d.rows.find((r) => r.graha === (selection.code as PlanetId)) : undefined
  const signLang = langOf(mode)
  return (
    <div className="st-ins" data-scheme={d.scheme}>
      <p className="st-ins-n">
        <Txt>{`${d.schemeName}: ${d.num(String(d.count))} vargas, of ${d.num('20')}`}</Txt>
      </p>
      <dl className="kv">
        {d.rows.map((r) => [
          <dt key={`${r.graha}-k`} lang={r.nameLang}>
            {r.name}
          </dt>,
          <dd key={`${r.graha}-v`}>
            {r.scoreDay === null ? (
              <span className="vy" title={UNDETERMINED_TITLE}>
                {UNDETERMINED}
              </span>
            ) : r.scoreDay.lo < r.scoreDay.hi ? (
              // the day's range, titled as the strata's score and said over the birth day, as the table says it (IN-strata §4)
              <span className="num" title={d.figs(scoreTitle(d, r.scoreDay))}>
                {d.num(scoreWords(d, r).score)}
                <span className="visually-hidden"> over the birth day</span>
              </span>
            ) : (
              <span className="num">{d.num(scoreWords(d, r).score)}</span>
            )}
            {r.grades !== null && (
              <>
                {' '}
                <Grade d={d} r={r} />
              </>
            )}
          </dd>,
        ])}
      </dl>
      {focus && (
        <dl className="kv" aria-label={`${focus.word}: contributions in the ${d.schemeName}`}>
          {focus.cells.map((c) => [
            <dt key={`${c.varga}-k`}>{c.varga}</dt>,
            <dd key={`${c.varga}-v`}>
              {c.signOpen ? (
                <span className="vy" title={VARIES_TITLE} lang={signLang}>
                  {c.name}
                </span>
              ) : (
                <span lang={signLang}>{c.name}</span>
              )}
              {' · '}
              {c.open && c.day ? (
                <span className="num">{`viśva ${d.num(`${c.day.lo}–${c.day.hi}`)} over the birth day`}</span>
              ) : c.open ? (
                <span className="vy" title={UNDETERMINED_TITLE}>{`viśva ${UNDETERMINED}`}</span>
              ) : (
                <span className="num">{`viśva ${d.num(String(c.vishwa))} × weight ${d.num(String(c.weight))} / ${d.num('20')} = ${d.num(truncFixed(c.points, 3))}`}</span>
              )}
            </dd>,
          ])}
        </dl>
      )}
    </div>
  )
}

registerInspectorSection({
  id: `${STRATA_ID}.vimshopaka`,
  title: 'Viṃśopaka',
  order: 40,
  applies: (p) => p.section === 'vargas',
  Body: StrataSection,
})
