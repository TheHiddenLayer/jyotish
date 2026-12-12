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
import { useCallback, useId, useLayoutEffect, useMemo, useRef, useState, type RefObject } from 'react'
import { JD_UT_MAX, JD_UT_MIN } from '@shared/constants'
import { formatClock, formatCountdown, toNumerals, zoneOffsetMs } from '@shared/format'
import { PLANET_IDS, type ChartInput, type ChartResult, type DisplaySettings, type Place, type PlanetId, type TransitLedger, type TransitSettings } from '@shared/types'
import { errorDetail, unwrap } from '../api'
import { ChartView } from '../components/ChartView'
import { ErrorWell, Sep, longCivilDate } from '../components/DayParts'
import { useWidth } from '../components/DayScroll'
import { Icon } from '../components/Icon'
import { ChartLegend } from '../components/chartSymbols'
import { NakshatraWheel, wheelCaption } from '../components/NakshatraWheel'
import { PlaceSearch } from '../components/PlaceSearch'
import { StateTags } from '../components/PlanetTable'
import { angleFmt, shortName, type StateTag } from '../components/planetFacts'
import { Badge, Deg, Nm } from '../components/ui'
import { degMin, hasIastMark } from '../model/format'
import { gocharaRows, nodeRuleTitle, savStrip, type GocharaViewRow } from '../model/gochara'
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
import { useApp, useNow } from '../state'
import { KeyCap, PanelTitle, PlaceSource, useViewKeys, usePlaceFieldKey } from './Panchanga'

/** The transit chart's input: the instant as UTC wall time at the observer place (fixed offset 0, no zone rules). */
export function transitInput(place: Place, jdUt: number): ChartInput {
  const d = new Date(jdToMs(jdUt))
  return {
    name: 'Transit',
    dateTime: {
      year: d.getUTCFullYear(),
      month: d.getUTCMonth() + 1,
      day: d.getUTCDate(),
      hour: d.getUTCHours(),
      minute: d.getUTCMinutes(),
      second: d.getUTCSeconds(),
    },
    place: {
      name: place.name,
      lat: place.lat,
      lon: place.lon,
      elevation: place.elevation,
      tz: place.tz,
    },
    timeMode: 'fixedOffset',
    fixedOffsetMinutes: 0,
    offsetChoice: null,
  }
}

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

/** An instant the bundled ephemeris covers (astro-core §1.3.1). */
const inRange = (jd: number): boolean => jd >= JD_UT_MIN && jd <= JD_UT_MAX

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

export function Transits({ chart, idPrefix = 'tr' }: { chart: ChartResult; sub?: string; onSub?: (s: string) => void; idPrefix?: string }): React.JSX.Element {
  const { api, display, mode, announce } = useApp()
  const now = useNow()
  const [at, setAt] = useState<number | null>(null) // null: follow now
  const [picked, setPicked] = useState<Place | null>(null)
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
      const next = jd + days
      if (!inRange(next)) {
        announce(DATE_RANGE_MESSAGE)
        return
      }
      setAt(next)
      setDraft(null)
      announce(`Transits at ${longCivilDate(civilDate(next, zone), display.format.numerals)}`)
    },
    [jd, announce, zone, display.format.numerals],
  )
  const toNow = useCallback(() => {
    setAt(null)
    setDraft(null)
    announce('Transits now')
  }, [announce])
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
  const draftProblem = draft === null ? null : parsed === null ? 'Write the date and time as YYYY-MM-DD HH:MM.' : inRange(parsed) ? null : DATE_RANGE_MESSAGE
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
  const sav = useMemo(() => savStrip(chart, transit, display.labels.order), [chart, transit, display.labels.order])
  const w = wallParts(jd, zone)
  const clock = formatClock(w, {
    clock: display.format.clock,
    numerals: display.format.numerals,
  })
  const L = langOf(mode)
  const vLagna = varies(chart, 'lagna')
  const vMoon = varies(chart, 'bodies.Mo.sign')
  const vBindus = varies(chart, 'ashtakavarga')

  return (
    <div className="view-transits tr-root" ref={rootRef}>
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
              title={draftProblem ?? undefined}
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

      {swr.error && (
        <ErrorWell onRetry={swr.retry}>
          The transit chart for {wallText(jd, zone)} {zoneName} could not be computed ({swr.error}). Try again, or choose another date, time or place.
        </ErrorWell>
      )}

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
          badge={vLagna || vMoon || vBindus ? <VariesTag what={[vLagna && 'the houses from the Lagna', vMoon && 'the houses from the Moon', vBindus && 'the points'].filter((x): x is string => !!x)} /> : undefined}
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
        {transit ? <GocharaTable rows={rows} transit={transit} nodes={chart.settings.transits.gochara.nodes} /> : !failed && <p className="t3">Computing the transit chart…</p>}
        <AsSaturnNote nodes={chart.settings.transits.gochara.nodes} />
        <SavStrip cells={sav} />
      </section>

      <SaturnPanel chart={chart} now={now} at={at} uid={uid} idPrefix={idPrefix} />
      <LedgerEvents chart={chart} jd={jd} zone={zone} zoneLabel={zoneName} uid={uid} idPrefix={idPrefix} />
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
 * Śani: Saturn's periods from birth to 80 years (transits §4: Sāḍe Sātī with its phases, Aṣṭama, Kaṇṭaka, Ḍhaiyā),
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
          <SaturnTimeline ledger={shown.saturn} win={win} now={now} at={at} mode={mode} display={display} zone={zone} />
          <SaturnList ledger={shown.saturn} win={win} now={now} mode={mode} display={display} zone={zone} />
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
                <option key={b} value={b} lang={nameLangOf(mode) ?? (hasIastMark(nm) ? 'sa-Latn' : undefined)} title={grahaTitle(b, mode)}>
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
                  <th scope="row" title={grahaTitle(e.body, mode)}>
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
  win,
  now,
  at,
  mode,
  display,
  zone,
}: {
  ledger: TransitLedger['saturn']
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
          passages: zonePassages(ledger, z.key, win),
        }
      }),
      yearStart: yearStartJd,
      yearOf: (jd) => new Date(jdToMs(jd)).getUTCFullYear(),
      yearLabel: (y) => toNumerals(String(y), display.format.numerals),
      // Each text measured as drawn: a bar's figure in the display numerals.
      measure: (t, px, w) => measureText(toNumerals(t, display.format.numerals), px, w),
    })
  }, [fonts, width, win, now, nowLabel, at, atLabel, ledger, mode, display.format.numerals])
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
    `${b.phase ? `${PHASE_WORDS[b.phase]} (phase ${b.phase})` : b.house !== null ? `${ordinal(b.house)} from the ${key === 'kantaka' && ledger.kantaka.reference === 'lagna' ? 'Lagna' : 'Moon'}` : ''}${b.cur ? ', running' : b.past ? ', past' : ''}`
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

/**
 * The dates (secondary to the timeline): each zone's passages in the window, each from its first entry to its last exit
 * (the merged span, transits §4.2), with Sāḍe Sātī's phases by their first entry (§4.3) or the house Saturn holds. A
 * passage cut by the ephemeris's range says "or earlier" / "or later". Status in the Daśā tree's grammar (I4: past is a
 * fade plus the word): `past` with the row's dates faded, `running`, or the countdown to its first entry (`in 1y 2m`,
 * the shared `formatCountdown` with `yearsMonths`, its exact figure in the title).
 */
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

function SaturnList({ ledger, win, now, mode, display, zone }: { ledger: TransitLedger['saturn']; win: { start: number; end: number }; now: number; mode: LabelMode; display: DisplaySettings; zone: ZoneSpec }): React.JSX.Element {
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
          const list = zonePassages(ledger, z.key, win)
          // plan-final S5 (U5 converge-2): under each Sāḍe Sātī passage, its raw intervals (Saturn's stays in the zone,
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
                    none in these years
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

/**
 * The drawn edge of the chart inside `ref` (ChartView's `data-s`, the scene's edge), followed as it changes (the panel
 * narrows, the window moves to another screen), or null until it has drawn. U5 q1 #7: the wheel beside the Transit D1
 * writes its retrograde marker in that chart's grammar, which depends on the size class the chart is drawn at.
 */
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

/** The graha cell's title: the full name where the cell shortens it, and the English outside English mode. */
function grahaTitle(p: PlanetId, mode: LabelMode): string | undefined {
  const full = pointName(p, mode)
  const parts = [full !== shortName(full) ? full : null, mode === 'en' ? null : pointEnglish(p)].filter((x): x is string => !!x)
  return parts.length ? parts.join(' · ') : undefined
}

/**
 * The gocara table in the Planet table's grammar (DESIGN §5; Overview's `.ptable`): the header in 500 11/14 text-3 over
 * a `--line` rule, rows in 400 text-2 over `--line-faint` hairlines (none under the last), the graha as its 600
 * abbreviation and its name without the alias, the states as the table's C / R tags.
 */
function GocharaTable({ rows, transit, nodes }: { rows: GocharaViewRow[]; transit: ChartResult; nodes: NodeRule }): React.JSX.Element {
  const { display, mode } = useApp()
  // The nakṣatra name's own script under the display's name style (IAST in English mode too: model/names).
  const L = nameLangOf(nakshatraNameMode(display))
  const script = display.labels.script === 'hi' ? 'hi' : 'en'
  const angles = angleFmt(display)
  const num = (v: number): string => toNumerals(String(v), display.format.numerals)
  const fonts = useFontsReady()
  // The abbreviation stop: the widest abbreviation in the table, as drawn (600 12 px; a Devanagari one at 1.1 em),
  // plus 6 px before the name (U5 QA #17).
  const gabW = useMemo(() => {
    void fonts
    const px = script === 'hi' ? 13.2 : 12
    return Math.ceil(Math.max(0, ...rows.map((r) => measureText(pointAbbr(r.body, display), px, 600)))) + 6
  }, [fonts, rows, display, script])
  return (
    <div className="gt-wrap">
      <table className="gt" style={{ '--gab-w': `${gabW}px` } as React.CSSProperties}>
        <colgroup>
          {GT_COLS.map((c) => (
            <col key={c} className={`c-${c}`} />
          ))}
        </colgroup>
        <thead>
          <tr>
            <th scope="col">Graha</th>
            <th scope="col" className="n">
              Transit
            </th>
            <th scope="col">
              <span lang="sa-Latn">Nakṣatra</span>
            </th>
            <th scope="col" className="n" title="House of the transit sign counted from the natal Lagna sign">
              Lagna
            </th>
            <th scope="col" className="n" title="House of the transit sign counted from the natal Moon sign (gocara)">
              Moon
            </th>
            <th scope="col" title={`Favourable house from the Moon (Phaladīpikā 26; Rāhu and Ketu ${nodes === 'asSun' ? 'as the Sun, 26.2' : 'as Saturn, no verse located'}, disputed), and the vedha that obstructs it`}>
              <span lang="sa-Latn">Gocara</span>
            </th>
            <th scope="col" className="n" title="Natal bhinnāṣṭakavarga points of this graha in the transit sign">
              BAV
            </th>
            <th scope="col" className="n" title="Natal sarvāṣṭakavarga of the transit sign">
              SAV
            </th>
            <th scope="col" title="The 3°45′ kakṣyā the graha transits, its lord, and whether that lord gave this graha a point in the sign (prastāra)">
              <span lang="sa-Latn">Kakṣyā</span>
            </th>
            <th scope="col" title="R retrograde, C combust (the transit chart’s own flags)">
              R/C
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.body} data-body={r.body}>
              <th scope="row" title={grahaTitle(r.body, mode)}>
                <Nm className="gab" mode={script}>
                  {pointAbbr(r.body, display)}
                </Nm>
                <Nm className="gname">{shortName(pointName(r.body, mode))}</Nm>
              </th>
              <td className="n num">
                <span className="sab" title={signName(r.sign, mode)}>
                  {signAbbr(r.sign, display.labels.script)}
                </span>{' '}
                <span className="lon">
                  <Deg value={r.lon - 30 * r.sign} />
                </span>
              </td>
              <td>
                <span lang={L}>{nakshatraName(r.nakshatra, display)}</span> <span className="t3 num">{num(r.pada)}</span>
              </td>
              <td className="n num">{num(r.houseFromLagna)}</td>
              <td className="n num">{num(r.houseFromMoon)}</td>
              <td>
                <GocharaCell r={r} nodes={nodes} />
              </td>
              <td className="n num">
                {r.kakshya.bav !== null ? (
                  num(r.kakshya.bav)
                ) : (
                  <span className="t3" title={`${pointName(r.body, 'en')} has no bhinnāṣṭakavarga of its own`}>
                    —
                  </span>
                )}
              </td>
              <td className="n num">{num(r.kakshya.sav)}</td>
              <td>
                <KakshyaCell r={r} />
              </td>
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
 * other reading.
 */
function GocharaCell({ r, nodes }: { r: GocharaViewRow; nodes: NodeRule }): React.JSX.Element {
  const { display } = useApp()
  const src = gocharaSource(r.body, nodes)
  const h = toNumerals(String(r.houseFromMoon), display.format.numerals)
  const vh = r.vedhaHouse ? toNumerals(String(r.vedhaHouse), display.format.numerals) : ''
  const verdict = !r.favourable ? (
    <span className="t3" title={`House ${h} from the Moon is not among this graha’s favourable houses (${src})`}>
      not favourable
    </span>
  ) : r.obstructed ? (
    <span title={`Favourable in house ${h} from the Moon (${src}), obstructed from house ${vh}`}>
      <span className="tag caution">vedha</span> <span className="t3">by</span> {r.vedhaBy.map((p: PlanetId) => pointAbbr(p, display)).join(' ')}
    </span>
  ) : (
    <span className="tag" title={`Favourable in house ${h} from the Moon (${src})${vh ? `; vedha house ${vh} is clear` : ''}`}>
      favourable
    </span>
  )
  if (r.body !== 'Ra' && r.body !== 'Ke') return verdict
  return (
    <>
      {verdict}
      <span className="tag gdisp" title={nodeRuleTitle(nodes)}>
        Disputed
      </span>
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

function KakshyaCell({ r }: { r: GocharaViewRow }): React.JSX.Element {
  const { display, mode } = useApp()
  const k = r.kakshya
  const lagna = k.lord === 'As'
  const lordName = lagna ? 'the Lagna' : pointName(k.lord, mode)
  const num = (v: number | string): string => toNumerals(String(v), display.format.numerals)
  const range = num(`${degMin(k.index * 3.75)}–${degMin((k.index + 1) * 3.75)}`)
  return (
    <span title={`Kakṣyā ${num(k.index + 1)} of ${num(8)} (${range} of the sign), lord ${lordName}${k.bindu === null ? '' : k.bindu ? ': gave a point' : ': gave no point'}`}>
      <span className="num">{num(k.index + 1)}</span> <b className={lagna ? 'as' : undefined}>{pointAbbr(k.lord, display)}</b>
      {k.bindu !== null && <PointMark on={k.bindu > 0} />}
    </span>
  )
}

function SavStrip({ cells }: { cells: ReturnType<typeof savStrip> }): React.JSX.Element {
  const { display, mode } = useApp()
  const total = cells.reduce((a, c) => a + c.sav, 0)
  const num = (v: number): string => toNumerals(String(v), display.format.numerals)
  return (
    <div className="sav" role="table" aria-label={`Natal SAV by sign, total ${total}, with the transiting grahas`}>
      <div role="row" className="sav-r">
        {cells.map((c) => (
          <div role="cell" key={c.sign} className="sav-c" title={`${signName(c.sign, mode)}: SAV ${num(c.sav)}${c.bodies.length ? `; transiting ${c.bodies.map((p) => pointName(p, mode)).join(', ')}` : ''}`}>
            <span className="s">{signAbbr(c.sign, display.labels.script)}</span>
            <b className="v num" data-sav={c.sav}>
              {num(c.sav)}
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
