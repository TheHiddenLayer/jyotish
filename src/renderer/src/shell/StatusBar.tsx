/**
 * Status bar (DESIGN §5, plan-redesign §2.1; frozen class `.status-bar`): vault and save state, calculation profile,
 * ayanāṃśa, nodes, house systems, daśā year, and on the right the engine part of the versions line Help shows in
 * full (`Versions`): the Swiss Ephemeris and the zone-rules source the app actually uses, `tzdata
 * <process.versions.tz> (ICU)` from getAppInfo (never a pinned tzdb it does not ship); the app's own version is in its
 * tooltip. Human labels only (model/format.ts); raw enum strings are never shown. The same items show on every screen:
 * on a chart its own values, away from one (Home, Settings) the profile's, the ayanāṃśa for today and the profile's daśā
 * year (statusFacts.ts); the ayanāṃśa is stated with its value or not at all.
 *
 * Numerals: every value follows `display.format.numerals` (the ayanāṃśa, the daśā year, counts, "+n"); the versions are identifiers
 * (`Swiss Ephemeris 2.10.04`, `tzdata 2026e`), written as their makers write them, so they stay in Latin digits, like
 * keycaps and the IANA zone id.
 */
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react'
import { toNumerals } from '@shared/format'
import type { AppInfo } from '@shared/api'
import type { ChartResult, LibraryStatus as Status } from '@shared/types'
import { Badge, Deg, Spoken, SrText, Txt } from '../components/ui'
import { VARIES_SR } from '../components/planetFacts'
import { LibraryStatusIcon, libraryStatusText } from '../components/LibraryStatus'
import { saveStateText, type SaveState } from '../components/SavedChartChip'
import { unwrap } from '../api'
import { ayanamsaVariesTitle } from '../model/ayanamsaVaries'
import { ayanamsaName, degMinSec, houseSystemsText, nodesName, spokenDeg, yearDaysText, yearLengthName } from '../model/format'
import { useSwr } from '../model/swr'
import { useApp, useNow } from '../state'
import { dashaYearFact, profileDashaYear, todayAyanamsaRequest, todayAyanamsaTitle, type TodayAyanamsaRequest, type TodayPlace } from './statusFacts'
import { dropOrder, type Restated, type StatusItem } from './statusOrder'
import { InstrumentStatus, useInstrumentStatusText } from '../instruments/ui/InstrumentStatus'

export function useAppInfo(): AppInfo | null {
  const { api } = useApp()
  const [info, setInfo] = useState<AppInfo | null>(null)
  useEffect(() => {
    let alive = true
    api.getAppInfo().then(
      (r) => {
        if (alive && r.ok) setInfo(r.value)
      },
      () => undefined,
    )
    return () => {
      alive = false
    }
  }, [api])
  return info
}

/**
 * Today's ayanāṃśa under the current settings, from the engine (`computeChart` of today's noon at the Today panel's
 * place, statusFacts.ts), while `on` (no chart shows): once per civil date, zone, place and settings, off the main
 * thread. Null until it has come, or when it could not be computed. The result carries the request and the settings it
 * was computed with, so its tooltip, name and value always agree.
 */
function useTodayAyanamsa(on: boolean, at: TodayPlace | null): { req: TodayAyanamsaRequest; result: Pick<ChartResult, 'ayanamsa' | 'settings'> } | null {
  const { api, calc } = useApp()
  const req = todayAyanamsaRequest(useNow(), at)
  const calcKey = useMemo(() => JSON.stringify(calc), [calc])
  const swr = useSwr(on ? `${req.date}|${req.tz}|${req.place ?? ''}|${calcKey}` : null, () =>
    api.computeChart({ input: req.input, settings: calc, opts: { sensitivity: false }, coalesceKey: 'status-ayanamsa' }).then(unwrap).then((r) => ({ req, result: { ayanamsa: r.ayanamsa, settings: r.settings } })),
  )
  return on && swr.error === null ? swr.value : null
}

/**
 * The versions line, one wording and one order wherever it shows: `Jyotish 0.1.0 · Swiss Ephemeris 2.10.04 · tzdata
 * 2026e (ICU) · Electron … · Node …`. `engine` is its middle, what the computed values depend on: the status bar's
 * item (the prototype's `Swiss Ephemeris … · tzdb …`, which leaves the app's own version to the item's tooltip, so the
 * item still fits a 1280 px window). `full` is Help's line and that tooltip.
 */
type VersionScope = 'engine' | 'full'

function versionParts(info: AppInfo, scope: VersionScope): readonly (readonly [string, string, string?])[] {
  const engine = [['Swiss Ephemeris', info.sweVersion], ['tzdata', info.tzdataVersion, '(ICU)']] as const
  if (scope === 'engine') return engine
  return [['Jyotish', info.appVersion], ...engine, ['Electron', info.electronVersion], ['Node', info.nodeVersion]]
}

export function versionsText(info: AppInfo, scope: VersionScope): string {
  return versionParts(info, scope)
    .map(([name, v, note]) => `${name} ${v}${note ? ` ${note}` : ''}`)
    .join(' · ')
}

/**
 * Each pair is one unbreakable run (`white-space: nowrap`), and the ' · ' between pairs sits outside it, so a wrapped
 * line (Help's paragraph) breaks only between pairs, never between a name and its number. The space before the dot is
 * a no-break space, so a line ends on "·" and never starts with one.
 */
export function Versions({ info, scope }: { info: AppInfo; scope: VersionScope }): React.JSX.Element {
  return (
    <>
      {versionParts(info, scope).map(([name, v, note], i) => (
        <span key={name}>
          {i ? '\u00a0· ' : ''}
          <span className="nowrap">
            {name} <span className="num">{v}</span>
            {note ? ` ${note}` : ''}
          </span>
        </span>
      ))}
    </>
  )
}

/**
 * Items give way in `dropOrder` (shell/statusOrder.ts) when the bar is narrower than all of them (the sample chart's
 * longer save state at 1280, a zoomed-in window): first what the chart header says again on the screen, and only while
 * it says it there (`restated`: the profile while the calculation chip shows its name, the ayanāṃśa while its chip
 * draws its value, each only while the chip is wholly on the screen), then the settings that are only here, the vault
 * state and the versions; last what is always on the screen when the header does not say it, the ayanāṃśa's value and
 * then the profile.
 */
type ItemKey = StatusItem | 'mock'

interface Item {
  key: ItemKey
  node: ReactNode
  /** The item's whole text, for the "+n" list. */
  text: string
  /** `text` as a screen reader should hear it, when its glyphs would be misread (°′″). */
  spoken?: string
  /** The "+n" list's entry, where a part of it is marked (the Varies mark); else `text`, read as `spoken`. */
  list?: ReactNode
  title?: string
}

/**
 * Each item is an optional icon and ONE inline run of text (the prototype's grammar: the flex gap separates only the
 * icon from the text, so words keep single spaces); values are `<b>` (500, text-2) only where the reference bolds them.
 *
 * Nothing is cut short: when the items do not fit on the 24 px line, whole items give way in `dropOrder(restated)`
 * (what the header says again on the screen first; the ayanāṃśa and the profile, when only this bar says them, last),
 * and a "+n" button lists them. A dropped item stays
 * laid out out of flow and invisible (so its width is known without a second render), hidden from assistive
 * technology. While the showing tab's chart is still computed and saved (`opening`; SCOPE C129) the bar states nothing,
 * and asks nothing of the engine: each item then comes in with the chart, so none already drawn moves.
 */
export function StatusBar(props: {
  chart: ChartResult | null
  /** The showing tab is an opening tab (workspace `OpeningTab`): no item until its chart lands. */
  opening: boolean
  save: SaveState | null
  profile: string
  restated: Restated
  vault: Status | null
  info: AppInfo | null
  /** The place whose day Home's Today panel shows (the home place, else the chart shown last), for today's ayanāṃśa. */
  todayAt: TodayPlace | null
}): React.JSX.Element {
  const { chart, save, vault, info } = props
  const { calc, mock, display } = useApp()
  const num = (x: string): string => toNumerals(x, display.format.numerals)
  // Away from a chart (Home, Settings) the bar states the profile's own values: today's ayanāṃśa from the engine and
  // the profile's daśā year (statusFacts.ts), so its items are the same set on every screen.
  const today = useTodayAyanamsa(chart === null && !props.opening, props.todayAt)
  const core = chart?.settings.core ?? calc.core
  // The ayanāṃśa's name, kind and value come from one engine result (the chart's, or today's), so a settings change
  // never pairs a new name with the last value while today's is recomputed.
  const ayFrom = chart ?? today?.result ?? null
  const ay = ayFrom?.ayanamsa
  const ayCore = ayFrom?.settings.core ?? core
  const tree = chart?.dashas.vimshottari
  const year = tree ? dashaYearFact(tree.yearLength, tree.yearDays) : profileDashaYear(calc)
  const saveText = save ? saveStateText(save) : null
  const store = num([vault ? libraryStatusText(vault) : null, saveText && vault ? saveText.toLowerCase() : saveText].filter(Boolean).join(' · '))
  const items: Item[] = []
  if (mock) items.push({ key: 'mock', text: 'Mock engine', node: <Badge kind="mock">MOCK ENGINE</Badge> })
  if (store)
    items.push({
      key: 'store',
      text: store,
      node: (
        <>
          {vault && <LibraryStatusIcon status={vault} />}
          <span>{store}</span>
        </>
      ),
    })
  items.push({
    key: 'profile',
    text: `Profile ${props.profile}`,
    node: (
      <span>
        Profile <b>{props.profile}</b>
      </span>
    ),
  })
  // The ayanāṃśa with its value, or not at all: a bare name read as cut short (QA cohesion). On a chart the value is
  // the chart's; away from one, today's (its tooltip says so); while today's has not come, or could not be computed,
  // the item is left out. Under an unknown birth time the chart's value is the working moment's: where the range over
  // the birth date prints two values (UT-8.1, C149) the value takes the Varies mark, its title naming the two, and the
  // item is heard with the mark's words after its kind (`… 28 seconds true, varies with birth time`).
  if (ay) {
    const ayKind = ayCore.ayanamsa.display === 'true' ? 'true' : 'mean'
    const ayName = ayanamsaName(ay.mode)
    const varies = chart ? ayanamsaVariesTitle(chart, (d) => num(degMinSec(d))) : null
    const said = (bold: boolean): ReactNode => (
      <>
        <span lang="sa-Latn">Ayanāṃśa</span> {ayName}{' '}
        {varies ? (
          <span className="vy" title={varies}>
            <Deg value={ay.displayDeg} unit="dms" bold={bold} />
          </span>
        ) : (
          <Deg value={ay.displayDeg} unit="dms" bold={bold} />
        )}{' '}
        {ayKind}
        {varies && <SrText>{VARIES_SR}</SrText>}
      </>
    )
    items.push({
      key: 'ayanamsa',
      text: `Ayanāṃśa ${ayName} ${num(degMinSec(ay.displayDeg))} ${ayKind}`,
      spoken: `Ayanāṃśa ${ayName} ${spokenDeg(ay.displayDeg, 'dms')} ${ayKind}`,
      list: varies ? said(false) : undefined,
      title: chart || !today ? undefined : todayAyanamsaTitle(today.req, ayKind, display.format),
      node: <span>{said(true)}</span>,
    })
  }
  items.push({ key: 'nodes', text: nodesName(core.nodes.type), node: <span>{nodesName(core.nodes.type)}</span> })
  const houses = houseSystemsText(core.houses)
  items.push({
    key: 'houses',
    text: houses,
    node: (
      <span>
        <Txt>{houses}</Txt>
      </span>
    ),
  })
  // The chart's Viṃśottarī year, or away from a chart the profile's; its days only where a year is a fixed count of
  // them (statusFacts.ts `dashaYearFact`).
  items.push({
    key: 'dasha',
    text: `Daśā year ${year.days !== null ? `${num(yearDaysText(year.days))} d ` : ''}${yearLengthName(year.name)}`,
    node: (
      <span>
        <span lang="sa-Latn">Daśā</span> year{' '}
        {year.days !== null && (
          <>
            <b className="num">{num(yearDaysText(year.days))}</b> d{' '}
          </>
        )}
        <Txt>{yearLengthName(year.name)}</Txt>
      </span>
    ),
  })
  if (info)
    items.push({
      key: 'versions',
      text: versionsText(info, 'engine'),
      title: `${versionsText(info, 'full')} · ephemeris files in ${info.ephePath}`,
      node: (
        <span>
          <Versions info={info} scope="engine" />
        </span>
      ),
    })
  const drawn = props.opening ? [] : items
  const content = drawn.map((it) => it.text).join('|')
  // The instrument kit's bus-driven item (INSTRUMENTS-PORT §3.3: `Trial +4:12 · not the recorded time`), drawn first
  // and never given way (it is not in `dropOrder`: the other items give way to it); '' and nothing drawn while the tab's
  // bus holds no trial offset, when the bar's content is exactly the items'. While drawn, its text is part of the
  // content, so the bar is measured again when it changes.
  const instrumentText = useInstrumentStatusText()
  const { ref, out, moreRef } = useFit(instrumentText ? `${content}|${instrumentText}` : content, dropOrder(props.restated))
  const dropped = drawn.filter((it) => out.includes(it.key))
  // The drawn items first, then those that gave way (out of flow, invisible): shell.css draws a rule before an item
  // that follows another (`.st + .st`), so a dropped item ahead of the first drawn one had left a rule at the bar's
  // start (200 % of 1280, the saved chart's bare row: the vault state gone, `| Profile …`; INT-R q1).
  const drawnFirst = (a: Item[]): Item[] => [...a.filter((it) => !out.includes(it.key)), ...a.filter((it) => out.includes(it.key))]
  const left = drawnFirst(drawn.filter((it) => it.key !== 'versions'))
  const right = drawnFirst(drawn.filter((it) => it.key === 'versions'))
  const render = (it: Item): React.JSX.Element => {
    const gone = out.includes(it.key)
    return (
      <span key={it.key} data-st={it.key} className={`st${it.key === 'versions' ? ' versions' : ''}${gone ? ' st-out' : ''}`} title={it.title} aria-hidden={gone || undefined}>
        {it.node}
      </span>
    )
  }
  return (
    <footer className="status-bar" ref={ref}>
      <InstrumentStatus />
      {left.map(render)}
      <span className="sp" />
      {right.map(render)}
      {dropped.length > 0 && <More ref={moreRef} items={dropped} />}
    </footer>
  )
}

/**
 * Which items give way, in `order`. The bar is measured on resize and whenever its text or the order changes; a
 * dropped item still has its width (it stays laid out, out of flow), so the decision is one pass. A change of text or
 * order is measured in layout, so its commit is painted with the items already given way: the observer's update came a
 * frame later, and each switch from Home to a chart tab at 1280 px painted one frame with every item drawn and the
 * versions cut off at the window's edge (detail-QA round 1).
 */
function useFit(content: string, order: readonly StatusItem[]): { ref: RefObject<HTMLElement | null>; moreRef: RefObject<HTMLButtonElement | null>; out: readonly string[] } {
  const orderKey = order.join('|')
  const ref = useRef<HTMLElement>(null)
  const moreRef = useRef<HTMLButtonElement>(null)
  const [out, setOut] = useState<readonly string[]>([])
  useLayoutEffect(() => {
    const bar = ref.current
    if (!bar) return
    const measure = (): void => {
      const cs = getComputedStyle(bar)
      const avail = bar.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight)
      const width = new Map<string, number>()
      for (const el of bar.querySelectorAll<HTMLElement>('[data-st]')) width.set(el.dataset.st ?? '', el.getBoundingClientRect().width)
      let sum = [...width.values()].reduce((a, b) => a + b, 0)
      const next: string[] = []
      if (sum > avail + 0.5) {
        // The "+n" button's width once it shows; 40 px (more than "+n" takes) before.
        sum += moreRef.current?.getBoundingClientRect().width || 40
        for (const k of orderKey.split('|')) {
          if (sum <= avail + 0.5) break
          const w = width.get(k)
          if (w === undefined) continue
          sum -= w
          next.push(k)
        }
      }
      setOut((prev) => (prev.length === next.length && prev.every((k, i) => k === next[i]) ? prev : next))
    }
    measure()
    // a resize of the bar (the window, the zoom)
    const ro = new ResizeObserver(measure)
    ro.observe(bar)
    return () => ro.disconnect()
  }, [content, orderKey])
  return { ref, moreRef, out }
}

/** "+n": the items that gave way, in a popover above the bar (Esc or a click elsewhere closes it). */
function More({ items, ref }: { items: readonly Item[]; ref: RefObject<HTMLButtonElement | null> }): React.JSX.Element {
  const { display } = useApp()
  const [open, setOpen] = useState(false)
  const pop = useRef<HTMLDivElement>(null)
  const id = useId()
  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent): void => {
      if (!pop.current?.contains(e.target as Node) && !ref.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onDown)
    return () => document.removeEventListener('mousedown', onDown)
  }, [open, ref])
  return (
    <span
      className="st-more-wrap"
      onKeyDown={(e) => {
        if (e.key === 'Escape' && open) {
          e.stopPropagation()
          e.nativeEvent.stopImmediatePropagation()
          setOpen(false)
          ref.current?.focus()
        }
      }}
    >
      <button
        ref={ref}
        type="button"
        className="st-more num"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        aria-label={`${items.length} more status ${items.length === 1 ? 'item' : 'items'}`}
        onClick={() => setOpen((o) => !o)}
      >
        +{toNumerals(String(items.length), display.format.numerals)}
      </button>
      {open && (
        <div id={id} ref={pop} className="popover st-pop">
          <ul className="pop-list" aria-label="More status">
            {items.map((it) => (
              <li key={it.key}>{it.list ?? (it.spoken ? <Spoken text={it.text} spoken={it.spoken} /> : <Txt>{it.text}</Txt>)}</li>
            ))}
          </ul>
        </div>
      )}
    </span>
  )
}
