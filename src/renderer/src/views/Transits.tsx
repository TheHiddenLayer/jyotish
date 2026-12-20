/**
 * Transit (plan-redesign §3.5; display §9.4–9.5; docs/spec/redesign/U5.md §4): the grahas at a chosen instant over the
 * natal chart. The control row carries the day stepper (`,` / `.`, ⇧ ×7), the date-time field (on the observer's
 * clock), Now (`n`) and the observer place (home place, else the birth place); the head names the instant in display
 * type and the clock. (DESIGN §5 gives the view bar no right side for this section, so the controls live in the view.)
 * Below: D1 with the transit overlay (ChartView `transit`, drawn by U2) and the nakṣatra wheel; the gocara table
 * (transit sign and degree, houses from Lagna and Moon, gocara and vedha, BAV, SAV, kakṣyā lord and its point, R/C); the
 * SAV strip with the transiting grahas in each sign. On a chart whose birth time is unknown, the facts the birth time
 * decides (the Lagna, the natal Moon sign, the aṣṭakavarga points) carry "varies with birth time" (unknown-time UT-7).
 *
 * The transit chart is the engine's `computeChart` for the instant (a UTC input, the natal settings, no sensitivity
 * windows, `opts.sensitivity = false`), coalesced per view. The overlay is never dropped on recompute: the last
 * transit chart stays until the newest request answers, and out-of-order answers are ignored (stale-while-revalidate
 * with a sequence guard, P8). Gocara and kakṣyā are the shared single implementations (D24).
 */
import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type RefObject } from 'react'
import { citedNumerals, formatClock, formatCountdown, toNumerals, zoneOffsetMs } from '@shared/format'
import { PLANET_IDS, type ChartResult, type DisplaySettings, type GocharaRow, type Place, type PlanetId, type SevenPlanetId, type TransitLedger, type TransitSettings } from '@shared/types'
import { errorDetail, unwrap } from '../api'
import { ChartView } from '../components/ChartView'
import { ErrorWell, Sep, longCivilDate } from '../components/DayParts'
import { useWidth } from '../components/DayScroll'
import { Icon } from '../components/Icon'
import { ChartLegend } from '../components/chartSymbols'
import { NakshatraWheel, wheelCaption } from '../components/NakshatraWheel'
import { PlaceSearch } from '../components/PlaceSearch'
import { StateTags } from '../components/PlanetTable'
import { angleFmt, shortName, VARIES_SR, type StateTag } from '../components/planetFacts'
import { Badge, Deg, Nm, Segmented, SrText } from '../components/ui'
import { degMin, hasIastMark } from '../model/format'
import { AV_WHOLE_SR, avMarks, avWholeTitle } from '../model/ashtakavarga'
import { gocharaAlts, gocharaRows, nodeRuleTitle, savStrip, verdictKey, type GocharaAlt, type GocharaViewRow } from '../model/gochara'
import { langOf as nameLangOf, nakshatraName, nakshatraNameMode, pointAbbr, pointEnglish, pointName, signAbbr, signName, type LabelMode } from '../model/names'
import { langOf } from '../model/panchangaDay'
import { measureText, useFontsReady } from '../measure'
import { DATE_RANGE_MESSAGE } from '../model/parseInput'
import {
  AS_SATURN_NOTE,
  AS_SATURN_SETTING,
  PHASE_WORDS,
  ST,
  ZONES,
  EVENT_KIND_WORDS,
  EVENT_YEARS,
  eventRows,
  contraryWords,
  dayStartJd,
  eventWindow,
  failureMessage,
  layoutSaturnTimeline,
  ledgerFailure,
  ledgerProgressText,
  ledgerSpanText,
  ledgerTimeoutS,
  ledgerWindow,
  ordinal,
  passageHouses,
  passageStatus,
  zonePassages,
  type EventBodies,
  type EventKinds,
  type ZoneKey,
} from '../model/saturnCycle'
import { useDelayed, useSwr } from '../model/swr'
import { civilDate, displayZone, fmtDate, fmtDateTime, formatOffset, jdToMs, msToJd, wallParts, zoneAbbr, type ZoneSpec } from '../model/time'
import { useApp, useNow, useSelectionOnly } from '../state'
import { instantInRange, setInstant as setBusInstant, setPlace as setBusPlace, tabIdOf, useTabBus } from '../instruments/kit/bus'
import { ENGINE_CACHE } from '../instruments/kit/cache'
import { birthClock, grahaForms, moonSignWhen, zonesOpen, type ZoneOpen } from '../instruments/strands/model'
import { ST_MIN_H, StrandsCard, StrandsLedger, StrandsZoom, useStrands, type StrandsModel } from '../instruments/strands/Strands'
import { setStrandsBridge } from '../instruments/strands/requests'
import { transitInput } from '../model/transitInput'
import { ViewBarSlot } from '../shell/ViewBar'
import { KeyCap, PanelTitle, PlaceSource, useViewKeys, usePlaceFieldKey } from './Panchanga'

/** The transit chart's input (model/transitInput), exported here for the view's own tests. */
export { transitInput }

/** `YYYY-MM-DD HH:MM` on the observer's clock. */
export function wallText(jd: number, z: ZoneSpec): string {
  const w = wallParts(jd, z)
  const p2 = (n: number): string => String(n).padStart(2, '0')
  return `${String(w.year).padStart(4, '0')}-${p2(w.month)}-${p2(w.day)} ${p2(w.hour)}:${p2(Math.floor(w.minute))}`
}

/**
 * A typed wall time on `z` → the instant (display resolution: the offset at the instant itself, two passes; in a DST
 * overlap the earlier reading, in a gap the shifted one). Null when the text is not a complete date and time.
 */
export function parseWall(text: string, z: ZoneSpec): number | null {
  const m = /^\s*(\d{4})-(\d{2})-(\d{2})[ T](\d{1,2}):(\d{2})\s*$/.exec(text)
  if (!m) return null
  const [y, mo, d, h, mi] = [Number(m[1]), Number(m[2]), Number(m[3]), Number(m[4]), Number(m[5])]
  if (mo < 1 || mo > 12 || d < 1 || d > 31 || h > 23 || mi > 59) return null
  const t = new Date(Date.UTC(2000, mo - 1, d, h, mi))
  t.setUTCFullYear(y)
  if (t.getUTCMonth() !== mo - 1 || t.getUTCDate() !== d) return null
  const wall = t.getTime()
  // The instants that read `wall`: one per offset in force within a day of it. Two in a DST overlap (the earlier is
  // taken), none in a gap (then the two-pass reading, which shifts the time by the gap).
  const readings = [...new Set([wall - DAY_MS, wall, wall + DAY_MS].map((u) => wall - zoneOffsetMs(z, u)))]
    .filter((u) => u + zoneOffsetMs(z, u) === wall)
    .sort((a, b) => a - b)
  const ms = readings[0] ?? wall - zoneOffsetMs(z, wall - zoneOffsetMs(z, wall))
  return msToJd(ms)
}

const DAY_MS = 86_400_000

/**
 * The Day stepper's next instant, `days` from `jd`; null where it leaves the transit chart's span, [1800-02-01 00:00:00,
 * 2399-12-01 00:00:00) UT, which the tab's instant is held to (SCOPE C90; the stepper then says `DATE_RANGE_MESSAGE`).
 */
export function dayStep(jd: number, days: number): number | null {
  const next = jd + days
  return instantInRange(next) ? next : null
}

/**
 * What stops a typed instant on `z`, in the words the field shows and a screen reader hears; null where the view may
 * stand at it: a complete `YYYY-MM-DD HH:MM` inside the transit chart's span, [1800-02-01 00:00:00, 2399-12-01 00:00:00)
 * UT, which the tab's instant is held to (SCOPE C90), inside the ephemeris range (astro-core §1.3.1).
 */
export function typedProblem(text: string, z: ZoneSpec): string | null {
  const jd = parseWall(text, z)
  return jd === null ? 'Write the date and time as YYYY-MM-DD HH:MM.' : instantInRange(jd) ? null : DATE_RANGE_MESSAGE
}

/** Facts the birth time decides, on an unknown-time chart (unknown-time UT-7, `ChartResult.indeterminate`). */
const varies = (chart: ChartResult, key: string): boolean => chart.indeterminate?.includes(key) === true

/** The neutral mark of a value that depends on the unknown birth time (the sibling views' grammar). */
function VariesTag({ what }: { what: string[] }): React.JSX.Element {
  return (
    <span className="tag varies" title={`The birth time is unknown. Shown for the working chart, ${listOf(what)} can change with the birth time.`}>
      varies with birth time
    </span>
  )
}

const listOf = (xs: string[]): string => (xs.length < 2 ? (xs[0] ?? '') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`)

export function Transits({ chart, sub, onSub, idPrefix = 'tr' }: { chart: ChartResult; sub?: string; onSub?: (s: string) => void; idPrefix?: string }): React.JSX.Element {
  const { api, display, mode, announce } = useApp()
  const now = useNow()
  // The instant is the tab's view instant on the bus (INSTRUMENTS-PORT §6.6; IN-strands §6): the control row, the wheel,
  // the gocara table and the strands read it, and it is kept across a view switch. A mount outside a chart tab (no
  // `tab-<n>` in its prefix) keeps its own.
  const tabId = tabIdOf(idPrefix)
  const bus = useTabBus(tabId)
  const [ownAt, setOwnAt] = useState<number | null>(null)
  const at = tabId ? (bus.instant === 'now' ? null : bus.instant) : ownAt // null: follow now
  // whether the instant was taken: the bus refuses one outside the transit chart's span (SCOPE C90), and the view's own
  // instant is held the same way
  const setAt = useCallback(
    (v: number | null): boolean => {
      if (tabId) return setBusInstant(tabId, v ?? 'now')
      if (v !== null && !instantInRange(v)) return false
      setOwnAt(v)
      return true
    },
    [tabId],
  )
  const view: TransitView = sub === 'strands' ? 'strands' : 'traditional'
  useEffect(() => setStrandsBridge(api), [api])
  // The picked observer place is the tab's too (IK.md §10), so an instrument computed at the observer's place (the
  // Kakṣyā Field's sky) follows it, and it is kept across a view switch; a mount outside a chart tab keeps its own.
  const [ownPicked, setOwnPicked] = useState<Place | null>(null)
  const picked = tabId ? bus.place : ownPicked
  const setPicked = useCallback((v: Place | null): void => (tabId ? setBusPlace(tabId, v) : setOwnPicked(v)), [tabId])
  const [draft, setDraft] = useState<string | null>(null)
  const home = display.home.place
  const fallback: Place = home ?? chart.input.place
  const place: Place = picked ?? fallback
  const zone: ZoneSpec = useMemo(() => ({ kind: 'iana', zone: place.tz, label: place.tz }), [place.tz])
  const jd = at ?? now
  const minute = Math.floor(jdToMs(jd) / 60000)
  const singleKeys = display.ui.singleKeyShortcuts
  const rootRef = useRef<HTMLDivElement>(null)
  const atRef = useRef<HTMLInputElement>(null)
  // The D1's drawn edge: its size class sets the marker grammar of the wheel beside it and of the D1's own legend.
  const d1Ref = useRef<HTMLDivElement>(null)
  const d1Edge = useDrawnEdge(d1Ref) ?? D1_SIZE
  const d1Deg = useDrawnDeg(d1Ref)
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '')
  const field = usePlaceFieldKey(place)

  const settingsKey = useMemo(() => JSON.stringify(chart.settings), [chart.settings])
  const key = `${minute}|${place.lat},${place.lon},${place.elevation}|${settingsKey}`
  const swr = useSwr(key, () =>
    api
      .computeChart({
        input: transitInput(place, msToJd(minute * 60000)),
        settings: chart.settings,
        opts: { sensitivity: false },
        coalesceKey: `transit-${idPrefix}`.slice(0, 64),
      })
      .then(unwrap),
  )
  // A failed instant shows its error alone: the last instant's transits never stand under the new date and time.
  const failed = swr.error !== null && swr.valueKey !== swr.key
  const transit = failed ? null : swr.value
  const updating = useDelayed(swr.pending && transit !== null ? swr.key : null, 150)

  const step = useCallback(
    (days: number) => {
      // the transit chart's span, which the tab's instant is held to (SCOPE C90), inside the ephemeris range
      // (astro-core §1.3.1)
      const next = dayStep(jd, days)
      if (next === null) {
        announce(DATE_RANGE_MESSAGE)
        return
      }
      setAt(next)
      setDraft(null)
      announce(`Transits at ${longCivilDate(civilDate(next, zone), display.format.numerals)}`)
    },
    [jd, announce, zone, display.format.numerals, setAt],
  )
  const toNow = useCallback(() => {
    setAt(null)
    setDraft(null)
    announce('Transits now')
  }, [announce, setAt])
  useViewKeys(rootRef, (code, shift) => {
    if (code === 'Comma') step(shift ? -7 : -1)
    else if (code === 'Period') step(shift ? 7 : 1)
    else if (code === 'KeyN' && !shift) toNow()
    else if (code === 'KeyG' && !shift) {
      atRef.current?.focus()
      atRef.current?.select()
    } else return false
    return true
  })

  const parsed = draft === null ? null : parseWall(draft, zone)
  const draftProblem = draft === null ? null : typedProblem(draft, zone)
  const commit = (how: 'enter' | 'blur'): void => {
    if (draft === null) return
    if (draftProblem || parsed === null) {
      if (how === 'enter' && draftProblem) announce(draftProblem)
      else setDraft(null)
      return
    }
    setAt(parsed)
    setDraft(null)
  }
  const abbr = zoneAbbr(jd, zone, place.countryCode, null)
  const offMin = zoneOffsetMs(zone, Math.round(jdToMs(jd))) / 60000
  const zoneName = abbr ?? toNumerals(formatOffset(offMin), display.format.numerals)
  const rows = useMemo(() => (transit ? gocharaRows(chart, transit, display) : []), [chart, transit, display])
  // under an unknown time whose Moon changes sign over the birth date, the gocara under each of its signs (W14)
  const alts = useMemo(() => (transit ? gocharaAlts(chart, transit) : null), [chart, transit])
  const sav = useMemo(() => savStrip(chart, transit, display.labels.order), [chart, transit, display.labels.order])
  const w = wallParts(jd, zone)
  const clock = formatClock(w, {
    clock: display.format.clock,
    numerals: display.format.numerals,
  })
  const L = langOf(mode)
  const vLagna = varies(chart, 'lagna')
  const vMoon = varies(chart, 'bodies.Mo.sign')

  const bar = (
      <div className="tr-bar">
        <div className="tr-keys">
          <div className="ctl ctl-keys" role="group" aria-label="Day">
            <span className="lbl">Day</span>
            <KeyCap icon="arrowl" label="A day earlier (⇧ a week)" keys={singleKeys ? ', Shift+,' : undefined} onClick={() => step(-1)} />
            <KeyCap icon="arrowr" label="A day later (⇧ a week)" keys={singleKeys ? '. Shift+.' : undefined} onClick={() => step(1)} />
          </div>
          <label className="tr-at" htmlFor={`${uid}-at`}>
            <span className="visually-hidden">Transit date and time (YYYY-MM-DD HH:MM, {zoneName})</span>
            <input
              ref={atRef}
              id={`${uid}-at`}
              className={`num${draftProblem ? ' bad' : ''}`}
              type="text"
              spellCheck={false}
              autoComplete="off"
              aria-keyshortcuts={singleKeys ? 'G' : undefined}
              aria-invalid={draftProblem ? true : undefined}
              aria-describedby={draftProblem ? `${uid}-atmsg` : undefined}
              value={draft ?? wallText(jd, zone)}
              onChange={(e) => setDraft(e.target.value)}
              onBlur={() => commit('blur')}
              onKeyDown={(e) => {
                if (e.key === 'Enter') commit('enter')
                else if (e.key === 'Escape' && draft !== null) {
                  e.preventDefault()
                  e.stopPropagation()
                  setDraft(null)
                }
              }}
            />
            {singleKeys && <kbd aria-hidden="true">G</kbd>}
            {/* the field's problem in words beside it, over the rest of its row, while it is marked (IN-strands §6; the
                Pañcāṅga's date field has its words in IN-orrery §5): its description, kept out of the label's name */}
            {draftProblem && (
              <span id={`${uid}-atmsg`} className="tr-at-msg" aria-hidden="true">
                {draftProblem}
              </span>
            )}
          </label>
          <span className="vdiv" aria-hidden="true" />
          <button type="button" className={`ctl tr-now${at === null ? ' on' : ''}`} onClick={toNow} aria-pressed={at === null} aria-keyshortcuts={singleKeys ? 'N' : undefined} title={singleKeys ? 'Follow now (n)' : 'Follow now'}>
            <Icon name="target" size={12} />
            Now
            {singleKeys && <kbd aria-hidden="true">N</kbd>}
          </button>
        </div>
        <div className="tr-place">
          <PlaceSearch
            key={field.fieldKey}
            label="Place"
            value={place}
            onPick={(x) => {
              field.picking(x)
              setPicked({
                name: x.name,
                lat: x.lat,
                lon: x.lon,
                elevation: x.elevation,
                tz: x.tz,
                ...(x.countryCode ? { countryCode: x.countryCode } : {}),
                ...(x.admin1 ? { admin1: x.admin1 } : {}),
              })
            }}
            id={`${uid}-place`}
          />
          <PlaceSource what="Place" place={place} picked={picked} birth={chart.input.place} onReset={() => setPicked(null)} />
        </div>
      </div>
  )
  const error = swr.error && (
    <ErrorWell onRetry={swr.retry}>
      The transit chart for {wallText(jd, zone)} {zoneName} could not be computed ({swr.error}). Try again, or choose another date, time or place.
    </ErrorWell>
  )

  if (view === 'strands' && tabId)
    return (
      <div className="view-transits tr-root tr-strands" ref={rootRef}>
        {bar}
        {error}
        <StrandsView
          chart={chart}
          tabId={tabId}
          now={now}
          instant={jd}
          setInstant={(t) => setAt(t === 'now' ? null : t)}
          zone={zone}
          transit={transit}
          rows={rows}
          alts={alts}
          stale={updating}
          vLagna={vLagna}
          uid={uid}
          onSub={onSub}
        />
      </div>
    )
  return (
    <div className="view-transits tr-root" ref={rootRef}>
      {tabId && <TransitViewBar view={view} onSub={onSub} />}
      {bar}

      <header className="tr-head">
        <div className="tr-when">
          <h2 className="date">
            {longCivilDate(civilDate(jd, zone), display.format.numerals)} <span className="clock num">{clock}</span> <span className="zn">{zoneName}</span>
          </h2>
          <div className="sub">
            {at === null ? <span className="live">now</span> : <span>{Math.abs(jd - now) * DAY_MS < 60000 ? 'now' : jd > now ? 'ahead of now' : 'before now'}</span>}
            <span className="sep" aria-hidden="true">
              ·
            </span>
            <span>
              over <b>{chart.input.name}</b>
            </span>
            <span className="sep" aria-hidden="true">
              ·
            </span>
            <span>
              natal Moon <span lang={L}>{signName(chart.bodies.Mo.sign, mode)}</span>, Lagna <span lang={L}>{signName(chart.lagna.sign, mode)}</span>
            </span>
            {(vLagna || vMoon) && <VariesTag what={[vLagna && 'the Lagna', vMoon && 'the Moon sign'].filter((x): x is string => !!x)} />}
          </div>
        </div>
        <div className="tr-meta">
          <span className="updating" role="status">
            {updating ? 'Updating…' : ''}
          </span>
          <span className="t3 zone" title={place.tz}>
            times in {zoneName}
            {abbr && (
              <>
                <Sep />
                {toNumerals(formatOffset(offMin), display.format.numerals)}
              </>
            )}
          </span>
        </div>
      </header>

      {error}

      <div className={`tr-charts${updating ? ' stale' : ''}`} aria-busy={swr.pending}>
        <section className="panel tr-chart" aria-labelledby={`${uid}-d1`}>
          <PanelTitle id={`${uid}-d1`} lead="D1" iast="Rāśi" deva="राशि" note={transit ? 'transits in the natal houses' : 'natal'} />
          <div className="tr-d1" ref={d1Ref}>
            <ChartView chart={chart} varga="D1" chartId={`${idPrefix}-tr-D1`} title="D1 Rāśi with transits" subtitle={chart.input.name} transit={transit} forceOverlay size={D1_SIZE} />
          </div>
          {/* U5 converge-2: U2's ChartLegend, the app's one chart legend (issue U2-w2r-7), for the D1 as drawn: its
              measured edge (the size class of its R and C samples), whether it drew degrees, and the transit chart
              (its tokens' R and C, the `t` token and the dashed separator). */}
          <div className="tr-d1-cap">
            <ChartLegend chart={chart} slots={[{ varga: 'D1', from: 'lagna', chartId: `${idPrefix}-tr-D1` }]} transit={transit} edge={d1Edge} deg={d1Deg} />
          </div>
        </section>
        <section className="panel tr-wheel" aria-labelledby={`${uid}-wh ${uid}-wh-n`}>
          <PanelTitle id={`${uid}-wh`} iast="Nakṣatra cakra" deva="नक्षत्र चक्र" note={<span id={`${uid}-wh-n`}>the nakṣatra wheel</span>} />
          <NakshatraWheel natal={chart} transit={transit} title={`Nakṣatra wheel for ${chart.input.name}${transit ? ' with transits' : ''}`} caption={wheelCaption(!!transit, vLagna)} chartEdge={d1Edge} />
        </section>
      </div>

      <section className={`panel tr-gochara${updating ? ' stale' : ''}`} aria-labelledby={`${uid}-g ${uid}-g-n`}>
        <PanelTitle
          id={`${uid}-g`}
          iast="Gocara"
          deva="गोचर"
          note={
            <span id={`${uid}-g-n`}>
              houses counted from the natal Moon and Lagna; points from the natal <span lang="sa-Latn">aṣṭakavarga</span>
              <Sep />
              {/* The Kakṣyā column's marks, keyed with the marks the cells draw (U5 cf2 #22) in the Aṣṭakavarga
                  prastāra's grammar (`display.av.pointGlyph`; cohesion review 1: a bindu is never a point here and
                  "no point" there). */}
              <PointKey />
            </span>
          }
        />
        {transit ? <GocharaTable rows={rows} transit={transit} natal={chart} alts={alts} nodes={chart.settings.transits.gochara.nodes} /> : !failed && <p className="t3">Computing the transit chart…</p>}
        <AsSaturnNote nodes={chart.settings.transits.gochara.nodes} />
        <SavStrip cells={sav} natal={chart} />
      </section>

      <SaturnPanel chart={chart} now={now} at={at} uid={uid} idPrefix={idPrefix} />
      <LedgerEvents chart={chart} jd={jd} zone={zone} zoneLabel={zoneName} uid={uid} idPrefix={idPrefix} />
    </div>
  )
}

type TransitView = 'traditional' | 'strands'

/**
 * The view bar's segment `Transit view: Traditional · Strands` (IN-strands §2), the shell's per-tab sub-view; in
 * Strands the window's zoom stands before it, so the segment keeps its place at the bar's right end in both views.
 */
function TransitViewBar({ view, onSub, children }: { view: TransitView; onSub?: (s: string) => void; children?: React.ReactNode }): React.JSX.Element {
  return (
    <ViewBarSlot>
      <div className="view-transits tr-vb">
        {children}
        <Segmented
          label="Transit view"
          small
          value={view}
          onChange={(v) => onSub?.(v)}
          options={[
            { value: 'traditional', label: 'Traditional', title: 'The transit chart, the nakṣatra wheel, the gocara table and Śani’s cycle' },
            { value: 'strands', label: 'Strands', title: 'The gocara strands: each graha’s longitude over months' },
          ]}
        />
      </div>
    </ViewBarSlot>
  )
}

/** The card's row is narrow below this width (the 1280 window): the Ref keys take their short forms (R16). */
const ST_NARROW_PX = 560

/**
 * The Strands view (IN-strands §2): the strands card filling the workspace's visible height below the control row
 * (never under ST_MIN_H), and a 450 px column, as tall as its content, holding the companion `Gocara · Ledger` over the
 * shipped nakṣatra wheel. A graha selected in the card is the app's selection (the wheel's and the inspector's).
 */
function StrandsView(p: {
  chart: ChartResult
  tabId: string
  now: number
  instant: number
  setInstant: (jd: number | 'now') => boolean
  zone: ZoneSpec
  transit: ChartResult | null
  rows: GocharaViewRow[]
  alts: GocharaAlt[] | null
  stale: boolean
  vLagna: boolean
  uid: string
  onSub?: (s: string) => void
}): React.JSX.Element {
  const { chart, transit, uid } = p
  const st = useStrands({ chart: p.chart, tabId: p.tabId, now: p.now, instant: p.instant, setInstant: p.setInstant, zone: p.zone })
  const { selection, select } = useSelectionOnly()
  const selected = selection?.kind === 'graha' && selection.code !== 'As' ? selection.code : null
  const rowRef = useRef<HTMLDivElement>(null)
  // the row is the workspace's content height below its own top (Yogas' `--fill`), looked up on every measure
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
        el.style.removeProperty('--fill')
        return
      }
      const cs = getComputedStyle(ws)
      const wr = ws.getBoundingClientRect()
      const inner = wr.height - (parseFloat(cs.borderTopWidth) || 0) - (parseFloat(cs.borderBottomWidth) || 0)
      const pb = parseFloat(cs.paddingBottom) || 0
      const top = el.getBoundingClientRect().top - wr.top - ws.clientTop + ws.scrollTop
      el.style.setProperty('--fill', `${Math.max(ST_MIN_H, Math.floor(inner - pb - top))}px`)
    }
    ro.observe(el)
    fit()
    return () => {
      ro.disconnect()
      el.style.removeProperty('--fill')
    }
  }, [])
  const nodes = chart.settings.transits.gochara.nodes
  // the wheel renders again only when its chart, transit or caption changes: not on each step of the instant before the
  // transit chart for it lands (the card's frames are timed through the rest of the commit, IK.md §7)
  const vLagna = p.vLagna
  const wheel = useMemo(
    () => (
      <section className="panel tr-wheel" aria-labelledby={`${uid}-wh ${uid}-wh-n`}>
        <PanelTitle id={`${uid}-wh`} iast="Nakṣatra cakra" deva="नक्षत्र चक्र" note={<span id={`${uid}-wh-n`}>the nakṣatra wheel</span>} />
        <NakshatraWheel natal={chart} transit={transit} title={`Nakṣatra wheel for ${chart.input.name}${transit ? ' with transits' : ''}`} caption={wheelCaption(!!transit, vLagna)} />
      </section>
    ),
    [chart, transit, uid, vLagna],
  )
  return (
    <>
      <TransitViewBar view="strands" onSub={p.onSub}>
        <StrandsZoom st={st} />
      </TransitViewBar>
      <div className="tr-st-row" ref={rowRef}>
        <StrandsCell st={st} selected={selected} onSelect={(g) => select(g === null ? null : { kind: 'graha', code: g })} />
        <div className="tr-st-col">
          {/* the gocara table first: its rows, the shown strands' among them, stand in view at 1440 and 1280 (T-TRAD,
              IN-strands §2); the wheel follows */}
          <section className={`panel tr-comp${p.stale ? ' stale' : ''}`} aria-labelledby={`${uid}-cp`}>
            <div className="tr-comp-h">
              <h3 id={`${uid}-cp`} className="visually-hidden">
                {st.companion === 'gocara' ? 'Gocara at the instant' : 'Stations and sign crossings in the window'}
              </h3>
              <Segmented
                label="Companion"
                small
                value={st.companion}
                onChange={st.setCompanion}
                options={[
                  { value: 'gocara', label: <span lang="sa-Latn">Gocara</span>, title: 'The gocara table at the instant' },
                  { value: 'ledger', label: 'Ledger', title: 'The stations and sign crossings of the shown strands in the window; a row moves the instant to it' },
                ]}
              />
            </div>
            {st.companion === 'gocara' ? (
              transit ? (
                <>
                  <GocharaTable rows={p.rows} transit={transit} natal={chart} alts={p.alts} nodes={nodes} compact />
                  <AsSaturnNote nodes={nodes} />
                </>
              ) : (
                <p className="t3">Computing the transit chart…</p>
              )
            ) : (
              <StrandsLedger st={st} />
            )}
          </section>
          {wheel}
        </div>
      </div>
    </>
  )
}

/** The card's cell: its width sets the Ref keys short below ST_NARROW_PX (R16), and a change of it renders the card alone. */
function StrandsCell({ st, selected, onSelect }: { st: StrandsModel; selected: PlanetId | null; onSelect: (g: PlanetId | null) => void }): React.JSX.Element {
  const ref = useRef<HTMLDivElement>(null)
  const w = useWidth(ref)
  return (
    <div className="tr-st-cell" ref={ref}>
      <StrandsCard st={st} selected={selected} onSelect={onSelect} narrow={w > 0 && w < ST_NARROW_PX} />
    </div>
  )
}

/**
 * The DISPUTED gocara rule for the nodes (transits §5.2, §11.4; SCOPE ruling 1): under `asSaturn`, and only then, the
 * gocara table says that no verse for it is located, in the engine's words (transits §1.5), with the UNVERIFIED badge.
 */
export function AsSaturnNote({ nodes }: { nodes: TransitSettings['gochara']['nodes'] }): React.JSX.Element | null {
  if (nodes !== 'asSaturn') return null
  return (
    <p className="tr-note as-saturn">
      <Badge kind="unverified">Unverified</Badge> {AS_SATURN_NOTE}
    </p>
  )
}

/**
 * Śani: Saturn's periods from birth to 80 years (transits §4: Sāṛhe Sātī with its phases, Aṣṭama, Kaṇṭaka, Ḍhaiyā),
 * from the transit ledger (E13a) on the background host. While the ledger runs (SCOPE rulings 7 and 10), long or short,
 * an indeterminate progress bar says so, naming its span; a recompute keeps the last answer, dimmed. A cancelled
 * request (superseded, or the host shutting down) is silent; a timeout or any other failure shows its error with Try
 * again, alone. The ledger's notes (`warnings`) close the panel, but for the gocara rule's, which the gocara table
 * carries.
 */
function SaturnPanel({ chart, now, at, uid, idPrefix }: { chart: ChartResult; now: number; at: number | null; uid: string; idPrefix: string }): React.JSX.Element | null {
  const { api, display, mode } = useApp()
  const win = useMemo(() => ledgerWindow(chart.time.jdUt), [chart.time.jdUt])
  const key = useMemo(() => (win ? JSON.stringify([chart.input, chart.settings, win.start, win.end]) : null), [chart.input, chart.settings, win])
  const swr = useSwr(key, () =>
    api
      .transitLedger({
        input: chart.input,
        settings: chart.settings,
        startJdUt: win!.start,
        endJdUt: win!.end,
        bodies: ['Sa'],
        coalesceKey: `transit-ledger:${idPrefix}`.slice(0, 64),
      })
      .then(unwrap)
      // asked outside the kit's cache on engine host B: its answer lets the kit's prefetcher send (SCOPE C101)
      .then((v) => {
        ENGINE_CACHE.markHostB()
        return v
      })
      // The engine's code with the message (`CODE: message`, `errorDetail`): `useSwr` keeps an error's message alone,
      // and the code says whether the failure is silent (`ledgerFailure`); the panel shows the message alone.
      .catch((e: unknown) => {
        throw new Error(errorDetail(e))
      }),
  )
  const failure = swr.error === null ? null : ledgerFailure(swr.error)
  const fresh = swr.valueKey === swr.key
  // The last answer stands while the next is computed (dimmed); once the newest request has failed it goes, so no
  // periods stand under the error (not even this key's own earlier answer, beside "took too long"). A cancelled request
  // fails nothing: this key's own answer stays, and nothing else is said.
  const shown = (fresh || swr.pending) && (failure === null || failure === 'cancelled') ? swr.value : null
  const slow = useDelayed(swr.pending ? swr.key : null, 150)
  const zone = useMemo(() => displayZone(chart.input, chart.time, display), [chart.input, chart.time, display])
  if (!win) return null
  const notes = (shown?.warnings ?? []).filter((w) => w.data?.['setting'] !== AS_SATURN_SETTING)
  // the zones the unknown birth time leaves open over the panel's window: no passage drawn or listed, `undetermined`
  // instead; a Moon-counted zone no Moon sign of the date gives is not open (IN-strands §9)
  const open = shown ? zonesOpen(chart, shown, win) : []
  return (
    <section className={`panel tr-saturn${slow && shown ? ' stale' : ''}`} aria-labelledby={`${uid}-sa ${uid}-sa-n`} aria-busy={swr.pending}>
      <PanelTitle id={`${uid}-sa`} iast="Śani" deva="शनि" note={<span id={`${uid}-sa-n`}>Saturn&rsquo;s periods, {toNumerals(ledgerSpanText(chart.time.jdUt, win), display.format.numerals)}</span>} />
      {/* U5 converge-2: the indeterminate bar in every case, long ledger or short, named by the span it computes; the
          timeout well names the host's timeout for that ledger (SCOPE ruling 10: 120 s long, 30 s short), in the view's
          own words, not the engine's sentence (U5 q1 #8). */}
      {slow && (
        <div className="tr-progress">
          <span className="track" role="progressbar" aria-label={toNumerals(ledgerProgressText(chart.time.jdUt, win), display.format.numerals)}>
            <span className="bar" />
          </span>
          <span className="t3">{toNumerals(ledgerProgressText(chart.time.jdUt, win), display.format.numerals)}</span>
        </div>
      )}
      {failure === 'timeout' && swr.error && (
        <ErrorWell onRetry={swr.retry}>{`The transit ledger did not finish within ${toNumerals(String(ledgerTimeoutS(win)), display.format.numerals)}\u00a0s. Try again.`}</ErrorWell>
      )}
      {failure === 'other' && swr.error && (
        <ErrorWell onRetry={swr.retry}>
          The transit ledger could not be computed ({failureMessage(swr.error)}
          ). Try again.
        </ErrorWell>
      )}
      {shown && (
        <>
          <SaturnTimeline ledger={shown.saturn} open={open} win={win} now={now} at={at} mode={mode} display={display} zone={zone} />
          <SaturnList ledger={shown.saturn} open={open} win={win} now={now} mode={mode} display={display} zone={zone} />
          {notes.length > 0 && (
            <ul className="tr-notes">
              {notes.map((n, k) => (
                <li key={k}>
                  <Icon name="info" size={12} />
                  <span>{n.message}</span>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  )
}

/**
 * The transit ledger's events (plan-final S5 "Transit ledger table"; transits §3; U5 converge-2): every sign and
 * nakṣatra crossing and every station of the nine grahas in two years from the transit instant's day (`eventWindow`), as
 * the engine's ledger gives them, in its order, on the transit place's clock. The table shows all but the Moon at first
 * (her crossings are about 1000 in two years); the Graha and Kind selectors choose. A short ledger: progress, errors and
 * a cancel as the Saturn panel's.
 */
function LedgerEvents({ chart, jd, zone, zoneLabel, uid, idPrefix }: { chart: ChartResult; jd: number; zone: ZoneSpec; zoneLabel: string; uid: string; idPrefix: string }): React.JSX.Element | null {
  const { api, display, mode } = useApp()
  // From 00:00 of the transit date on the display clock, the date the view's head shows (U5 f2 #9).
  const dayStart = dayStartJd(jd, zone)
  const win = useMemo(() => eventWindow(dayStart), [dayStart])
  const key = useMemo(() => (win ? JSON.stringify(['events', chart.input, chart.settings, win.start, win.end]) : null), [chart.input, chart.settings, win])
  const swr = useSwr(key, () =>
    api
      .transitLedger({ input: chart.input, settings: chart.settings, startJdUt: win!.start, endJdUt: win!.end, bodies: [...PLANET_IDS], coalesceKey: `transit-events:${idPrefix}`.slice(0, 64) })
      .then(unwrap)
      // on engine host B, outside the kit's cache: its answer lets the kit's prefetcher send (SCOPE C101)
      .then((v) => {
        ENGINE_CACHE.markHostB()
        return v
      })
      .catch((e: unknown) => {
        throw new Error(errorDetail(e))
      }),
  )
  const [bodies, setBodies] = useState<EventBodies>('noMoon')
  const [kinds, setKinds] = useState<EventKinds>('all')
  const failure = swr.error === null ? null : ledgerFailure(swr.error)
  const fresh = swr.valueKey === swr.key
  const shown = (fresh || swr.pending) && (failure === null || failure === 'cancelled') ? swr.value : null
  const slow = useDelayed(swr.pending ? swr.key : null, 150)
  const rows = useMemo(() => (shown ? eventRows(shown.events, bodies, kinds) : []), [shown, bodies, kinds])
  if (!win) return null
  const num = (x: string): string => toNumerals(x, display.format.numerals)
  const L = langOf(mode)
  const script = display.labels.script === 'hi' ? 'hi' : 'en'
  const nL = nameLangOf(nakshatraNameMode(display))
  const sign = (k: number): React.JSX.Element => <span lang={L}>{signName(k, mode)}</span>
  const nak = (k: number): React.JSX.Element => <span lang={nL}>{nakshatraName(k, display)}</span>
  const span = `${fmtDate(win.start, zone, display)} to ${fmtDate(win.end, zone, display)}`
  return (
    <section className={`panel tr-events${slow && shown ? ' stale' : ''}`} aria-labelledby={`${uid}-ev ${uid}-ev-n`} aria-busy={swr.pending}>
      <PanelTitle
        id={`${uid}-ev`}
        en="Transit events"
        note={
          <span id={`${uid}-ev-n`}>
            sign and nakṣatra entries and stations, {num(String(EVENT_YEARS))} years from the transit date
            <Sep />
            <span className="num">{span}</span>
          </span>
        }
      />
      <div className="ev-ctl">
        <label>
          <span className="lbl">Graha</span>
          {/* Each graha as the rows and the gocara table name it (U5 f2 #6): its abbreviation and its name without the
              alias, in the label mode's script and language; the Moon of the first choice likewise. */}
          <select value={bodies} onChange={(e) => setBodies(e.target.value as EventBodies)}>
            <option value="noMoon">All but {mode === 'en' ? 'the Moon' : shortName(pointName('Mo', mode))}</option>
            <option value="all">All nine</option>
            {PLANET_IDS.map((b) => {
              const nm = shortName(pointName(b, mode))
              // The name's language as `Nm` tags it in the rows (an IAST name in English mode too: `Rāhu`).
              return (
                <option key={b} value={b} lang={nameLangOf(mode) ?? (hasIastMark(nm) ? 'sa-Latn' : undefined)} title={grahaForms(b, mode)}>
                  {`${pointAbbr(b, display)} ${nm}`}
                </option>
              )
            })}
          </select>
        </label>
        <label>
          <span className="lbl">Kind</span>
          <select value={kinds} onChange={(e) => setKinds(e.target.value as EventKinds)}>
            <option value="all">All kinds</option>
            <option value="sign">Sign entries</option>
            <option value="nakshatra">Nakṣatra entries</option>
            <option value="station">Stations</option>
          </select>
        </label>
        {shown && <span className="t3 num ev-count">{num(String(rows.length))} {rows.length === 1 ? 'event' : 'events'}</span>}
      </div>
      {slow && (
        <div className="tr-progress">
          <span className="track" role="progressbar" aria-label="Computing the transit events…">
            <span className="bar" />
          </span>
          <span className="t3">Computing the transit events…</span>
        </div>
      )}
      {failure === 'timeout' && swr.error && <ErrorWell onRetry={swr.retry}>{`The transit events did not finish within ${num(String(ledgerTimeoutS(win)))}\u00a0s. Try again.`}</ErrorWell>}
      {failure === 'other' && swr.error && (
        <ErrorWell onRetry={swr.retry}>
          The transit events could not be computed ({failureMessage(swr.error)}). Try again.
        </ErrorWell>
      )}
      {shown && (
        <div className="ev-tw">
          <table className="ev-t" data-start={win.start} data-end={win.end}>
            <caption className="visually-hidden">
              Transit events from {span}, times in {zoneLabel}
            </caption>
            <thead>
              <tr>
                <th scope="col">When ({zoneLabel})</th>
                <th scope="col">Graha</th>
                <th scope="col">Kind</th>
                <th scope="col">Event</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 && (
                <tr>
                  <td colSpan={4} className="t3">
                    none in these two years
                  </td>
                </tr>
              )}
              {rows.map((e, k) => (
                <tr key={k} data-jd={e.jdUt} data-kind={e.kind} data-body={e.body}>
                  <td className="num">{fmtDateTime(e.jdUt, zone, display)}</td>
                  {/* As the gocara table names it (U5 f2 #5: `Guru (Bṛhaspati)` here, `Guru` there): the abbreviation, then
                      the name without its alias, the full name in the title. */}
                  <th scope="row" title={grahaForms(e.body, mode)}>
                    <Nm className="gab" mode={script}>
                      {pointAbbr(e.body, display)}
                    </Nm>{' '}
                    <Nm className="gname">{shortName(pointName(e.body, mode))}</Nm>
                  </th>
                  <td className="t3">{EVENT_KIND_WORDS[e.kind]}</td>
                  <td>
                    {e.kind === 'station' ? (
                      <>
                        {e.station === 'retrograde' ? 'turns retrograde' : 'turns direct'} at <Deg value={e.lon % 30} /> {sign(Math.floor(e.lon / 30))}
                      </>
                    ) : (
                      <>
                        {/* In words: the bundled faces have no → (U+2192), and a word needs no glyph. */}
                        enters {e.kind === 'sign' ? sign(e.to) : nak(e.to)} from {e.kind === 'sign' ? sign(e.from) : nak(e.from)}
                        {contraryWords(e) && <span className="t3">, {contraryWords(e)}</span>}
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}

/** A zone's name in the label mode, with its language (Hindi or Sanskrit, by the word: model/saturnCycle `ZONES`). */
function zoneName(key: ZoneKey, mode: LabelMode): { text: string; lang: string } {
  const z = ZONES.find((x) => x.key === key)!
  return mode === 'hi' ? { text: z.deva, lang: z.langDeva } : { text: z.iast, lang: z.langLatn }
}

const yearStartJd = (y: number): number => {
  const t = new Date(Date.UTC(2000, 0, 1))
  t.setUTCFullYear(y)
  return msToJd(t.getTime())
}

/** `yyyy-mm` on the display clock, in the display numerals (the Daśā lanes' date grammar, DESIGN §4.7 rule 6). */
function yearMonth(jd: number, zone: ZoneSpec, display: DisplaySettings): string {
  const w = wallParts(jd, zone)
  return toNumerals(`${String(w.year).padStart(4, '0')}-${String(w.month).padStart(2, '0')}`, display.format.numerals)
}

/**
 * The timeline (model/saturnCycle `layoutSaturnTimeline`): the zones on one axis of calendar years; now in the Daśā
 * lanes' grammar (DESIGN §4.7 rules 2, 3, 9; I4), the now pin over every lane with `now 2026-12` in the accent over its
 * head, the running bar outlined (`.cur-o`), what has run faded; the transit instant, when the view is not following
 * now, a dashed line with its date. Paint order (rule 2): fills, frames, `.cur-o`, the instant, the pin, chips and labels.
 */
function SaturnTimeline({
  ledger,
  open,
  win,
  now,
  at,
  mode,
  display,
  zone,
}: {
  ledger: TransitLedger['saturn']
  open: readonly ZoneOpen[]
  win: { start: number; end: number }
  now: number
  at: number | null
  mode: LabelMode
  display: DisplaySettings
  zone: ZoneSpec
}): React.JSX.Element {
  const ref = useRef<HTMLDivElement>(null)
  const width = useWidth(ref)
  const fonts = useFontsReady()
  const hatch = `sat-hatch-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`
  const nowLabel = `now ${yearMonth(now, zone, display)}`
  const atLabel = at === null ? '' : yearMonth(at, zone, display)
  const out = useMemo(() => {
    void fonts
    if (!width) return null
    return layoutSaturnTimeline({
      width,
      start: win.start,
      end: win.end,
      now,
      nowLabel,
      at,
      atLabel,
      rows: ZONES.map((z) => {
        const name = zoneName(z.key, mode).text
        return {
          key: z.key,
          name,
          nameW: measureText(name, ST.NAME_PX, 500),
          passages: open.some((o) => o.zone === z.key) ? [] : zonePassages(ledger, z.key, win),
        }
      }),
      yearStart: yearStartJd,
      yearOf: (jd) => new Date(jdToMs(jd)).getUTCFullYear(),
      yearLabel: (y) => toNumerals(String(y), display.format.numerals),
      // Each text measured as drawn: a bar's figure in the display numerals.
      measure: (t, px, w) => measureText(toNumerals(t, display.format.numerals), px, w),
    })
  }, [fonts, width, win, now, nowLabel, at, atLabel, ledger, open, mode, display.format.numerals])
  const num = (s: string): string => toNumerals(s, display.format.numerals)
  const barTitle = (
    key: ZoneKey,
    b: {
      phase: 1 | 2 | 3 | null
      house: number | null
      past: boolean
      cur: unknown
    },
  ): string =>
    // in the display's numerals, as the list below writes the houses (`num(ordinal(h))`)
    citedNumerals(
      `${b.phase ? `${PHASE_WORDS[b.phase]} (phase ${b.phase})` : b.house !== null ? `${ordinal(b.house)} from the ${key === 'kantaka' && ledger.kantaka.reference === 'lagna' ? 'Lagna' : 'Moon'}` : ''}${b.cur ? ', running' : b.past ? ', past' : ''}`,
      display.format.numerals,
    )
  return (
    <div className="sat-tl" ref={ref}>
      {out && (
        <svg
          width={out.W}
          height={out.H}
          viewBox={`0 0 ${out.W} ${out.H}`}
          role="img"
          aria-label={`Saturn's periods on a time line of calendar years: each zone's raw intervals filled, each passage framed, what has run faded, the running interval outlined, now a pin${out.at ? ', the transit instant a dashed line' : ''}; the list below gives the dates`}
          data-audit={JSON.stringify(out.errors)}
          // the time axis (its window's JD and the plot's x ends), so a bar's dates are read back from its x (the strands'
          // T-EQ reads the Sāṛhe Sātī lane against these bars; IN-strands §11)
          data-start={win.start}
          data-end={win.end}
          data-x0={out.x0}
          data-x1={out.x1}
        >
          <defs>
            <pattern id={hatch} width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <line x1="0" y1="0" x2="0" y2="4" className="hatch-l" />
            </pattern>
            <pattern id={`${hatch}-p`} width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <line x1="0" y1="0" x2="0" y2="4" className="hatch-l past" />
            </pattern>
          </defs>
          {out.ticks.map((t, k) => (
            <g key={k}>
              <line className="grid" x1={Math.round(t.x) + 0.5} x2={Math.round(t.x) + 0.5} y1={t.y1} y2={out.H} />
              {t.label !== null && (
                <text className="tick-t" x={t.lx} y={ST.AXIS_Y}>
                  {t.label}
                </text>
              )}
            </g>
          ))}
          {out.rows.map((r) => {
            const nm = zoneName(r.key, mode)
            return (
              <g key={r.key} className={`sat-row ${r.key}`}>
                <text className="lane-n" x="0" y={r.y + ST.IN_BASE} lang={nm.lang}>
                  {r.name}
                </text>
                <rect className="lane" x={out.x0} y={r.y} width={out.x1 - out.x0} height={ST.ROW_H} />
                {(() => {
                  // a zone the birth time leaves open: `undetermined` in the varies mark (W16), its reason the title
                  const o = open.find((x) => x.zone === r.key)
                  if (!o) return null
                  const w = measureText('undetermined', ST.LABEL_PX, 400)
                  return (
                    <g className="un">
                      <text className="un-t" x={out.x0 + 4} y={r.y + ST.IN_BASE}>
                        undetermined
                        <title>{`The birth time is unknown, and ${o.why}.`}</title>
                      </text>
                      <line className="un-vy" x1={out.x0 + 4} x2={out.x0 + 4 + w} y1={r.y + ST.IN_BASE + 3} y2={r.y + ST.IN_BASE + 3} />
                    </g>
                  )
                })()}
                {r.bars.map((b, k) => (
                  <rect
                    key={k}
                    className={`raw${b.phase ? ` p${b.phase}` : ''}${b.past ? ' past' : ''}`}
                    fill={b.phase === 2 ? `url(#${hatch}${b.past ? '-p' : ''})` : undefined}
                    x={b.x}
                    y={r.y + 0.5}
                    width={b.w}
                    height={ST.ROW_H - 1}
                    strokeDasharray={b.dash ?? undefined}
                    data-cut={b.cutL || b.cutR ? `${b.cutL ? 'l' : ''}${b.cutR ? 'r' : ''}` : undefined}
                  >
                    <title>{barTitle(r.key, b)}</title>
                  </rect>
                ))}
                {r.frames.map((f, k) => (
                  <path key={k} className={`frame${f.past ? ' past' : ''}`} d={frameD(f, r.y)} />
                ))}
                {r.bars.map((b, k) => b.cur && <rect key={k} className="cur-o" x={b.cur.x} y={r.y + 0.5} width={b.cur.w} height={ST.ROW_H - 1} rx="1" />)}
              </g>
            )
          })}
          {out.at && (
            <g className="at">
              <title>{`The transit instant, ${fmtDateTime(at!, zone, display)}`}</title>
              {out.at.pieces.map(([a, b], k) => (
                <line key={k} x1={out.at!.x} x2={out.at!.x} y1={a} y2={b} />
              ))}
            </g>
          )}
          {out.now && (
            <path className="now-pin" d={out.now.d}>
              <title>{`Now, ${fmtDateTime(now, zone, display)}`}</title>
            </path>
          )}
          {out.rows.map((r) =>
            r.bars.map(
              (b, k) =>
                b.label && (
                  <g key={`${r.key}-${k}`}>
                    {b.label.chip && (
                      <>
                        {b.phase === 2 && <rect className="pin-ko lane-ko" x={b.label.chip[0]} y={b.label.chip[1]} width={b.label.chip[2] - b.label.chip[0]} height={b.label.chip[3] - b.label.chip[1]} />}
                        <rect
                          className={`pin-ko${b.phase === 2 ? ' p2' : ''}`}
                          fill={b.phase === 2 ? `url(#${hatch}${b.past ? '-p' : ''})` : undefined}
                          x={b.label.chip[0]}
                          y={b.label.chip[1]}
                          width={b.label.chip[2] - b.label.chip[0]}
                          height={b.label.chip[3] - b.label.chip[1]}
                        />
                      </>
                    )}
                    <text className={`in-t${b.phase === 2 ? ' halo' : ''}${b.cur ? ' cur' : b.past ? ' past' : ''}`} x={b.label.x} y={r.y + ST.IN_BASE} textAnchor="middle">
                      {num(b.label.text)}
                    </text>
                  </g>
                ),
            ),
          )}
          {out.now && (
            <text className="now-t" x={out.now.label.x} y={ST.AXIS_Y} textAnchor="middle">
              {out.now.label.text}
            </text>
          )}
          {out.at?.label && (
            <text className="at-t" x={out.at.label.x} y={ST.AXIS_Y} textAnchor="middle">
              {out.at.label.text}
            </text>
          )}
        </svg>
      )}
    </div>
  )
}

/** A passage's frame: a rectangle round its bars, open on a side where the passage runs past the window. */
function frameD(f: { x: number; w: number; cutL: boolean; cutR: boolean }, y: number): string {
  const a = Math.round(f.x) + 0.5
  const b = Math.max(a + 1, Math.round(f.x + f.w) - 0.5)
  const t = y + 0.5
  const u = y + ST.ROW_H - 0.5
  return `M${a} ${t}H${b}${f.cutR ? `M${b} ${u}` : `V${u}`}H${a}${f.cutL ? '' : `V${t}`}`
}

/** A Saturn period's status in the Daśā tree's grammar: past, running, or the countdown to its start (its exact form
 *  the title). */
function PeriodStatus({ st, start, now, zone, display }: { st: 'past' | 'running' | 'future'; start: number; now: number; zone: ZoneSpec; display: DisplaySettings }): React.JSX.Element {
  if (st === 'past') return <span className="stt">past</span>
  if (st === 'running') return <span className="stt run">running</span>
  const cd = formatCountdown(now, start, zone, { yearsMonths: true, numerals: display.format.numerals })
  return (
    <span className="stt num" title={cd.exact}>
      {cd.text}
    </span>
  )
}

/**
 * The dates (secondary to the timeline): each zone's passages in the window, each from its first entry to its last exit
 * (the merged span, transits §4.2), with Sāṛhe Sātī's phases by their first entry (§4.3) or the house Saturn holds. A
 * passage cut by the ephemeris's range says "or earlier" / "or later". Status in the Daśā tree's grammar (I4: past is a
 * fade plus the word): `past` with the row's dates faded, `running`, or the countdown to its first entry (`in 1y 2m`,
 * the shared `formatCountdown` with `yearsMonths`, its exact figure in the title).
 */
function SaturnList({ ledger, open, win, now, mode, display, zone }: { ledger: TransitLedger['saturn']; open: readonly ZoneOpen[]; win: { start: number; end: number }; now: number; mode: LabelMode; display: DisplaySettings; zone: ZoneSpec }): React.JSX.Element {
  const date = (jd: number): string => fmtDate(jd, zone, display)
  const num = (s: string): string => toNumerals(s, display.format.numerals)
  const from = ledger.kantaka.reference === 'lagna' ? 'Lagna' : 'Moon'
  const L = langOf(mode)
  const status = (st: ReturnType<typeof passageStatus>, start: number): React.JSX.Element => <PeriodStatus st={st} start={start} now={now} zone={zone} display={display} />
  // The wrapper is the table's size container (transits.css: under 480 px its cells may wrap).
  return (
    <div className="sat-tw">
      <table className="sat-t">
        <caption className="visually-hidden">Saturn&rsquo;s periods from birth to 80 years, with their dates</caption>
        <thead>
          <tr>
            <th scope="col">Period</th>
            <th scope="col">From</th>
            <th scope="col">Until</th>
            <th scope="col">Status</th>
            <th scope="col">Detail</th>
          </tr>
        </thead>
        {ZONES.map((z) => {
          const nm = zoneName(z.key, mode)
          const unset = open.find((o) => o.zone === z.key)
          const list = unset ? [] : zonePassages(ledger, z.key, win)
          // plan-final S5 (U5 converge-2): under each Sāṛhe Sātī passage, its raw intervals (Saturn's stays in the zone,
          // a retrograde exit and re-entry two of them), so the merged span is read with what it merges.
          const raws = (raw: (typeof list)[number]['raw']) => (z.key === 'sadeSati' ? raw : [])
          const rows = list.reduce((n, p) => n + 1 + raws(p.raw).length, 0)
          return (
            <tbody key={z.key}>
              {list.length === 0 && (
                <tr>
                  <th scope="row" lang={nm.lang}>
                    {nm.text}
                  </th>
                  <td colSpan={4} className="t3">
                    {unset ? (
                      // the reason in visible words after the varies mark, in a keyboard's and a screen reader's reach
                      // (IN-strands §9, review 2)
                      <>
                        <span className="vy" title={`The birth time is unknown, and ${unset.why}.`}>
                          undetermined
                        </span>{' '}
                        <span className="sat-why">({unset.why})</span>
                      </>
                    ) : (
                      'none in these years'
                    )}
                  </td>
                </tr>
              )}
              {list.map(({ span, raw }, k) => {
                const houses = passageHouses(span, raw)
                const st = passageStatus(span, now)
                return [
                  <tr key={k} className={st === 'past' ? 'past' : st === 'running' ? 'cur' : undefined} data-span={`${span.start} ${span.end}`}>
                    {k === 0 ? (
                      <th scope="row" rowSpan={rows} lang={nm.lang}>
                        {nm.text}
                      </th>
                    ) : null}
                    <td className="num">
                      {date(span.start)}
                      {span.openStart && <span className="t3"> or earlier</span>}
                    </td>
                    <td className="num">
                      {date(span.end)}
                      {span.openEnd && <span className="t3"> or later</span>}
                    </td>
                    <td className="stc">
                      {status(st, span.start)}
                    </td>
                    <td className="t3">
                      {z.key === 'sadeSati'
                        ? // Each phase is one unbreakable item; the separator ends the item before the next (as the
                          // Pañcāṅga's spans), so its zero-width space sits between the items, in the cell's own wrapping,
                          // and a narrow cell breaks there (written at the next item's start it was inside the nowrap
                          // item: no break at all, and the table 61.9 px past its panel at 200 % zoom).
                          span.phases.map((p, i, all) => (
                            <span key={i} className="it">
                              {PHASE_WORDS[p.phase]} <span className="num">{date(p.start)}</span>
                              {i < all.length - 1 && <Sep />}
                            </span>
                          ))
                        : houses.length > 0 && (
                            <>
                              {houses.map((h) => num(ordinal(h))).join(', ')} from the {z.key === 'kantaka' ? from : 'Moon'}
                            </>
                          )}
                    </td>
                  </tr>,
                  // Each raw interval its own status, as its passage's (U5 f2 #7: every one read "interval", one
                  // word for four states); what kind of row it is, the 12 px indent and its Detail say.
                  ...raws(raw).map((r, j) => {
                    const st = passageStatus(r, now)
                    return (
                      <tr key={`${k}-${j}`} className={`raw${st === 'past' ? ' past' : ''}`} data-raw={`${r.start} ${r.end}`}>
                        <td className="num">
                          {date(r.start)}
                          {r.openStart && <span className="t3"> or earlier</span>}
                        </td>
                        <td className="num">
                          {date(r.end)}
                          {r.openEnd && <span className="t3"> or later</span>}
                        </td>
                        <td className="stc">
                          {status(st, r.start)}
                        </td>
                        <td className="t3">
                          interval:{' '}
                          {r.sign !== null ? (
                            <>
                              Saturn in <span lang={L}>{signName(r.sign, mode)}</span>
                            </>
                          ) : (
                            'Saturn within the window'
                          )}
                          {r.phase !== null && <>, {PHASE_WORDS[r.phase]}</>}
                        </td>
                      </tr>
                    )
                  }),
                ]
              })}
            </tbody>
          )
        })}
      </table>
    </div>
  )
}

/** Whether the chart inside `ref` drew degrees (ChartView's `data-deg`), followed as it changes; false until drawn. */
function useDrawnDeg(ref: RefObject<HTMLElement | null>): boolean {
  const [deg, setDeg] = useState(false)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const read = (): void => setDeg(el.querySelector('figure.chart')?.getAttribute('data-deg') === '1')
    read()
    const mo = new MutationObserver(read)
    mo.observe(el, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-deg'] })
    return () => mo.disconnect()
  }, [ref])
  return deg
}

/**
 * The drawn edge of the chart inside `ref` (ChartView's `data-s`, the scene's edge), followed as it changes (the panel
 * narrows, the window moves to another screen), or null until it has drawn. U5 q1 #7: the wheel beside the Transit D1
 * writes its retrograde marker in that chart's grammar, which depends on the size class the chart is drawn at.
 */
function useDrawnEdge(ref: RefObject<HTMLElement | null>): number | null {
  const [edge, setEdge] = useState<number | null>(null)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const read = (): void => {
      const v = Number(el.querySelector('figure.chart')?.getAttribute('data-s'))
      setEdge(Number.isFinite(v) && v > 0 ? v : null)
    }
    read()
    const mo = new MutationObserver(read)
    mo.observe(el, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-s'] })
    return () => mo.disconnect()
  }, [ref])
  return edge
}

/** The D1's drawn size (ChartView `size`): its size class decides the markers the legend keys. */
const D1_SIZE = 400

/** Column widths of the gocara table (DESIGN §5 Planet table grammar: fixed layout, the spare width spread pro rata). */
const GT_COLS = ['graha', 'transit', 'nak', 'lagna', 'moon', 'gocara', 'bav', 'sav', 'kakshya', 'rc'] as const

/**
 * The gocara table in the Planet table's grammar (DESIGN §5; Overview's `.ptable`): the header in 500 11/14 text-3 over
 * a `--line` rule, rows in 400 text-2 over `--line-faint` hairlines (none under the last), the graha as its 600
 * abbreviation and its name without the alias, the states as the table's C / R tags. Exported for its unit render
 * (test/ui/instruments/strands.test.ts: the kakṣyā column's Varies mark under an unknown time).
 */
export function GocharaTable({ rows, transit, natal, alts, nodes, compact }: { rows: GocharaViewRow[]; transit: ChartResult; natal: ChartResult; alts: GocharaAlt[] | null; nodes: NodeRule; compact?: boolean }): React.JSX.Element {
  const { display, mode } = useApp()
  // Under an unknown time each fact the birth time decides carries the Varies mark (W14, W16), the rest stand plain: the
  // house from the Lagna where the Lagna varies; the house from the Moon and the verdict where the Moon's sign does (each
  // sign's own, from the shared gocara); the points the engine lists (`ashtakavarga.*`)
  const vLagna = varies(natal, 'lagna')
  const av = natal.unknownTime ? avMarks(natal) : null
  // each Moon sign's condition on the chart's own birth clock, as the Strands lane words it (IN-strands §9)
  const born = useMemo(() => birthClock(natal, display), [natal, display])
  const signWhen = (i: number): string => `the Moon in ${signName(alts![i]!.sign, mode === 'hi' ? 'iast' : mode)} (${moonSignWhen(alts!, i, born)})`
  const avVaries = (cell: boolean): boolean => av !== null && (av.whole || cell)
  const avTitle = (what: string): string => (av?.whole ? avWholeTitle(what, 'sign') : `${what} changes within the birth day (the unknown birth time).`)
  // what a screen reader hears after a marked value: the title's own claim (`may change` for the whole record)
  const avSr = av?.whole ? AV_WHOLE_SR : VARIES_SR
  // The nakṣatra name's own script under the display's name style (IAST in English mode too: model/names).
  const L = nameLangOf(nakshatraNameMode(display))
  const script = display.labels.script === 'hi' ? 'hi' : 'en'
  const angles = angleFmt(display)
  const num = (v: number): string => toNumerals(String(v), display.format.numerals)
  // a title's figures in the display's numerals, its citations as written (display §4.4)
  const cite = (s: string): string => citedNumerals(s, display.format.numerals)
  const fonts = useFontsReady()
  // The abbreviation stop: the widest abbreviation in the table, as drawn (600 12 px; a Devanagari one at 1.1 em),
  // plus 6 px before the name (U5 QA #17).
  const gabW = useMemo(() => {
    void fonts
    const px = script === 'hi' ? 13.2 : 12
    return Math.ceil(Math.max(0, ...rows.map((r) => measureText(pointAbbr(r.body, display), px, 600)))) + 6
  }, [fonts, rows, display, script])
  // the Strands view's companion (IN-strands §2): the graha, its sign and degree, the house from the Moon, the gocara,
  // the BAV and R/C in the 450 px column; under an unknown time the house from each Moon sign and the BAV with its
  // Varies mark, as the full table writes them (§9)
  const has = (c: (typeof GT_COLS)[number]): boolean => !compact || c === 'graha' || c === 'transit' || c === 'moon' || c === 'gocara' || c === 'bav' || c === 'rc'
  // each Moon sign's house from the Moon (`4 or 3`) where the Moon's sign varies over the birth date
  const moonAlts = (r: GocharaViewRow): string | null => (alts ? [...new Set(alts.map((a) => num(a.rows.find((x) => x.body === r.body)!.houseFromMoon)))].join(' or ') : null)
  // the companion's Moon column as wide as its widest cell there (`12 or 11`, 400 12 px, 2 px for the tabular digits,
  // and the cell's 12 px of padding); measured again when the fonts land (the measure's cache is keyed by them)
  const moonW = compact && alts ? Math.ceil(Math.max(0, ...rows.map((r) => measureText(moonAlts(r) ?? '', 12)))) + 2 + 12 : null
  return (
    <div className="gt-wrap">
      <table className={`gt${compact ? ' compact' : ''}`} style={{ '--gab-w': `${gabW}px`, ...(moonW !== null ? { '--moon-w': `${moonW}px` } : {}) } as React.CSSProperties}>
        <colgroup>
          {GT_COLS.filter(has).map((c) => (
            <col key={c} className={`c-${c}`} />
          ))}
        </colgroup>
        <thead>
          <tr>
            <th scope="col">Graha</th>
            <th scope="col" className="n">
              Transit
            </th>
            {has('nak') && (
              <th scope="col">
                <span lang="sa-Latn">Nakṣatra</span>
              </th>
            )}
            {has('lagna') && (
              <th scope="col" className="n" title="House of the transit sign counted from the natal Lagna sign">
                Lagna
              </th>
            )}
            {has('moon') && (
              <th scope="col" className="n" title="House of the transit sign counted from the natal Moon sign (gocara)">
                Moon
              </th>
            )}
            <th scope="col" title={cite(`Favourable house from the Moon (Phaladīpikā 26; Rāhu and Ketu ${nodes === 'asSun' ? 'as the Sun, Phaladīpikā 26.2' : 'as Saturn, no verse located'}, disputed), and the vedha that obstructs it`)}>
              <span lang="sa-Latn">Gocara</span>
            </th>
            {has('bav') && (
              <th scope="col" className="n" title="Natal bhinnāṣṭakavarga points of this graha in the transit sign">
                BAV
              </th>
            )}
            {has('sav') && (
              <th scope="col" className="n" title="Natal sarvāṣṭakavarga of the transit sign">
                SAV
              </th>
            )}
            {has('kakshya') && (
              <th scope="col" title={cite('The 3°45′ kakṣyā the graha transits, its lord, and whether that lord gave this graha a point in the sign (prastāra)')}>
                <span lang="sa-Latn">Kakṣyā</span>
              </th>
            )}
            <th scope="col" title="R retrograde, C combust (the transit chart’s own flags)">
              R/C
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.body} data-body={r.body} data-sign={r.sign} data-bav={r.kakshya.bav ?? undefined}>
              <th scope="row" title={grahaForms(r.body, mode)}>
                <Nm className="gab" mode={script}>
                  {pointAbbr(r.body, display)}
                </Nm>
                {!compact && <Nm className="gname">{shortName(pointName(r.body, mode))}</Nm>}
              </th>
              <td className="n num">
                <span className="sab" title={signName(r.sign, mode)}>
                  {signAbbr(r.sign, display.labels.script)}
                </span>{' '}
                <span className="lon">
                  <Deg value={r.lon - 30 * r.sign} />
                </span>
              </td>
              {has('nak') && (
                <td>
                  <span lang={L}>{nakshatraName(r.nakshatra, display)}</span> <span className="t3 num">{num(r.pada)}</span>
                </td>
              )}
              {has('lagna') && (
                <td className="n num">
                  {vLagna ? (
                    <span className="vy" title="The house from the Lagna changes with the birth time: the Lagna is not fixed over the birth date.">
                      varies
                    </span>
                  ) : (
                    num(r.houseFromLagna)
                  )}
                </td>
              )}
              {has('moon') && (
                <td className="n num">
                  {alts ? (
                    <span className="vy" title={`The house from the Moon changes with the birth time: ${alts.map((a, i) => `${num(a.rows.find((x) => x.body === r.body)!.houseFromMoon)} with ${signWhen(i)}`).join('; ')}.`}>
                      {moonAlts(r)}
                      <SrText>{VARIES_SR}</SrText>
                    </span>
                  ) : (
                    num(r.houseFromMoon)
                  )}
                </td>
              )}
              <td>
                <GocharaCell r={r} nodes={nodes} alts={alts ? alts.map((a, i) => ({ when: signWhen(i), row: a.rows.find((x) => x.body === r.body)! })) : null} />
              </td>
              {has('bav') && (
                <td className="n num">
                  {r.kakshya.bav !== null ? (
                    avVaries(av?.cell('bav', r.body as SevenPlanetId, r.sign) ?? false) ? (
                      <span className="vy" title={avTitle(`${pointName(r.body, 'en')}’s BAV in ${signName(r.sign, 'iast')}`)}>
                        {num(r.kakshya.bav)}
                        <SrText>{avSr}</SrText>
                      </span>
                    ) : (
                      num(r.kakshya.bav)
                    )
                  ) : (
                    <span className="t3" title={`${pointName(r.body, 'en')} has no bhinnāṣṭakavarga of its own`}>
                      —
                    </span>
                  )}
                </td>
              )}
              {has('sav') && (
                <td className="n num">
                  {avVaries(av?.sav(r.sign) ?? false) ? (
                    <span className="vy" title={avTitle(`The SAV of ${signName(r.sign, 'iast')}`)}>
                      {num(r.kakshya.sav)}
                      <SrText>{avSr}</SrText>
                    </span>
                  ) : (
                    num(r.kakshya.sav)
                  )}
                </td>
              )}
              {has('kakshya') && (
                <td>
                  {/* the cell itself (ruling C9: `ashtakavarga.prastara.<P>.<C>.<s>`), never the lord's whole row: a bindu fixed for
                      the whole day stands plain (W8) */}
                  <KakshyaCell r={r} varies={r.kakshya.bindu !== null && avVaries(av?.prastaraCell(r.body as SevenPlanetId, r.kakshya.lord, r.sign) ?? false) ? avTitle(`Whether the kakṣyā lord gave ${pointName(r.body, 'en')} a point in ${signName(r.sign, 'iast')}`) : null} sr={avSr} />
                </td>
              )}
              <td className="rc">
                <StateTags chart={transit} p={r.body} tags={stateOf(r)} script={script} angles={angles} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

/** The R / C column's tags (Overview's State column order: R, then C), from the row's own flags. */
function stateOf(r: GocharaViewRow): StateTag[] {
  return [...(r.retro ? [{ key: 'R' } as const] : []), ...(r.combust ? [{ key: 'C' } as const] : [])]
}

type NodeRule = TransitSettings['gochara']['nodes']

/**
 * The rule a row's favourable houses come from (U5 QA3 #12): Phaladīpikā 26 for the seven grahas; for Rāhu and Ketu
 * the node rule in force, named, since the sources disagree (transits §5.2, `transits.gochara.nodes`): as the Sun
 * (3, 6, 10, 11; Phaladīpikā 26.2, the default) or as Saturn (3, 6, 11; no verse located).
 */
export function gocharaSource(p: PlanetId, nodes: NodeRule): string {
  if (p !== 'Ra' && p !== 'Ke') return 'Phaladīpikā 26'
  return nodes === 'asSun' ? 'nodes as the Sun: houses 3, 6, 10, 11, Phaladīpikā 26.2; disputed' : 'nodes as Saturn: houses 3, 6, 11, no verse located; disputed'
}

/**
 * The gocara verdict: favourable, vedha by …, or "not favourable". On the Rāhu and Ketu rows the Disputed tag follows
 * the verdict (U5 cf2 #11): what the sources dispute is the rule that gives the nodes their favourable houses, not the
 * nodes' places, so the badge marks the verdict, never the graha's name; its title names the rule in force and the
 * other reading. Under an unknown time whose Moon changes sign over the birth date (`alts`, each sign's row from the
 * shared gocara), a verdict the same under every sign stands plain, its title naming each sign's house; one that differs
 * is `varies` in the Varies mark (W14, W16), its title and the words a screen reader hears naming each sign's verdict.
 */
function GocharaCell({ r, nodes, alts }: { r: GocharaViewRow; nodes: NodeRule; alts: { when: string; row: GocharaRow }[] | null }): React.JSX.Element {
  const { display } = useApp()
  // the rule's houses in the display's numerals, its verse as written (display §4.4)
  const cite = (s: string): string => citedNumerals(s, display.format.numerals)
  const src = cite(gocharaSource(r.body, nodes))
  const n = (v: number): string => toNumerals(String(v), display.format.numerals)
  const disputed =
    r.body === 'Ra' || r.body === 'Ke' ? (
      <span className="tag gdisp" title={cite(nodeRuleTitle(nodes))}>
        Disputed
      </span>
    ) : null
  const verdictWords = (x: GocharaRow): string => (!x.favourable ? 'not favourable' : x.obstructed ? `vedha by ${x.vedhaBy.map((p: PlanetId) => pointAbbr(p, display)).join(' ')}` : 'favourable')
  if (alts && new Set(alts.map((a) => verdictKey(a.row))).size > 1) {
    const each = alts.map((a) => `${verdictWords(a.row)} with ${a.when}, house ${n(a.row.houseFromMoon)} from the Moon`).join('; ')
    return (
      <>
        <span className="vy" title={`The verdict changes with the birth time (${src}): ${each}.`}>
          varies<span className="visually-hidden">: {each}</span>
        </span>
        {disputed}
      </>
    )
  }
  // the verdict holds under every Moon sign: the first sign's row stands for them all, its houses named per sign
  const row = alts ? { ...r, ...alts[0]!.row } : r
  const houses = alts ? alts.map((a) => `house ${n(a.row.houseFromMoon)} from the Moon with ${a.when}`).join(', ') : `house ${n(r.houseFromMoon)} from the Moon`
  const vh = !alts && r.vedhaHouse ? n(r.vedhaHouse) : ''
  const verdict = !row.favourable ? (
    <span className="t3" title={`Not among this graha’s favourable houses (${src}): ${houses}`}>
      not favourable
    </span>
  ) : row.obstructed ? (
    <span title={`Favourable (${src}), obstructed${vh ? ` from house ${vh}` : ''}: ${houses}`}>
      <span className="tag caution">vedha</span> <span className="t3">by</span> {row.vedhaBy.map((p: PlanetId) => pointAbbr(p, display)).join(' ')}
    </span>
  ) : (
    <span className="tag" title={`Favourable (${src}): ${houses}${vh ? `; vedha house ${vh} is clear` : ''}`}>
      favourable
    </span>
  )
  return (
    <>
      {verdict}
      {disputed}
    </>
  )
}

/**
 * Whether a kakṣyā lord gave the graha a point, marked as the Aṣṭakavarga view's prastāra marks it
 * (`display.av.pointGlyph`, display §8.4; cohesion review 1): `digit`, a small cell holding 1 on the prastāra's ink,
 * or empty and outlined; `rekha-bindu`, the tradition's stroke (rekhā) for a point and dot (bindu) for none.
 */
function PointMark({ on }: { on: boolean }): React.JSX.Element {
  const { display } = useApp()
  if (display.av.pointGlyph === 'digit')
    return (
      <span className={`pmark pdigit${on ? ' on' : ''}`} role="img" aria-label={on ? 'a point' : 'no point'}>
        {on ? toNumerals('1', display.format.numerals) : ''}
      </span>
    )
  return on ? (
    <svg className="pmark" width="4" height="12" viewBox="0 0 4 12" role="img" aria-label="a point (rekhā)">
      <line x1="2" y1="1" x2="2" y2="11" className="rekha" />
    </svg>
  ) : (
    <svg className="pmark" width="5" height="5" viewBox="0 0 5 5" role="img" aria-label="no point (bindu)">
      <circle cx="2.5" cy="2.5" r="2.5" className="bindu" />
    </svg>
  )
}

/** The Gocara title's key to the Kakṣyā column's marks: the marks the cells draw, then what they mean. */
function PointKey(): React.JSX.Element {
  const { display } = useApp()
  return (
    <span className="bkey">
      <PointMark on /> / <PointMark on={false} />: the <span lang="sa-Latn">kakṣyā</span> lord gave / withheld a point
      {display.av.pointGlyph === 'rekha-bindu' ? (
        <>
          {' '}
          (<span lang="sa-Latn">rekhā</span> / <span lang="sa-Latn">bindu</span>)
        </>
      ) : (
        <>
          {' '}
          (<span lang="sa-Latn">rekhā</span>)
        </>
      )}
    </span>
  )
}

/**
 * A row's kakṣyā; `varies` (a title) where the engine lists its lord's prastāra row under an unknown time (the Varies
 * mark), `sr` the words a screen reader hears after it.
 */
function KakshyaCell({ r, varies: vt, sr }: { r: GocharaViewRow; varies: string | null; sr: string }): React.JSX.Element {
  const { display } = useApp()
  const k = r.kakshya
  const lagna = k.lord === 'As'
  // an English sentence names the lord in English (IN-strands §9: never a Devanagari run inside an English title)
  const lordName = lagna ? 'the Lagna' : pointEnglish(k.lord)
  const num = (v: number | string): string => toNumerals(String(v), display.format.numerals)
  const range = num(`${degMin(k.index * 3.75)}–${degMin((k.index + 1) * 3.75)}`)
  return (
    <span title={`Kakṣyā ${num(k.index + 1)} of ${num(8)} (${range} of the sign), lord ${lordName}${k.bindu === null ? '' : k.bindu ? ': gave a point' : ': gave no point'}`}>
      <span className="num">{num(k.index + 1)}</span> <b className={lagna ? 'as' : undefined}>{pointAbbr(k.lord, display)}</b>
      {k.bindu !== null &&
        (vt !== null ? (
          <span className="vy" title={vt}>
            <PointMark on={k.bindu > 0} />
            <SrText>{sr}</SrText>
          </span>
        ) : (
          <PointMark on={k.bindu > 0} />
        ))}
    </span>
  )
}

/**
 * The natal SAV of each sign with the transiting grahas, and the total, in the Numerals setting's digits, its name
 * too (display §4.4). Exported for its unit render (test/ui/transitsSav.test.ts).
 */
export function SavStrip({ cells, natal }: { cells: ReturnType<typeof savStrip>; natal: ChartResult }): React.JSX.Element {
  const { display, mode } = useApp()
  const total = cells.reduce((a, c) => a + c.sav, 0)
  const num = (v: number): string => toNumerals(String(v), display.format.numerals)
  // under an unknown time a sign's SAV the engine lists (`ashtakavarga.sav.<s>`, or the whole record) carries the
  // shared Varies mark (W16), as the gocara table's SAV cells do; the total (337) is the same at every birth time
  const av = natal.unknownTime ? avMarks(natal) : null
  const vary = (s: number): boolean => av !== null && (av.whole || av.sav(s))
  const why = (s: number): string => (av?.whole ? avWholeTitle(`The SAV of ${signName(s, 'iast')}`, 'sign') : `The SAV of ${signName(s, 'iast')} changes within the birth day (the unknown birth time).`)
  // a marked cell's own title says what its mark's title says: `may change` only where the engine judges the whole
  // record, `varies` where it lists the sign (the screen reader's words, as the gocara table's)
  const sr = av?.whole ? AV_WHOLE_SR : VARIES_SR
  const anyVary = cells.some((c) => vary(c.sign))
  return (
    <div className="sav" role="table" aria-label={`Natal SAV by sign, total ${num(total)}, with the transiting grahas${anyVary ? '; the dotted values change with the birth time' : ''}`}>
      <div role="row" className="sav-r">
        {cells.map((c) => (
          <div role="cell" key={c.sign} className="sav-c" title={`${signName(c.sign, mode)}: SAV ${num(c.sav)}${vary(c.sign) ? sr : ''}${c.bodies.length ? `; transiting ${c.bodies.map((p) => pointName(p, mode)).join(', ')}` : ''}`}>
            <span className="s">{signAbbr(c.sign, display.labels.script)}</span>
            <b className="v num" data-sav={c.sav} data-varies={vary(c.sign) ? 1 : undefined}>
              {vary(c.sign) ? (
                <span className="vy" title={why(c.sign)}>
                  {num(c.sav)}
                  <SrText>{sr}</SrText>
                </span>
              ) : (
                num(c.sav)
              )}
            </b>
            <span className="g">{c.bodies.map((p) => `t${pointAbbr(p, display)}`).join(' ')}</span>
          </div>
        ))}
        <div role="cell" className="sav-c tot">
          <span className="s">Total</span>
          <b className="v num">{num(total)}</b>
          <span className="g" />
        </div>
      </div>
    </div>
  )
}
