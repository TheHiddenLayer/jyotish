/**
 * The Grahas table (DESIGN §5 Planet table; plan-redesign §3.1, D28 as reconciled in docs/spec/redesign/U3.md): the
 * Lagna and the nine grahas in canonical order (a divider before Rāhu), `table-layout: fixed` with the design's column
 * widths (each `<col>` carries the 1440 width `--w` and the compact-tier width `--wc`), rows 24 and header 28.
 *
 * Columns: Graha (the Lagna row reads `As Lagna` in every mode, the term the legend, the header and the inspector use;
 * `Ascendant` in its `title`), Rāśi, Longitude (in-sign), Nakṣatra · pāda, Lord (the nakṣatra lord), Bhāva (`9 → 10`
 * when the bhāva calita house differs, the arrow and the calita house muted), Dignity (IAST word, English in `title`;
 * ↑ exalted and ↓ debilitated as arrow shapes beside the word, in the row's own ink: DESIGN I4, §2.1 and §5 Matrix keep
 * colour off dignity, as the charts draw it), State (R, St, C, Yd won / lost, Vg), Kāraka (the code; in Devanagari mode the
 * kāraka's own word, आत्म … दार), Owns, D9, Motion / day (dropped in the compact tier; the inspector's Motion row
 * states it). Every value is the engine's (D24); facts come from ./planetFacts. Every angle
 * (Longitude, Motion / day, the tags' titles) follows the display's angle rule (`angleFmt`: truncated or rounded to the
 * second, seconds decimals, numerals), as the inspector's do, and the two columns' titles say which rule.
 *
 * Header buttons sort (the Lagna row stays first); the sorted header carries an accent rule and a direction chevron,
 * a polite status line states the order, and Overview offers Reset sort on the legend line (the sort state is the
 * view's, so sorting never adds a row above the table). A row's Graha button selects the graha (the selection store;
 * every chart lights it); hovering a row sets the hover store.
 *
 * Empty cells: a column with no value for the row shows `—` (the Lagna's Dignity, Kāraka, Owns and Motion; a node's
 * Owns; a graha without a kāraka); only the State column, a set of tags, is blank when no tag applies.
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type RefObject } from 'react'
import { formatDecimal6, formatLongitude, toNumerals, type Numerals } from '@shared/format'
import type { ChartResult, DisplaySettings, GrahaArc, PointId } from '@shared/types'
import { markerText } from '../model/labels'
import { UNDETERMINED, UNDETERMINED_TITLE } from '../model/vargaView'
import { dignityLabel, karakaLabel, langOf, nakshatraName, pointAbbr, pointEnglish, pointName, signName, type LabelMode } from '../model/names'
import { chartZone } from '../model/time'
import { useFontsReady } from '../measure'
import { lonSpoken } from '../instruments/kit/format'
import { flagName } from '../instruments/suryantara/view'
import { useApp, useSelection } from '../state'
import {
  angleFmt,
  angleRuleWords,
  angleText,
  arcShown,
  arcText,
  bhavaOf,
  cellVaries,
  factVaries,
  chalitSystemLabel,
  dignityArrow,
  grahaCellName,
  formatColumns,
  isSorted,
  longitudeColumnTitle,
  motionText,
  nakshatraMode,
  orbVaryKey,
  pointPos,
  shownDignity,
  shortName,
  signAbBeforeName,
  sortRows,
  sortStatement,
  stateTagMayCome,
  stateTags,
  stateTagVaries,
  tableLongitude,
  TRUNCATED,
  VARIES_SR,
  VARIES_TITLE,
  yuddhaOf,
  yuddhaOther,
  type AngleFmt,
  type SortKey,
  type SortState,
  type StateTag,
  type TableColumn,
} from './planetFacts'
import { Icon } from './Icon'
import { birthDayOf, birthTimeShown } from './PanchangaBlock'
import { Nm, None, SrText, Txt } from './ui'

export function useLongitudeFormatter(): (lon: number) => string {
  const { display } = useApp()
  return (lon: number) =>
    formatLongitude(lon, {
      style: display.format.longitude,
      rounding: display.format.angleRounding,
      secondsDecimals: display.format.secondsDecimals,
      script: display.labels.script,
      numerals: display.format.numerals,
    })
}

interface ColDef {
  key: string
  label: string
  /** Width at 1440 (Practitioner) and in the compact tier (< 1440 CSS px); null = the rest (Motion / day). */
  w: number | null
  wc: number | null
  sort?: SortKey
  right?: boolean
  title?: string
  mot?: boolean
}

/**
 * DESIGN §5 Planet table widths, reconciled for this port (docs/spec/redesign/U3.md §2). Practitioner (984 + Motion /
 * day): Lord 44 and Kāraka 56 (each header with the sort chevron inside the cell), Bhāva 60 (`11 → 12`: four tabular
 * figures and the chalit arrow, the widest value a chalit pair can take), Owns 56. Compact (899, each ≥ its column's
 * widest content, the sorted header's chevron included; Graha 101, set for round 1's `As Ascendant`, holds every label):
 * the table fits a 1280 panel
 * beside two classic scrollbars (the workspace's and the rows'); fixed layout spreads the rest. These are the default
 * format's: a wider one (decimals on the seconds, the absolute or decimal style) widens Longitude and Motion's need,
 * and Dignity, Graha and Nakṣatra (Dignity, Rāśi and D9 in the compact tier) give the room (`formatColumns`). The
 * Longitude and Motion titles are the display's (`columnTitle`).
 */
const COLS: readonly ColDef[] = [
  { key: 'graha', label: 'Graha', w: 120, wc: 101, sort: 'canonical' },
  { key: 'rasi', label: 'Rāśi', w: 100, wc: 96, sort: 'sign' },
  { key: 'lon', label: 'Longitude', w: 90, wc: 80, sort: 'lon', right: true },
  { key: 'nak', label: 'Nakṣatra · pāda', w: 146, wc: 132, sort: 'nak' },
  { key: 'lord', label: 'Lord', w: 44, wc: 44, sort: 'lord', title: 'Nakṣatra lord (Viṃśottarī)' },
  { key: 'bhava', label: 'Bhāva', w: 60, wc: 60, sort: 'house', right: true, title: 'Whole-sign house; an arrow shows the bhāva calita house where it differs' },
  { key: 'dig', label: 'Dignity', w: 112, wc: 92, sort: 'dignity' },
  { key: 'state', label: 'State', w: 100, wc: 92 },
  { key: 'karaka', label: 'Kāraka', w: 56, wc: 56, sort: 'karaka', title: 'Cara kāraka' },
  { key: 'owns', label: 'Owns', w: 56, wc: 50, title: 'Bhāvas whose sign this graha rules' },
  { key: 'd9', label: 'D9', w: 100, wc: 96, sort: 'd9', title: 'Navāṃśa sign' },
  { key: 'mot', label: 'Motion / day', w: null, wc: null, sort: 'speed', right: true, mot: true },
]

/**
 * A header's `title`; the Longitude and Motion columns state the display's style and angle rule, never a fixed one, and
 * Owns its reference where the engine counts the lordship table from the Candra lagna (IR-OV §12 item 5).
 */
function columnTitle(c: ColDef, d: Pick<DisplaySettings, 'format'>, chart: Pick<ChartResult, 'bhavesha'>): string | undefined {
  if (c.key === 'lon') return longitudeColumnTitle(d)
  if (c.key === 'mot') return `Sidereal motion per day, ${angleRuleWords(angleFmt(d))}`
  if (c.key === 'owns' && chart.bhavesha?.reference === 'moon') return OWNS_MOON_TITLE
  return c.title
}

/**
 * The Owns header's title, and its spoken words, where the lordship table counts from the Candra lagna (R-N). The
 * header says it at 1x too (`Owns (Candra)`), since the Bhāva column beside it counts from the working moment's Lagna
 * (IR-OV §12 item 5: the column must say it).
 */
const OWNS_MOON_TITLE = 'Bhāvas whose sign this graha rules, counted from the Candra lagna: the birth time is unknown, so the Lagna is undetermined'
const OWNS_MOON_SR = ', counted from the Candra lagna'

/** The row button's title: the full name where the cell shortens it, and the English where the cell does not show it. */
function nameTitle(p: PointId, mode: LabelMode): string | undefined {
  const full = pointName(p, mode)
  const english = p === 'As' || mode !== 'en' ? pointEnglish(p) : null
  const parts = [p !== 'As' && full !== shortName(full) ? full : null, english].filter((x): x is string => !!x)
  return parts.length ? parts.join(' · ') : undefined
}

/** The Grahas table's sign columns, each with its abbreviation track (`--sab-rasi`, `--sab-d9`). */
const SIGN_TRACKS = ['rasi', 'd9'] as const
/**
 * The columns that give room to an unknown time's day ranges, in order (each down to its own widest cell, measured in
 * the label mode shown): the name columns first, then Kāraka, Bhāva and Lord, whose cells print their values (greyed
 * where they vary) and are set wide for a known time's widest (`11 → 12`, a sorted header's chevron). In English
 * labels the names are wider (`Moolatrikona`, `Sagittarius`), and at 1280 the name columns alone leave too little.
 */
const FIT_DONORS = ['dig', 'graha', 'nak', 'state', 'rasi', 'd9', 'karaka', 'bhava', 'lord'] as const
export type SignTrack = (typeof SIGN_TRACKS)[number]
const NBSP = '\u00a0'

/**
 * The width an element's drawn content takes: its children's boxes and its own text, the spoken words
 * (`.visually-hidden`) left out, whose text runs past their 1 px box (a range over the cell would count it).
 */
function inkWidth(el: Element, range: Range): number {
  let lo = Infinity
  let hi = -Infinity
  for (const n of el.childNodes) {
    let r: DOMRect | null = null
    if (n instanceof Element) {
      if (!n.classList.contains('visually-hidden')) r = n.getBoundingClientRect()
    } else if (n.nodeType === Node.TEXT_NODE && n.textContent) {
      range.selectNodeContents(n)
      r = range.getBoundingClientRect()
    }
    if (r && r.width > 0) {
      lo = Math.min(lo, r.left)
      hi = Math.max(hi, r.right)
    }
  }
  return hi > lo ? hi - lo : 0
}

export function PlanetTable(props: { chart: ChartResult; sort: SortState; onSort: (s: SortState) => void; grahaHeadRef?: RefObject<HTMLButtonElement | null> }): React.JSX.Element {
  const { chart, sort, onSort } = props
  const { display, mode } = useApp()
  const { selection, hover, select, setHover } = useSelection()
  const rows = useMemo(() => sortRows(chart, sort, display), [chart, sort, display])
  // The Longitude width follows the display's format (the widest figure it can write); other columns give the room.
  const fc = formatColumns(display)
  const sel = selection?.kind === 'graha' ? selection.code : null
  const hov = hover?.kind === 'graha' ? hover.code : null
  const sorted = isSorted(sort)
  const sortBy = (key: SortKey): void => onSort({ key, dir: sort.key === key ? ((-sort.dir) as 1 | -1) : 1 })
  // While the rows scroll under the header (a warning banner or a short window takes its height from the table
  // panel), a graha selected elsewhere (a chart token, a chip) brings its row into view inside the table, never
  // scrolling the canvas: the row is where the selection is shown.
  const wrapRef = useRef<HTMLDivElement>(null)
  // While the rows scroll, the viewport shows whole rows (U3.md §1 Canvas fit): the wrap hands the remainder under the
  // last whole row back as its bottom margin, so the last row in view is whole, never cut through, at rest and (rows
  // snapping to the header's edge, overview.css) after every scroll. The panel keeps its height (its content, table and
  // margin, is taller than the room it is shrunk into), so the remainder is blank panel below the rows' last rule, and
  // nothing measured here moves what it measures. Rows that fit take no margin.
  useLayoutEffect(() => {
    const w = wrapRef.current
    const host = w?.parentElement
    const table = w?.querySelector('table')
    if (!w || !host || !table) return
    const snap = (): void => {
      const head = table.tHead?.getBoundingClientRect().height ?? 0
      const pitch = table.tBodies[0]?.rows[0]?.getBoundingClientRect().height ?? 0
      // the rows' room: the panel's content height less a horizontal scrollbar's (below the designed widths)
      const room = host.clientHeight - (w.offsetHeight - w.clientHeight)
      const over = table.offsetHeight > room + 0.5 && pitch > 0
      const rest = over ? room - head - Math.max(0, Math.floor((room - head + 0.01) / pitch)) * pitch : 0
      w.style.marginBottom = rest > 0.01 ? `${Math.round(rest * 100) / 100}px` : ''
    }
    const ro = new ResizeObserver(snap)
    ro.observe(host)
    ro.observe(table)
    snap()
    return () => ro.disconnect()
  }, [])
  // The sign columns' name track (U3-f item 12): each Rāśi and D9 cell is `abbreviation name`, the abbreviation in a
  // box as wide as the column's widest (with its no-break space), so every name of the column starts at one x; a cell
  // whose abbreviation is its name (`कर्क`, `कन्या` in Devanagari: written once, as the name) keeps the empty box and
  // its name starts there too, where it had started at the abbreviations' edge. Measured from the drawn boxes (the
  // face, size and script the cells use), whole pixels; set only where every name still fits its cell, else the cells
  // keep their plain flow. Again on a resize of the table (the compact tier's widths, a zoom) and when the fonts land.
  const fontsGen = useFontsReady()
  useLayoutEffect(() => {
    const table = wrapRef.current?.querySelector('table')
    if (!table) return
    const fit = (): void => {
      for (const col of SIGN_TRACKS) {
        table.style.removeProperty(`--sab-${col}`)
        const cells = [...table.querySelectorAll<HTMLElement>(`tbody td[data-col="${col}"]`)]
        const abs = cells.flatMap((td) => [...td.querySelectorAll<HTMLElement>(':scope > .sab.trk')].filter((e) => e.textContent))
        if (abs.length === 0) continue
        const track = Math.ceil(Math.max(...abs.map((e) => e.getBoundingClientRect().width)) - 0.005)
        const fits = cells.every((td) => {
          const name = td.querySelector<HTMLElement>(':scope > .sab.trk + *')
          if (!name) return true
          const cs = getComputedStyle(td)
          return track + name.getBoundingClientRect().width <= td.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) + 0.01
        })
        if (fits) table.style.setProperty(`--sab-${col}`, `${track}px`)
      }
    }
    const ro = new ResizeObserver(fit)
    ro.observe(table)
    fit()
    return () => ro.disconnect()
  }, [rows, display, mode, fontsGen])
  // Under an unknown birth time the Longitude cells print day ranges (`Cn 16°28′ → Cn 28°23′`), wider than one
  // longitude, Owns reads `undetermined` where the engine gives no lordship table and Motion / day where the motion
  // varies (R-K, R-U): each column whose widest cell (content and padding, measured from the drawn cells, the spoken
  // words left out) is wider than the column takes the difference from the room the donors leave, each down to its own
  // widest cell in the label mode shown, in order: Dignity, Graha, Nakṣatra · pāda, State, Rāśi, D9, Kāraka, Bhāva,
  // Lord. What they cannot give widens the column and the table, which then scrolls in its wrap as it does below the
  // designed widths; Motion / day takes what the others leave. Again on a resize of the wrap (the tier's widths), on a
  // label mode change and when the fonts land; a known-time chart keeps the designed widths.
  useLayoutEffect(() => {
    const wrap = wrapRef.current
    const table = wrap?.querySelector('table')
    if (!wrap || !table) return
    const cols = [...table.querySelectorAll<HTMLTableColElement>(':scope > colgroup > col')]
    const fit = (): void => {
      for (const c of cols) c.style.removeProperty('width')
      const head = table.tHead?.rows[0]?.cells
      const body = table.tBodies[0]?.rows
      if (!chart.unknownTime || !head || !body) return
      const range = document.createRange()
      const need = (i: number): number =>
        Math.max(
          ...[head[i]!, ...[...body].map((tr) => tr.cells[i]!)].map((cell) => {
            const cs = getComputedStyle(cell)
            return inkWidth(cell.querySelector(':scope > .th-sort, :scope > .row-btn > .rb') ?? cell, range) + parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight)
          }),
        )
      const at = (key: string): number => COLS.findIndex((c) => c.key === key)
      const w = [...head].map((cell) => cell.getBoundingClientRect().width)
      const spare = FIT_DONORS.map((key) => ({ i: at(key), left: Math.max(0, Math.floor(w[at(key)]! - need(at(key)))) }))
      const take = (short: number): void => {
        let got = 0
        for (const d of spare) {
          const t = Math.min(short - got, d.left)
          d.left -= t
          w[d.i]! -= t
          got += t
        }
      }
      const mot = at('mot')
      let grew = false
      COLS.forEach((c, i) => {
        if (c.mot || (FIT_DONORS as readonly string[]).includes(c.key)) return
        const short = Math.ceil(need(i) - w[i]!)
        if (short <= 0) return
        take(short)
        w[i]! += short
        grew = true
      })
      const motShort = getComputedStyle(head[mot]!).display === 'none' ? 0 : Math.ceil(need(mot) - w[mot]!)
      if (motShort > 0) take(motShort)
      if (!grew && motShort <= 0) return
      // Motion / day takes what the others leave, so it is the one column left to the table's layout
      cols.forEach((c, i) => {
        if (i !== mot) c.style.width = `${w[i]}px`
      })
    }
    const ro = new ResizeObserver(fit)
    ro.observe(wrap)
    fit()
    return () => ro.disconnect()
  }, [rows, display, mode, fontsGen, chart])
  useEffect(() => {
    const w = wrapRef.current
    if (!w || !sel || w.scrollHeight <= w.clientHeight) return
    const row = w.querySelector(`button.row-btn[data-graha="${sel}"]`)?.closest('tr')
    if (!row) return
    const head = w.querySelector('thead')?.getBoundingClientRect().height ?? 0
    const wb = w.getBoundingClientRect()
    const rb = row.getBoundingClientRect()
    const top = wb.top + w.clientTop + head
    const bottom = wb.top + w.clientTop + w.clientHeight
    if (rb.top < top) w.scrollTop -= top - rb.top
    else if (rb.bottom > bottom) w.scrollTop += rb.bottom - bottom
  }, [sel, rows])
  // The polite status line: silent on mount, then the order after each change (aria-sort alone is not announced
  // reliably when a header button is pressed).
  const [said, setSaid] = useState('')
  const first = useRef(true)
  useEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    setSaid(sortStatement(sort))
  }, [sort])

  return (
    <div ref={wrapRef} className="ptable-wrap table-wrap">
      <p className="visually-hidden" role="status">
        {said}
      </p>
      <table className="ptable planets" aria-label="Grahas">
        <colgroup>
          {COLS.map((c) => {
            if (c.w === null) return <col key={c.key} className="mot" />
            const [w, wc] = (fc.cols as Partial<Record<string, readonly [number, number]>>)[c.key] ?? [c.w, c.wc]
            return <col key={c.key} style={{ '--w': `${w}px`, '--wc': `${wc}px` } as React.CSSProperties} />
          })}
        </colgroup>
        <thead>
          <tr>
            {COLS.map((c) => {
              const on = !!c.sort && sort.key === c.sort && sorted
              const chev = on ? <SortChevron dir={sort.dir === 1 ? 'up' : 'down'} /> : null
              return (
                <th
                  key={c.key}
                  scope="col"
                  className={[c.right ? 'r' : '', c.key === 'lon' ? 'lonc' : '', c.mot ? 'mot' : '', on ? 'sorted' : ''].join(' ').trim() || undefined}
                  aria-sort={c.sort && sort.key === c.sort ? (sort.dir === 1 ? 'ascending' : 'descending') : undefined}
                  title={columnTitle(c, display, chart)}
                >
                  {c.sort ? (
                    <button
                      type="button"
                      ref={c.sort === 'canonical' ? props.grahaHeadRef : undefined}
                      className={`th-sort${on ? ' on' : ''}`}
                      data-sort={c.sort}
                      title={c.sort === 'canonical' && sorted ? 'Back to graha order' : undefined}
                      onClick={() => sortBy(c.sort!)}
                    >
                      {c.right && chev}
                      <Txt>{c.label}</Txt>
                      {!c.right && chev}
                    </button>
                  ) : (
                    <Txt>{c.label}</Txt>
                  )}
                  {c.key === 'owns' && chart.bhavesha?.reference === 'moon' && (
                    <>
                      <span className="owns-ref" aria-hidden="true">
                        {' ('}
                        <span lang="sa-Latn">Candra</span>)
                      </span>
                      <span className="visually-hidden">{OWNS_MOON_SR}</span>
                    </>
                  )}
                </th>
              )
            })}
          </tr>
        </thead>
        <tbody>
          {rows.map((p) => (
            <Row
              key={p}
              chart={chart}
              p={p}
              mode={mode}
              display={display}
              selected={sel === p}
              hovered={hov === p}
              divider={p === 'Ra' && !sorted}
              onSelect={() => select(sel === p ? null : { kind: 'graha', code: p })}
              onHover={setHover}
            />
          ))}
        </tbody>
      </table>
    </div>
  )
}

/** The sorted header's direction: a 7 × 4 chevron, up for ascending, down for descending (the words are aria-sort's). */
function SortChevron({ dir }: { dir: 'up' | 'down' }): React.JSX.Element {
  return (
    <svg className="sort-chev" width="7" height="4" viewBox="0 0 7 4" aria-hidden="true">
      <path d={dir === 'up' ? 'M.75 3.4 3.5.65 6.25 3.4' : 'M.75.6 3.5 3.35 6.25.6'} />
    </svg>
  )
}

/**
 * A graha's longitude over the day of an unknown birth time in the cell (`planetFacts.arcShown`, the inspector's
 * ArcRange form): a path's ends joined by the shared SVG arrow (` to ` in a copy), a range with stations low to high with
 * an en dash (their instants in the title), or the one value where both ends print alike, a path's or a range's (the
 * kit's `lonShown`, IN-bhavesha §9.1). Where the ends differ the drawn form is hidden from a screen reader, which is
 * given `said` instead, the kit's `lonSpoken` (`from Siṃha 9 degrees 12 minutes to Siṃha 9 degrees 5 minutes over the
 * birth day`; left out of a selection, so a copy holds what is seen): an en dash and the figures' `°′` marks say nothing
 * to it.
 */
function DayRange({ arc, f, script, said }: { arc: GrahaArc; f: AngleFmt; script: 'en' | 'hi'; said: string }): React.JSX.Element {
  const a = arcShown(arc, f, script)
  const [x, y] = a.kind === 'path' ? [a.from, a.to] : [a.lo, a.hi]
  if (x === y) return <>{x}</>
  return (
    <>
      <span aria-hidden="true">
        {a.kind === 'range' ? (
          `${a.lo}–${a.hi}`
        ) : (
          <>
            {a.from}
            <span className="rng-arw">
              {' '}
              <Icon name="arrowr" size={10} />
              <span className="visually-hidden">to</span>{' '}
            </span>
            {a.to}
          </>
        )}
      </span>
      <SrText>{said}</SrText>
    </>
  )
}

function Row(props: {
  chart: ChartResult
  p: PointId
  mode: LabelMode
  display: DisplaySettings
  selected: boolean
  /** The graha the hover store names (a row, a chart token or a thread of the Bhāveśa Web hovered): the row's hover wash. */
  hovered: boolean
  /** The heavier rule before Rāhu: only in graha order, where it parts the nodes from the seven grahas. */
  divider: boolean
  onSelect: () => void
  onHover: (s: { kind: 'graha'; code: PointId } | null) => void
}): React.JSX.Element {
  const { chart, p, mode, display, selected } = props
  const script = display.labels.script
  const numerals = display.format.numerals
  const n = (x: number | string): string => toNumerals(String(x), numerals)
  const pos = pointPos(chart, p)
  const isAs = p === 'As'
  const nak = pos.nakshatra
  const bh = bhavaOf(chart, p)
  const dig = shownDignity(chart, p, display)
  const digLabel = dig ? dignityLabel(dig, mode) : null
  const digEn = dig ? dignityLabel(dig, 'en') : null
  const arrow = dignityArrow(dig)
  const karaka = isAs ? undefined : chart.karakas.byPlanet[p]
  // OV1 (IR-OV §3): the bhāvas this graha lords are the engine's lordship table (`bhavesha.houses`, D24: never derived
  // here), counted from its reference: the Lagna, or the Candra lagna under an unknown time with every sign held over the
  // day (R-N; the header's title says so), where every entry holds all day. Under an unknown time with no table (a sign
  // changes during the day) a graha's cell reads `undetermined` with the Varies mark (R-U); the Lagna and the nodes lord
  // no bhāva at any time.
  const owns = chart.bhavesha ? chart.bhavesha.houses.filter((x) => x.lord === p).map((x) => x.h) : null
  const ownsVaries = owns === null && !!chart.unknownTime && p !== 'As' && p !== 'Ra' && p !== 'Ke'
  const d9 = chart.vargas.charts.D9?.positions[p]?.sign
  const nameMode = mode
  const f = angleFmt(display)
  // W15: a cell with nothing to show (the Lagna's Dignity, Kāraka, Owns and Motion, a node's Dignity and Owns) is the
  // one empty token, the shared `None` (ui.tsx, as the inspector draws it): an em dash in text-3, named "none" for a
  // screen reader (`SrText`, left out of a selection, so a copy reads `—`), never a bare dash heard as "em dash" or
  // nothing, and never a local copy of it
  const none = <None />
  // Unknown birth time (unknown-time UT-7, UT-8): a cell whose fact the birth time decides is greyed with a dotted
  // underline and said so (`.vy`, the Vargas view's grammar); the Lagna's row is greyed whole (its sign, nakṣatra and
  // degree are the working moment's). A known-time chart has none.
  // (a mean node's daily motion holds all day and prints as known: SCOPE C15, the one rule in `cellVaries`)
  const vy = (col: TableColumn): boolean => (col === 'owns' ? ownsVaries : cellVaries(chart, p, col, display))
  const cls = (col: TableColumn, base?: string): string | undefined => [base ?? '', vy(col) ? 'vy' : ''].join(' ').trim() || undefined
  const sr = (col: TableColumn): React.JSX.Element | null => (vy(col) ? <span className="visually-hidden sr-text">{VARIES_SR}</span> : null)
  const lagnaVaries = isAs && factVaries(chart, 'lagna')
  const tags = stateTags(chart, p, display)
  const tagVaries = (k: StateTag['key']): boolean => stateTagVaries(chart, p, k)
  // a tag another birth time may give this graha (R / St, Vg, C or Yd by their keys): the cell says so itself
  const tagMayCome = stateTagMayCome(chart, p, tags.map((t) => t.key))
  const arc = !isAs ? chart.unknownTime?.arcs[p] : undefined
  // a station's instant in the title on the birth clock and the birth day on it, whatever `display.format.timeZone`, as
  // the inspector writes it (PanchangaBlock `BirthTime`): it answers "if born before …" (SCOPE C137, as C130)
  const stationAt = (jd: number): string => {
    const zone = chartZone(chart.input, chart.time)
    const c = birthTimeShown(jd, { zone, day: birthDayOf(chart, zone), countryCode: chart.input.place.countryCode, time: chart.time }, display)
    return c.plus ? `${c.time} ${c.plus}` : c.time
  }
  const lonTitle = `${formatLongitude(pos.lon, { style: 'absolute-dms', rounding: f.rounding, secondsDecimals: f.decimals, numerals: f.numerals })} sidereal (${toNumerals(formatDecimal6(pos.lon), f.numerals)}°)`
  // R-K, R-U (IN-sandhi §10): under an unknown birth time the Longitude cell prints the graha's day range from the
  // engine (`unknownTime.arcs`, the shared `arcShown` form), never the working moment's degree, and the Lagna's reads
  // `undetermined` (the engine gives no day range of the Lagna); Motion reads `undetermined` until the engine gives a
  // day range of the motion. Each keeps the Varies mark.
  const unknown = !!chart.unknownTime
  return (
    <tr
      className={[isAs ? 'lagna' : '', lagnaVaries ? 'vy-row' : '', selected ? 'sel' : '', props.hovered ? 'hov' : '', props.divider ? 'divider' : ''].join(' ').trim() || undefined}
      title={lagnaVaries ? VARIES_TITLE : undefined}
      onMouseEnter={() => props.onHover({ kind: 'graha', code: p })}
      onMouseLeave={() => props.onHover(null)}
    >
      <th scope="row">
        <button type="button" className="row-btn" data-graha={p} aria-pressed={selected} onClick={props.onSelect} title={nameTitle(p, nameMode)}>
          {/* the Lagna's abbreviation and name, each dotted where its row varies (overview.css `tr.vy-row`), are the
              varies marks themselves (`vy`), so the shared depth of the dotted rule reaches them (base.css `.vy`, W18:
              0.42em under `लग्न`'s conjunct, never the Latin 3 px through it) */}
          <span className="rb">
            <Nm className={lagnaVaries ? 'gab vy' : 'gab'} mode={script === 'hi' ? 'hi' : 'en'}>
              {pointAbbr(p, display)}
            </Nm>
            <Nm className={lagnaVaries ? 'gname vy' : 'gname'} mode={grahaCellName(p, nameMode).mode}>
              {grahaCellName(p, nameMode).text}
            </Nm>
          </span>
        </button>
      </th>
      <td className={cls('rasi')} data-col="rasi">
        <SignCell sign={pos.sign} mode={mode} script={script} track="rasi" />
        {sr('rasi')}
      </td>
      <td className={cls('lon', 'r lonc')}>
        {!unknown ? (
          <span className="lon" title={lonTitle}>
            {tableLongitude(pos.lon, display)}
          </span>
        ) : arc ? (
          <span className="lon" title={`Sidereal longitude over the birth day ${arcText(arc, f, script, stationAt)}`}>
            <DayRange arc={arc} f={f} script={script} said={p === 'As' ? '' : lonSpoken(chart, p, f, mode)} />
          </span>
        ) : (
          <span className="lon" title={UNDETERMINED_TITLE}>
            {UNDETERMINED}
          </span>
        )}
        {sr('lon')}
      </td>
      <td className={cls('nak')}>
        <Nm mode={nakshatraMode(display)}>
          {nakshatraName(nak.index, display)}
        </Nm>{' '}
        <span className="num">{n(nak.pada)}</span>
        {sr('nak')}
      </td>
      <td className={cls('lord')}>
        <Nm mode={script === 'hi' ? 'hi' : 'en'} title={pointEnglish(nak.lord)}>
          {pointAbbr(nak.lord, display)}
        </Nm>
        {sr('lord')}
      </td>
      <td className={cls('bhava', 'r')}>
        <BhavaCell rasi={bh.rasi} chalit={bh.chalit} system={chalitSystemLabel(chart)} numerals={numerals} />
        {sr('bhava')}
      </td>
      <td className={cls('dig')}>
        {digLabel ? (
          <span className="dig" title={mode === 'en' ? undefined : digEn?.full}>
            {arrow && <DigArrow dir={arrow} />}
            <Nm>{digLabel.full}</Nm>
          </span>
        ) : (
          none
        )}
        {sr('dig')}
      </td>
      <td className={cls('state', 'state')} title={tagMayCome ? STATE_MAY_TITLE : undefined}>
        {/* each tag says whether the birth time decides it (R / St by the graha's motion, Vg by its vargottama, C and Yd
            by the dignity record); the cell says so itself where a tag it does not show may come (`, varies with birth
            time` when it shows none, else of `a state not shown`, so a certain tag is never said to vary) */}
        <StateTags chart={chart} p={p} tags={tags} script={script} angles={f} varies={tagVaries} />
        {tagMayCome && <span className="visually-hidden sr-text">{tags.length ? STATE_MAY_SR : VARIES_SR}</span>}
      </td>
      <td className={cls('karaka')}>
        {!karaka ? (
          none
        ) : mode === 'hi' ? (
          // Devanagari mode: the kāraka's own word (आत्म, अमात्य … दार: the name less its कारक, which the column
          // header says), never a Latin code among Devanagari cells; the full name and the code in the title.
          <Nm mode="hi" title={`${karakaLabel(karaka, 'hi')} · ${karakaLabel(karaka, 'iast')} (${karaka})`}>
            {karakaLabel(karaka, 'hi').replace(/कारक$/u, '')}
          </Nm>
        ) : (
          <span title={karakaLabel(karaka, 'iast')}>{karaka}</span>
        )}
        {sr('karaka')}
      </td>
      <td className={cls('owns', 'owns')} title={ownsVaries ? UNDETERMINED_TITLE : undefined}>
        {ownsVaries ? UNDETERMINED : owns?.length ? n(owns.join(', ')) : none}
        {sr('owns')}
      </td>
      <td className={cls('d9')} data-col="d9">
        {d9 === undefined ? none : <SignCell sign={d9} mode={mode} script={script} track="d9" />}
        {sr('d9')}
      </td>
      <td className={cls('mot', 'r mot')} title={vy('mot') ? UNDETERMINED_TITLE : undefined}>
        {isAs ? none : vy('mot') ? UNDETERMINED : motionText(chart.bodies[p].speedLon, f)}
        {sr('mot')}
      </td>
    </tr>
  )
}

/**
 * A sign as abbreviation + name (`Cn Karka`, `मी मीन`). Where the two are the same word (`कन्या`, `कर्क` in Devanagari)
 * it is written once, as the name (the column's name style, not the abbreviation's weight), so no row of the column
 * reads heavier than the others (planetFacts `signAbBeforeName`, the rule the inspector's D9 row and Bhāva hero
 * share). Exported so every sign cell of the app reads alike (the Vargas tables use it, U8a; the inspector's D9 row);
 * the name is written and tagged in `mode`, the abbreviation in `script`. The abbreviation's weight is the caller
 * sheet's `.sab`.
 */
export function SignCell({ sign, mode, script, track }: { sign: number; mode: LabelMode; script: 'en' | 'hi'; track?: SignTrack }): React.JSX.Element {
  const ab = signAbBeforeName(sign, mode, script)
  const name = signName(sign, mode)
  if (track) {
    // the Grahas table's name track (`--sab-<column>`, PlanetTable): the abbreviation and its no-break space in a box
    // as wide as the column's widest, or the empty box where the name is written once; the name after it
    const minWidth = `var(--sab-${track}, 0px)`
    return (
      <>
        {ab === null ? (
          <span className="sab trk" style={{ minWidth }} aria-hidden="true" />
        ) : (
          // Nm's tagging (a Devanagari abbreviation `sa-Deva` and `.deva`), with the box's width
          <span className={script === 'hi' ? 'sab trk deva' : 'sab trk'} lang={langOf(script === 'hi' ? 'hi' : 'en')} style={{ minWidth }}>
            {ab}
            {NBSP}
          </span>
        )}
        <Nm mode={mode}>{name}</Nm>
      </>
    )
  }
  if (ab === null) return <Nm mode={mode}>{name}</Nm>
  return (
    <>
      <Nm className="sab" mode={script === 'hi' ? 'hi' : 'en'}>
        {ab}
      </Nm>{' '}
      <Nm mode={mode}>{name}</Nm>
    </>
  )
}

/**
 * `9` or `9 → 10` (rāśi house, then the bhāva calita house where it differs; the IAST of चलित, `chalit` only in
 * identifiers); the arrow is an SVG (no font has →). `system` is the calita's system as named (planetFacts
 * `chalitSystemLabel`, which names a Porphyry fallback).
 */
export function BhavaCell({ rasi, chalit, system, numerals = 'latin' }: { rasi: number; chalit: number | null; system: string; numerals?: Numerals }): React.JSX.Element {
  const n = (x: number): string => toNumerals(String(x), numerals)
  if (chalit === null) return <>{n(rasi)}</>
  return (
    <span className="chalit" title={`Rāśi house ${rasi}; bhāva calita ${chalit} (${system})`}>
      {n(rasi)}
      <Icon name="arrowr" size={10} className="chalit-arw" />
      <span className="visually-hidden" lang="sa-Latn">
        {' calita '}
      </span>
      <span className="ch">{n(chalit)}</span>
    </span>
  )
}


/** The dignity arrow (the prototype's `arrowSvg`): ↑ exalted, ↓ debilitated; the word always follows. */
function DigArrow({ dir }: { dir: 'up' | 'down' }): React.JSX.Element {
  return (
    <svg width="8" height="10" viewBox="0 0 8 10" aria-hidden="true" className="dig-arw">
      <path d={dir === 'up' ? 'M4 9V1.5M1.5 4 4 1.5 6.5 4' : 'M4 1v7.5M1.5 6 4 8.5 6.5 6'} />
    </svg>
  )
}

/** The tags' titles but C's, R's and Yd's, which `StateTags` writes (C and R in the label script's terms, `flagName`). */
const TAG_TITLE: Record<Exclude<StateTag['key'], 'C' | 'R' | 'Yd'>, string> = {
  St: 'Stationary',
  Vg: 'Vargottama (same sign in D1 and D9)',
}

/**
 * A tag's own Devanagari short form in the Devanagari label script, beside the charts' marker letters (व, अ): वर्गो
 * (वर्गोत्तम) for Vg, so the State column does not mix a Latin code into a Devanagari row.
 */
const TAG_HI = { Vg: 'वर्गो' } as const

/** What a screen reader says for a tag (the visible code is hidden from it). */
const TAG_WORDS: Record<StateTag['key'], string> = {
  R: 'retrograde',
  St: 'stationary',
  C: 'combust',
  Yd: 'graha yuddha',
  Vg: 'vargottama',
}

/** The State cell's words where another birth time may give its graha a tag it does not show, beside a tag it shows. */
const STATE_MAY_SR = ', a state not shown varies with birth time'
const STATE_MAY_TITLE = 'The birth time is unknown: at another birth time this graha may carry a state tag it does not carry here.'

/**
 * The State column's tags. Each shows its code (R and C in the label script's marker letters, as the charts and the
 * legend draw them: व, अ in Devanagari; Vg as वर्गो there) and names itself in words to a screen reader (visually
 * hidden) and in `title` (its angles under `angles`, the display's rule; truncated by default; under an unknown time
 * C and Yd state no angle of one moment, IN-bhavesha §9.1; the other graha of a war in the label script). `varies`: a
 * tag the unknown birth time decides (planetFacts `stateTagVaries`) is greyed with a dotted underline (`.tag.vy`,
 * base.css), said so after its words and titled so; a tag certain all day keeps its ink beside it (Ma's R on a day Sa
 * changes sign).
 * `variesTitle`: the words a marked tag's title closes with, where the tags are read from another moment than the
 * working chart's (the Daśā inspector under a picked seed passes the seed's `seedVariesTitle`, W10); VARIES_TITLE
 * otherwise.
 */
export function StateTags(props: {
  chart: ChartResult
  p: PointId
  tags: readonly StateTag[]
  script?: 'en' | 'hi'
  angles?: AngleFmt
  varies?: (key: StateTag['key']) => boolean
  variesTitle?: string
}): React.JSX.Element {
  const { chart, p, tags, script = 'en', angles = TRUNCATED, varies, variesTitle = VARIES_TITLE } = props
  // R-K: under an unknown time the distance from the Sun and a war's separation move over the day, outside the tags'
  // own keys, so no title states the working moment's figure (the Inspector's From Sun row gives the day's range)
  const unknown = chart.unknownTime != null
  return (
    <>
      {tags.map((t) => {
        let title: string
        if (t.key === 'C') {
          const cb = chart.dignity.combustion[p as Exclude<PointId, 'As'>]
          const orb = `orb ${toNumerals(String(cb.orbDeg), angles.numerals)}°`
          title = unknown ? `${flagName('C', script)}, ${orb}${factVaries(chart, orbVaryKey(p)) ? VARIES_SR : ''}` : `${flagName('C', script)}: ${angleText(cb.distanceDeg, angles)} from the Sun, ${orb}`
        } else if (t.key === 'Yd') {
          const y = yuddhaOf(chart, p)!
          const other = pointName(yuddhaOther(y, p), script === 'hi' ? 'hi' : 'iast')
          title = unknown ? `Graha yuddha with ${other}: ${t.sub}` : `Graha yuddha with ${other}, ${angleText(y.separationDeg, angles)} apart: ${t.sub}`
        } else title = t.key === 'R' ? flagName('R', script) : TAG_TITLE[t.key]
        const code = t.key === 'R' ? (markerText('retro', script) ?? 'R') : t.key === 'C' ? (markerText('combust', script) ?? 'C') : t.key === 'Vg' && script === 'hi' ? TAG_HI.Vg : t.key
        const deva = script === 'hi' && (t.key === 'R' || t.key === 'C' || t.key === 'Vg')
        const vy = varies?.(t.key) === true
        return (
          <span key={t.key} className={vy ? 'tag vy' : 'tag'} data-tag={t.key} title={vy ? `${title}. ${variesTitle}` : title}>
            <span aria-hidden="true" lang={deva ? langOf('hi') : undefined}>
              {code}
              {t.sub && (
                <>
                  {' '}
                  <span className="sub">{t.sub}</span>
                </>
              )}
            </span>
            <span className="visually-hidden">{`${TAG_WORDS[t.key]}${t.sub ? ` ${t.sub}` : ''}${vy ? VARIES_SR : ''}`}</span>
          </span>
        )
      })}
    </>
  )
}
