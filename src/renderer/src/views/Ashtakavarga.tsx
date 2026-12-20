/**
 * Aṣṭakavarga (display §8.4; plan-redesign §3.6; docs/spec/redesign/U6.md). Owner U6.
 *
 * (a) The BAV grid on the data-ink ramp, SAV under a 2 px rule, sign / house-from-Lagna columns and the engine's
 * śodhana reductions, every total checked against the engine's expected total; (b) the prastāra of the graha whose row
 * is pressed (rows in kakṣyā order, glyphs per `display.av.pointGlyph`), its column sums checked against the BAV row;
 * (c) the chart form (SAV or one graha's BAV) with optional SAV bands; and the piṇḍas. The SAV bands
 * (`display.av.savBands`, off by default: they are interpretive) shade the grid's SAV row and the chart form alike, with
 * one legend under each. Values come from the engine (D24): the view only orders, formats and compares them.
 */
import { useId, useMemo, useState, useSyncExternalStore, type ReactNode } from 'react'
import type { AvContributor, ChartResult, PointId, SevenPlanetId } from '@shared/types'
import { SEVEN_PLANET_IDS } from '@shared/types'
import { toNumerals } from '@shared/format'
import { AvGrid, HouseNumber, houseHeadTitle, type AvGridRow } from '../components/AvGrid'
import { ChartView } from '../components/ChartView'
import { Icon } from '../components/Icon'
import { PointMark } from '../components/PointMark'
import { VARIES_SR, VARIES_TITLE } from '../components/planetFacts'
import { Nm, Segmented, SrText, Txt } from '../components/ui'
import type { Command } from '../shell/commands'
import { AV_WHOLE_SR, SAV_BAND_LEGEND, SAV_BAND_RANGE, SAV_BAND_WORD, avFormEdge, avIntegrityMessages, avMarks, avWholeTitle, bavStep, columnSigns, prastaraRows, prastaraSums, savBand, totalCheck, type AvTable, type PindaPart, type SavBand } from '../model/ashtakavarga'
import { CALC_SETTING_CATALOGUE, getPath } from '../model/settingsMeta'
import { Ab, GrahaLabel } from '../components/NameForms'
import { grahaName, grahaTip, grahaTitle, signHeadTitle, signShort } from '../model/nameForms'
import { indeterminateOf } from '../model/labels'
import { VARIES_MARKED } from '../model/jaiminiView'
import { UNDETERMINED_TITLE } from '../model/compare'
import { UNDETERMINED } from '../model/vargaView'
import { pointAbbr } from '../model/names'
import { useApp, useSelectionOnly, useViewCommands } from '../state'
import { setView, tabIdOf, useInstrumentView } from '../instruments/kit/bus'
import { KAKSHYA_ORDER } from '@shared/astro/kakshya'
import { KAKSHYA_ID, Kakshya, tabFocus, type KxLink } from '../instruments/kakshya/Kakshya'
import { SHOD_STEPS, gridReduction, settingWords, stepOfReduction, type ShodStep } from '../instruments/kakshya/model'

type Reduction = 'raw' | 'trikona' | 'ekadhipatya'
type FormSel = 'SAV' | SevenPlanetId

const SEVEN = new Set<PointId>(SEVEN_PLANET_IDS)
const isSeven = (p: PointId): p is SevenPlanetId => SEVEN.has(p)

/*
 * Graha names follow the label language, on the rule the three U6 views share (model/nameForms.ts): "Ma Maṅgala" in
 * the Latin modes, the name alone in Devanagari ("मङ्गल", never "मं मङ्गल"), the short form in the tooltip. The grid
 * and the prastāra keep the charts' graha short forms in their row heads (one akṣara each: सू चं मं …), as the chart
 * form's selector beside them does. Their sign column heads name a sign alone, so they are `signShort`: "Ar" in the
 * Latin modes, the name in Devanagari ("मेष" … "मीन"; the shared Devanagari short forms set कर्क and कन्या whole beside
 * cut ones, वृश्चि, मक, ध), and every name fits the 30 px compact column (U6.md §1).
 */

/**
 * The chart form's size per density tier (DESIGN §4): the grid's cells are 28 px high at 1440 and above and 26 px
 * below, and the chart steps by what the grid's eight rows step (`avFormEdge`: 352 px in the full tier, 336 in the
 * compact one). Without a window (the view rendered to markup, test/ui/avgrid.test.ts) the full tier, DESIGN's
 * reference width.
 */
const FULL_TIER = '(min-width: 1440px)'
function useFormSize(): number {
  const full = useSyncExternalStore(
    (cb) => {
      const m = window.matchMedia(FULL_TIER)
      m.addEventListener('change', cb)
      return () => m.removeEventListener('change', cb)
    },
    () => window.matchMedia(FULL_TIER).matches,
    () => true,
  )
  return avFormEdge(full ? 'full' : 'compact')
}

/**
 * The engine leaves the Lagna open (an unknown birth time, UT-7.2): the test the chart form's dotted Lagna mark reads
 * (labels `indeterminateOf`), so the grid's and the prastāra's Lagna heads draw that Lagna as the chart form does (W8).
 */
const lagnaOpen = (chart: ChartResult): boolean => indeterminateOf(chart).sign('D1', 'As')

/**
 * The neutral tag of a card head on an unknown-time chart (the chart banner promises it). W14: it only summarises the
 * card's marks, so a card shows it only where some value or head is marked, and its tooltip says what the marks mean:
 * `VARIES_MARKED` over values marked by their own keys (jaiminiView: the Jaimini and Strength views' sentence, W17; the
 * ramp keeps its ink, so it names the dotted underline), `avWholeTag` over heads of a record the engine judges whole.
 */
function VariesTag({ title }: { title: string }): React.JSX.Element {
  return (
    <span className="tag varies" title={title}>
      varies with birth time
    </span>
  )
}

/** The tag's tooltip over heads marked because the engine judges the aṣṭakavarga only as a whole; `holds`: what does not change. */
const avWholeTag = (marked: string, holds = ''): string =>
  `The birth time is unknown. ${marked} with a dotted underline may change: the engine judges the aṣṭakavarga for the day as a whole, so it cannot say which values do.${holds ? ` ${holds}` : ''}`

/**
 * A head or fact on an unknown-time chart: the shared varies mark around its text and the words a screen reader hears
 * after it, `on` by its own key (it changes), `whole` as part of a record judged whole (it may change). Its tooltip is
 * its host's (a cell's or a head's), which says the same.
 */
function Marked({ on, whole, children }: { on: boolean; whole: boolean; children: ReactNode }): React.JSX.Element {
  if (!on && !whole) return <>{children}</>
  return (
    <span className="vy">
      {children}
      <SrText>{on ? VARIES_SR : AV_WHOLE_SR}</SrText>
    </span>
  )
}

const REDUCTIONS: readonly { value: Reduction; label: React.JSX.Element; title: string }[] = [
  { value: 'raw', label: <>Raw</>, title: 'The bhinnāṣṭakavarga as computed' },
  { value: 'trikona', label: <Txt>Trikoṇa</Txt>, title: 'After trikoṇa śodhana (BPHS 67)' },
  { value: 'ekadhipatya', label: <Txt>Ekādhipatya</Txt>, title: 'After trikoṇa and ekādhipatya śodhana (BPHS 67–68)' },
]

/**
 * The label of a calculation setting's value in the chart's own settings snapshot (Settings catalogue lookup), with
 * typographic apostrophes and quotes as the Settings view shows it (`curly`; the Strength view's `readable`): the same
 * words as the Kakṣyā Field's rule tags (`settingWords`).
 */
const settingLabel = (chart: ChartResult, key: string): string | null => settingWords(CALC_SETTING_CATALOGUE, key, getPath(chart.settings, key))?.value ?? null

/**
 * `idPrefix`: the tab's id prefix (TabContent), whose tab keeps the Kakṣyā Field's mode, cursor and Śodhana step (R-Q);
 * without it (the view rendered to markup) the field keeps them itself.
 */
export function Ashtakavarga({ chart, idPrefix }: { chart: ChartResult; idPrefix?: string }): React.JSX.Element {
  const { display, mode, setDisplay } = useApp()
  const { selection, select } = useSelectionOnly()
  const av = chart.ashtakavarga
  const [byHouse, setByHouse] = useState(false)
  // The grid's Śodhana and the Kakṣyā Field's stepper are one state (IN-kakshya §5): the field's step, kept by the tab
  // (R-Q, the field's `segment` on the bus); the grid shows its table (raw for rest and raw BAV).
  const tabId = idPrefix ? tabIdOf(idPrefix) : null
  const kxView = useInstrumentView(tabId, KAKSHYA_ID)
  const [localStep, setLocalStep] = useState<ShodStep>('rest')
  const step: ShodStep = tabId ? ((SHOD_STEPS as readonly string[]).includes(kxView.segment ?? '') ? (kxView.segment as ShodStep) : 'rest') : localStep
  const setStep = (s: ShodStep): void => (tabId ? setView(tabId, KAKSHYA_ID, { segment: s }) : setLocalStep(s))
  const reduction: Reduction = gridReduction(step)
  const setReduction = (r: Reduction): void => setStep(stepOfReduction(r, step))
  // the graha last shown here, seeded from the tab's (the field keeps its focus graha per tab, R-Q, `tabFocus`), so the
  // Strength segment's switch, which unmounts this view, brings back the graha and the field's ring with it
  const [picked, setPicked] = useState<SevenPlanetId>(() => tabFocus(kxView) ?? 'Su')
  const [form, setForm] = useState<FormSel>('SAV')
  const lagna0 = chart.lagna.sign
  const cols = columnSigns(byHouse, lagna0)
  const numerals = display.format.numerals
  const n = (x: number): string => toNumerals(String(x), numerals)
  const problems = avIntegrityMessages(av, mode, n)
  // The prastāra follows the graha in focus when it is one of the seven, else the last one shown here.
  const selGraha = selection?.kind === 'graha' && isSeven(selection.code) ? selection.code : null
  // Remembered during render (React's "storing information from previous renders"), so the prastāra stays on it after
  // the selection clears.
  if (selGraha && selGraha !== picked) setPicked(selGraha)
  const prGraha: SevenPlanetId = selGraha ?? picked
  const bavTable = settingLabel(chart, 'strength.ashtakavarga.bavVariant')
  const savCheck = totalCheck(av.sav, av.expectedTotals.sav)
  const headId = useId()
  const formId = useId()
  // The Kakṣyā Field (T1-05) beside the tables: the hover it shares with them both ways (T-LINK).
  const [tableHover, setTableHover] = useState<KxLink | null>(null)
  const [fieldHover, setFieldHover] = useState<KxLink | null>(null)
  const gridLink = fieldHover ? { row: fieldHover.g ?? null, col: fieldHover.s ?? null } : undefined
  const prLink = fieldHover?.k !== undefined && fieldHover.g === prGraha && fieldHover.s !== undefined ? { c: KAKSHYA_ORDER[fieldHover.k]!, s: fieldHover.s } : undefined
  const onGridLink = (row: string | null, col: number | null): void => {
    const g = row !== null && isSeven(row as PointId) ? (row as SevenPlanetId) : undefined
    setTableHover(g === undefined && col === null ? null : { ...(g ? { g } : {}), ...(col !== null ? { s: col } : {}) })
  }
  const onPrLink = (c: AvContributor | null, s: number | null): void => setTableHover(c === null || s === null ? null : { g: prGraha, s, k: KAKSHYA_ORDER.indexOf(c) })
  const pressGraha = (p: SevenPlanetId): void => {
    if (selGraha === p) {
      select(null)
      return
    }
    setPicked(p)
    select({ kind: 'graha', code: p })
  }
  // The field's cells select and never clear (IN-kakshya §8): in Graha every cell is the selected graha's, so a toggle
  // would clear and select it again on each click from sign to sign. The grid's row heads keep the toggle.
  const selectGraha = (p: SevenPlanetId): void => {
    setPicked(p)
    if (selGraha !== p) select({ kind: 'graha', code: p })
  }
  // W14: each value by its own engine key (`avMarks`); where the engine judges the record only as a whole, the heads of
  // what may change (each row's head; under a reduction the Total head too), never a value or a raw total.
  const vm = avMarks(chart)
  const v = vm.whole || vm.any
  const table: AvTable = reduction === 'raw' ? 'bav' : reduction
  const bands = display.av.savBands

  const rowsOf = (p: SevenPlanetId): readonly number[] => (reduction === 'raw' ? av.bav[p] : reduction === 'trikona' ? av.trikona[p] : av.ekadhipatya[p])
  const rows: AvGridRow[] = [
    ...SEVEN_PLANET_IDS.map(
      (p): AvGridRow => ({
        id: p,
        head: <Ab>{pointAbbr(p, display)}</Ab>,
        headTitle: `${grahaTitle(p, mode)}: select it and show its prastāra`,
        values: rowsOf(p),
        step: bavStep,
        check: reduction === 'raw' ? totalCheck(av.bav[p], av.expectedTotals.bav[p]) : null,
        vy: (s) => vm.cell(table, p, s),
        totalVy: reduction !== 'raw' && vm.total(reduction, p),
        headWhole: vm.whole ? avWholeTitle(`${grahaName(p, mode)}’s ${reduction === 'raw' ? '' : 'reduced '}points by sign`, 'sign') : undefined,
        current: prGraha === p,
        selected: selGraha === p,
        // A toggle, as on Strength and Jaimini: a second press clears the selection; the prastāra stays on this graha.
        onPress: () => pressGraha(p),
      }),
    ),
    // Plain figures, or the chart form's band treatment when the SAV bands are on (one encoding in both forms).
    ...(reduction === 'raw'
      ? [{ id: 'SAV', head: 'SAV', headTitle: 'Sarvāṣṭakavarga', values: av.sav, band: bands ? savBand : undefined, check: savCheck, sav: true, vy: vm.sav, headWhole: vm.whole ? avWholeTitle('The sarvāṣṭakavarga’s points by sign', 'sign') : undefined } satisfies AvGridRow]
      : []),
  ]
  const gridMarked = vm.whole || rows.some((r) => r.totalVy === true || cols.some((s) => r.vy?.(s) === true))
  const gridTag = vm.whole ? avWholeTag('A row head', reduction === 'raw' ? 'The totals are the tables’ own and do not change.' : '') : VARIES_MARKED
  // The chart form draws the numbers of the grid's SAV or one graha's raw row, each open number by the key of its grid
  // cell (ChartView `numbersVaries`, U2.md §2: grey over the shared dotted rule, its house titled and said so), so the
  // form marks the cells the grid marks and its tag summarises those figures (W14). Its note names the numbers and
  // never changes: it carries the mark only as the head of a record the engine judges whole, as the grid's row heads do.
  const formVaries = (s: number): boolean => (form === 'SAV' ? vm.sav(s) : vm.cell('bav', form, s))
  const formOn = cols.some(formVaries)
  const formTitle = vm.whole ? avWholeTitle('The points in each sign', 'sign') : undefined

  const toggleColumns = useMemo<Command[]>(
    () => [
      {
        id: 'av-columns',
        group: 'Views',
        title: byHouse ? 'Aṣṭakavarga: columns by sign' : 'Aṣṭakavarga: columns by house from Lagna',
        detail: 'Grid columns',
        keywords: ['ashtakavarga', 'bav', 'sav', 'columns', 'house', 'sign'],
        icon: 'grid',
        run: () => setByHouse((b) => !b),
      },
      {
        id: 'av-bands',
        group: 'Views',
        title: bands ? 'Aṣṭakavarga: hide SAV bands' : 'Aṣṭakavarga: show SAV bands',
        detail: 'SAV row and chart form',
        keywords: ['ashtakavarga', 'sav', 'bands', 'favourable', 'adverse'],
        icon: 'layers',
        run: () => setDisplay({ av: { savBands: !bands } }),
      },
    ],
    [byHouse, bands, setDisplay],
  )
  useViewCommands('ashtakavarga', toggleColumns)
  const formSize = useFormSize()

  const bandsOn = form === 'SAV' && bands
  // One line in every state (U6.md §3): the raw table's check, and on an unknown-time chart what the birth time changes
  // (the check symbols speak for the raw totals there). A reduced table says why it has no SAV row and no checks in the
  // SAV row's own slot (`savSlot`), so the foot keeps only what else holds.
  // W14: the foot names what the marks say, never that every cell changes (only some do on a given chart).
  const foot =
    reduction !== 'raw'
      ? v
        ? vm.whole
          ? 'Any cell or total may change with the birth time. Press a graha for its prastāra.'
          : 'Dotted cells and totals change with the birth time. Press a graha for its prastāra.'
        : 'Press a graha for its prastāra.'
      : v
        ? vm.whole
          ? 'Any cell may change with the birth time; the totals do not. Press a graha for its prastāra.'
          : 'Dotted cells change with the birth time; the totals do not. Press a graha for its prastāra.'
        : 'Each total is checked against the expected total of its table. Press a graha for its prastāra.'
  return (
    // `av-ut`: an unknown-time chart, whose card heads are two lines by design (ashtakavarga.css, U6.md §3).
    <div className={`view-ashtakavarga av-root${v ? ' av-ut' : ''}`}>
      {(problems.length > 0 || !av.invariantsOk) && (
        <div className="av-banner" role="alert">
          <Icon name="warn" size={14} />
          <div>
            <strong>
              <Txt>The Aṣṭakavarga totals do not add up.</Txt>
            </strong>{' '}
            The values are shown as computed.
            <ul>
              {!av.invariantsOk && <li>The engine reports that its own checks failed.</li>}
              {problems.map((x) => (
                <li key={x}>
                  <Txt>{x}</Txt>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
      <div className="av-cols">
        <Kakshya chart={chart} tabId={tabId} focus={prGraha} selected={selGraha} onSelect={selectGraha} link={tableHover} onHover={setFieldHover} step={step} onStep={setStep} />
        {/* a word boundary in the view's text between the field card and the tables (a grid drops a white-space run, so
            nothing is laid out): the card's last word, its rule line's hidden `holds`, else runs into the lead title */}{' '}
        <div className="av-side">
          <section className="panel av-main" aria-labelledby={headId}>
            <header className="av-head">
              {/* The view's lead title, set as the Daśā lanes title and Ṣaḍbala (ashtakavarga.css `h2.lead`); the hidden
                  space parts the name from its gloss in the accessible name, as there. */}
              <h2 id={headId} className="lead">
                <span lang="sa-Latn">Aṣṭakavarga</span>
                <span className="visually-hidden"> </span>
                <span className="deva-gloss" lang="sa-Deva">
                  अष्टकवर्ग
                </span>
              </h2>
              {gridMarked && <VariesTag title={gridTag} />}
              <p className="factline">
                <span className="f">
                  SAV <b className="num">{n(savCheck.total)}</b>
                </span>
                {bavTable && (
                  <span className="f">
                    Tables <b>{bavTable}</b>
                  </span>
                )}
                <span className="f" title="BPHS 66.13–15 marks auspicious places with lines (rekhā) and inauspicious ones with dots (bindu). Many programs call the auspicious count “bindus”.">
                  <Txt>Counts are points (rekhā)</Txt>
                </span>
              </p>
            </header>
            <div className="av-ctl">
              <span className="lbl">Columns</span>
              <Segmented
                label="Columns"
                small
                value={byHouse ? 'house' : 'sign'}
                onChange={(x) => setByHouse(x === 'house')}
                options={[
                  { value: 'sign', label: 'Signs', title: 'Aries to Pisces' },
                  { value: 'house', label: 'Houses', title: 'Houses 1 to 12 from the Lagna' },
                ]}
              />
              <span className="lbl gap">
                <Txt>Śodhana</Txt>
              </span>
              <Segmented label="Śodhana" small value={reduction} onChange={setReduction} options={REDUCTIONS} />
            </div>
            <AvGrid
              rows={rows}
              cols={cols}
              lagnaSign0={lagna0}
              lagnaVaries={lagnaOpen(chart)}
              totalWhole={vm.whole && reduction !== 'raw' ? avWholeTitle('The reduced totals', 'row') : undefined}
              byHouse={byHouse}
              display={display}
              mode={mode}
              numerals={numerals}
              label={`Bhinnāṣṭakavarga points by ${byHouse ? 'house' : 'sign'}${reduction === 'raw' ? '' : `, after ${reduction === 'trikona' ? 'trikoṇa' : 'trikoṇa and ekādhipatya'} śodhana`}`}
              // A reduced table keeps the SAV row's slot (its height, offset and rule) and says there why it has no SAV
              // row: the grid card keeps one height in every Śodhana state, so the Prastāra never moves (U6.md §3).
              savSlot={reduction === 'raw' ? undefined : <Txt>Reduced values, so no SAV row and no fixed totals.</Txt>}
              link={gridLink}
              onLink={onGridLink}
            />
            {/* With the bands on, the grid's SAV row is banded: its legend takes the foot line, as in the chart form. */}
            {bands && reduction === 'raw' ? (
              <BandLegend />
            ) : (
              <p className="h-note av-foot">
                <Txt>{foot}</Txt>
              </p>
            )}
          </section>
          <Prastara chart={chart} p={prGraha} cols={cols} byHouse={byHouse} link={prLink} onLink={onPrLink} />
          <Pinda chart={chart} />
        </div>
        <section className="panel av-form" aria-labelledby={formId}>
          <header className="av-sub">
            {/* A card title as Prastāra and Piṇḍa; its line box takes the lead title's strut (ashtakavarga.css). */}
            <h3 id={formId}>Chart form</h3>
            {(vm.whole || formOn) && <VariesTag title={vm.whole ? avWholeTag('The note') : VARIES_MARKED} />}
            <span className="h-note" title={formTitle}>
              <Marked on={false} whole={vm.whole}>
                {form === 'SAV' ? (
                  <Txt>sarvāṣṭakavarga</Txt>
                ) : (
                  <>
                    <Nm>{grahaName(form, mode)}</Nm> <Txt>bhinnāṣṭakavarga</Txt>
                  </>
                )}
              </Marked>
            </span>
            <button type="button" className="av-toggle" aria-pressed={bands} title="Shade the SAV row of the grid and the SAV chart by the BPHS 72.3–5 bands" onClick={() => setDisplay({ av: { savBands: !bands } })}>
              <span className="box" aria-hidden="true">
                {bands && <Icon name="check" size={10} />}
              </span>
              Bands
            </button>
          </header>
          <div className="av-ctl">
            <Segmented
              label="Chart form"
              small
              value={form}
              onChange={setForm}
              options={[{ value: 'SAV' as FormSel, label: 'SAV' }, ...SEVEN_PLANET_IDS.map((p) => ({ value: p as FormSel, label: <Ab>{pointAbbr(p, display)}</Ab>, title: grahaTitle(p, mode) }))]}
            />
          </div>
          <div className="av-chart">
            <ChartView chart={chart} varga="D1" chartId="av-form" title={form === 'SAV' ? 'SAV' : `BAV ${form}`} numbers={form === 'SAV' ? av.sav : av.bav[form]} numbersVaries={formVaries} bands={bandsOn} size={formSize} />
          </div>
          {bandsOn ? (
            <BandLegend />
          ) : (
            <p className="h-note av-foot">
              <Txt>{form === 'SAV' ? 'Sarvāṣṭakavarga points in each sign.' : 'Bhinnāṣṭakavarga points in each sign.'}</Txt>
            </p>
          )}
        </section>
      </div>
    </div>
  )
}

/**
 * Band legend, swatches drawn as the chart draws them (chart.css fill-band-*, pat-line, pat-dot); the grid's banded SAV
 * row draws the same three, so one legend serves both forms. One line in either card, the height of the foot line it
 * replaces, so the columns keep their heights: where a card is too narrow for BPHS's words (the chart form under
 * 449 px, e.g. at a 1280 px window) they drop out of sight (`.lg-w`) and stay in the item's tooltip. Each swatch carries its own
 * pattern, so the list holds list items only.
 */
function BandLegend(): React.JSX.Element {
  const { display } = useApp()
  const id = useId()
  const num = (s: string): string => toNumerals(s, display.format.numerals)
  return (
    <ul className="av-legend" aria-label="SAV bands (BPHS 72.3–5)">
      {(['A', 'B', 'C'] as SavBand[]).map((b) => (
        <li key={b} title={num(SAV_BAND_LEGEND[b])}>
          <svg width="18" height="12" aria-hidden="true">
            {b === 'B' && (
              <defs>
                <pattern id={`${id}-b`} width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                  <line x1="0" y1="0" x2="0" y2="5" className="pat-line" />
                </pattern>
              </defs>
            )}
            {b === 'C' && (
              <defs>
                <pattern id={`${id}-c`} width="6" height="6" patternUnits="userSpaceOnUse">
                  <circle cx="3" cy="3" r="1" className="pat-dot" />
                </pattern>
              </defs>
            )}
            <rect x="0.5" y="0.5" width="17" height="11" className={`fill-band fill-band-${b}`} />
            {b !== 'A' && <rect x="0.5" y="0.5" width="17" height="11" fill={`url(#${id}-${b.toLowerCase()})`} />}
            <rect x="0.5" y="0.5" width="17" height="11" className="sw-ring" />
          </svg>
          <span>
            {num(SAV_BAND_RANGE[b])}
            <span className="lg-w"> ({SAV_BAND_WORD[b]})</span>
          </span>
        </li>
      ))}
    </ul>
  )
}

/**
 * The prastāra of one graha: kakṣyā rows × the grid's columns, then the column sums against the BAV row. A cell the
 * Kakṣyā Field's hover links is marked `lk` (`link`); a hover on a cell links the field's slot (`onLink`, T-LINK).
 */
function Prastara({ chart, p, cols, byHouse, link, onLink }: { chart: ChartResult; p: SevenPlanetId; cols: number[]; byHouse: boolean; link?: { c: AvContributor; s: number }; onLink: (c: AvContributor | null, s: number | null) => void }): React.JSX.Element {
  const { display, mode } = useApp()
  const av = chart.ashtakavarga
  const n = (x: number): string => toNumerals(String(x), display.format.numerals)
  const glyph = display.av.pointGlyph
  const rows = prastaraRows(av, p, cols)
  const sums = prastaraSums(av, p, cols)
  const allOk = sums.every((c) => c.ok)
  const headId = useId()
  const lagna0 = chart.lagna.sign
  const lagnaVaries = lagnaOpen(chart)
  // W14: a contributor's row by its own key (`ashtakavarga.prastara.<C>`, one key for its row in every prastāra: on a
  // given day only the rows of the contributors whose sign the day moves, the Lagna's and perhaps a graha's), each cell
  // by its own (`ashtakavarga.prastara.<P>.<C>.<s>`, ruling C9: listed exactly where that point differs over the day,
  // its row's key their union), the column sums by the graha's raw cells (`ashtakavarga.bav.<P>.<s>`); the totals count
  // the table's points and never move. Where the engine judges the record only as a whole, the row heads take the "may
  // change" mark, and no value does.
  const vm = avMarks(chart)
  const rowOn = (c: AvContributor): boolean => vm.prastara(c)
  const cellOn = (c: AvContributor, s: number): boolean => vm.prastaraCell(p, c, s)
  const sumOn = (s: number): boolean => vm.cell('bav', p, s)
  const marked = vm.whole || rows.some((r) => rowOn(r.contributor)) || cols.some(sumOn)
  const rowTip = (c: AvContributor): string => {
    const base = c === 'As' ? 'Lagna' : grahaTitle(c, mode)
    const name = c === 'As' ? 'the Lagna' : grahaName(c, mode)
    return rowOn(c) ? `${base}. ${VARIES_TITLE}` : vm.whole ? `${base}. ${avWholeTitle(`The points ${name} gives`, 'row')}` : base
  }
  return (
    <section className="panel av-pr" aria-labelledby={headId}>
      <header className="av-sub">
        <h3 id={headId}>
          <span lang="sa-Latn">Prastāra</span>
          <span className="visually-hidden"> </span>
          <span className="deva-gloss" lang="sa-Deva">
            प्रस्तार
          </span>
          <span className="visually-hidden"> </span>
          <span className="who" title={grahaTip(p, mode, display)}>
            <GrahaLabel p={p} abClass="who-ab" nameClass="" spaced />
          </span>
        </h3>
        {marked && <VariesTag title={vm.whole ? avWholeTag('A row head', 'The totals count the table’s points and do not change.') : VARIES_MARKED} />}
        {/* The key shows the cells' own marks, as the digit key shows its 1 (and as the Gocara title keys them): in
            words ("stroke = a point (rekhā), dot = none (bindu)") the note did not fit one line beside a graha's name at
            1280, and the head's second line left the Piṇḍa beside it an empty band (U6 f4). The terms stay in the
            tooltip and in the words a screen reader gets. */}
        <span className="h-note" title={glyph === 'digit' ? undefined : 'BPHS 66.13–15 marks a point with a stroke (rekhā) and no point with a dot (bindu).'}>
          <Txt>rows in kakṣyā order · </Txt>
          {glyph === 'digit' ? (
            `${n(1)} = a point`
          ) : (
            <>
              <span className="pkey" aria-hidden="true">
                <PointMark on /> = a point, <PointMark on={false} /> = none
              </span>
              <span className="visually-hidden">
                <Txt>a stroke (rekhā) marks a point, a dot (bindu) none</Txt>
              </span>
            </>
          )}
        </span>
      </header>
      <table className={`pr pr-${glyph}`} aria-label={`Prastāra of ${grahaName(p, mode)}: contributors in kakṣyā order by ${byHouse ? 'house' : 'sign'}`} onPointerLeave={() => onLink(null, null)}>
        <thead>
          <tr>
            <th scope="col">
              <span className="visually-hidden">Contributor</span>
            </th>
            {/* The grid's own heads (AvGrid): a house shows its number over its sign, so the two tables label a column alike. */}
            {cols.map((s, i) => (
              <th scope="col" key={s} className={s === lagna0 ? (lagnaVaries ? 'lg vy' : 'lg') : undefined} title={houseHeadTitle(signHeadTitle(s, mode, display, s === lagna0, byHouse ? n(i + 1) : undefined, lagnaVaries), byHouse && lagnaVaries)}>
                <span className="hl">
                  {byHouse ? (
                    <>
                      <HouseNumber n={n(i + 1)} varies={lagnaVaries} />
                      <Ab className="h2">{signShort(s, mode, display)}</Ab>
                    </>
                  ) : (
                    <Ab className="h1">{signShort(s, mode, display)}</Ab>
                  )}
                </span>
              </th>
            ))}
            <th scope="col" className="tot">
              Total
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.contributor}>
              <th scope="row" title={rowTip(r.contributor)}>
                <Marked on={rowOn(r.contributor)} whole={vm.whole}>
                  <Ab>{pointAbbr(r.contributor, display)}</Ab>
                </Marked>
              </th>
              {/* a cell the engine lists (C9) prints no point and no fill: the shared Varies mark, a figure wide over its
                  dotted rule, titled and said `undetermined` (W16); every other cell its point (IN-kakshya §9) */}
              {r.marks.map((m, i) => {
                const s = cols[i]!
                const ud = cellOn(r.contributor, s)
                return (
                  <td key={s} className={`${ud ? 'ud' : m ? 'on' : 'off'}${link && link.c === r.contributor && link.s === s ? ' lk' : ''}`} title={ud ? UNDETERMINED_TITLE : undefined} onPointerEnter={() => onLink(r.contributor, s)}>
                    {ud ? (
                      <span className="vy">
                        {'\u2007'}
                        <SrText>{`${UNDETERMINED}${VARIES_SR}`}</SrText>
                      </span>
                    ) : (
                      <PointMark on={m === 1} inCell />
                    )}
                  </td>
                )
              })}
              {/* The empty slot keeps the row totals' right edges on the column sum's, whose check symbol follows. */}
              <td className="tot">
                <span className="t">{n(r.marks.reduce((a, b) => a + b, 0))}</span>
                <span className="ck" aria-hidden="true" />
              </td>
            </tr>
          ))}
          <tr className="sum">
            <th scope="row" title={`Column sums; each equals the bhinnāṣṭakavarga of ${grahaName(p, mode)}${vm.whole ? `. ${avWholeTitle('The column sums', 'sign')}` : ''}`}>
              <Marked on={false} whole={vm.whole}>
                BAV
              </Marked>
            </th>
            {sums.map((c) => {
              const on = sumOn(c.sign)
              const bad = c.ok ? undefined : `BAV shows ${n(c.bav)}: data integrity error`
              return (
                <td key={c.sign} className={[c.ok ? '' : 'bad', on ? 'vy' : ''].filter(Boolean).join(' ') || undefined} title={on ? (bad ? `${bad}. ${VARIES_TITLE}` : VARIES_TITLE) : bad}>
                  {n(c.sum)}
                  {on && <SrText>{VARIES_SR}</SrText>}
                </td>
              )
            })}
            <td className={`tot${allOk ? '' : ' bad'}`}>
              <span className="t">{n(sums.reduce((a, c) => a + c.sum, 0))}</span>
              <span className={`ck ${allOk ? 'ok' : 'ko'}`} role="img" aria-label={allOk ? 'every column equals the BAV row' : 'a column differs from the BAV row'}>
                <Icon name={allOk ? 'check' : 'warn'} size={12} />
              </span>
            </td>
          </tr>
        </tbody>
      </table>
    </section>
  )
}

/** The piṇḍa columns in order, and their names in a tooltip's sentence. */
const PINDA_PARTS: readonly PindaPart[] = ['rasi', 'graha', 'shodhya']
const PINDA_WORDS: Readonly<Record<PindaPart, string>> = { rasi: 'rāśi piṇḍas', graha: 'graha piṇḍas', shodhya: 'śodhya piṇḍas' }

function Pinda({ chart }: { chart: ChartResult }): React.JSX.Element {
  const { display, mode } = useApp()
  const { selection } = useSelectionOnly()
  const av = chart.ashtakavarga
  const n = (x: number): string => toNumerals(String(x), display.format.numerals)
  const headId = useId()
  // W14: each piṇḍa by its own key (`ashtakavarga.pinda.<P>.<part>`); where the engine judges the record only as a
  // whole, the three piṇḍa heads take the "may change" mark, and no value does.
  const vm = avMarks(chart)
  const marked = vm.whole || SEVEN_PLANET_IDS.some((p) => PINDA_PARTS.some((part) => vm.pinda(p, part)))
  const cell = (p: SevenPlanetId, part: PindaPart, value: ReactNode): React.JSX.Element => {
    const on = vm.pinda(p, part)
    return (
      <td className={on ? 'r vy' : 'r'} title={on ? VARIES_TITLE : undefined}>
        {value}
        {on && <SrText>{VARIES_SR}</SrText>}
      </td>
    )
  }
  const head = (label: string, part: PindaPart): React.JSX.Element => (
    <th scope="col" className="r" title={vm.whole ? avWholeTitle(`The ${PINDA_WORDS[part]}`, 'graha') : undefined}>
      <Marked on={false} whole={vm.whole}>
        <Txt>{label}</Txt>
      </Marked>
    </th>
  )
  return (
    <section className="panel av-pinda" aria-labelledby={headId}>
      <header className="av-sub">
        <h3 id={headId}>
          <span lang="sa-Latn">Piṇḍa</span>
          <span className="visually-hidden"> </span>
          <span className="deva-gloss" lang="sa-Deva">
            पिण्ड
          </span>
        </h3>
        {marked && <VariesTag title={vm.whole ? avWholeTag('A piṇḍa head') : VARIES_MARKED} />}
        <span className="h-note">from the reduced tables · BPHS 69</span>
      </header>
      <table className="ptable">
        <colgroup>
          <col className="c-g" />
          <col />
          <col />
          <col />
        </colgroup>
        <thead>
          <tr>
            <th scope="col">Graha</th>
            {/* Each component named in full: "Graha" alone would repeat the row head's word with another meaning. */}
            {head('Rāśi piṇḍa', 'rasi')}
            {head('Graha piṇḍa', 'graha')}
            {head('Śodhya piṇḍa', 'shodhya')}
          </tr>
        </thead>
        <tbody>
          {SEVEN_PLANET_IDS.map((p) => {
            const sel = selection?.kind === 'graha' && selection.code === p
            return (
              <tr key={p} className={sel ? 'sel' : undefined}>
                <th scope="row" title={grahaTip(p, mode, display)}>
                  <GrahaLabel p={p} />
                </th>
                {cell(p, 'rasi', n(av.pinda[p].rasi))}
                {cell(p, 'graha', n(av.pinda[p].graha))}
                {cell(p, 'shodhya', <b>{n(av.pinda[p].shodhya)}</b>)}
              </tr>
            )
          })}
        </tbody>
      </table>
    </section>
  )
}
