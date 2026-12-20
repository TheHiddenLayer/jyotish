/**
 * Pañcāṅga for any date and place (plan-redesign §3.4; DESIGN §5 Today grammar; panchanga §16; docs/spec/redesign/
 * U5.md §3). The control row carries the day stepper (`,` / `.`, ⇧ ×7), the date field (`g`; `#pv-date`), Today
 * (`n`) and the place (home place, else the birth place; "Set as home"); DESIGN §5 gives the view bar no right side
 * for this section. The head names the day in display type with its vāra line and the clock; the record's warnings
 * sit under it (D22: cautions inline, notes behind "ⓘ n"). Below: the day scroll with a Horā lane, the five limbs
 * (tithi, vāra, nakṣatra, yoga, karaṇa) with the day's kṣaya and vṛddhi flags, Sun and Moon, the kālas and
 * muhūrtas, the calendar, the choghaḍiyā and the 24 horās.
 *
 * Every value is the engine's day record (D24): the view looks up the element holding now (when the day holds it)
 * and formats. Date and place survive view switches (Activity) and the session, per chart tab (sessionStorage
 * `jyotish.ui.panchanga.v1.<tab>`: never across tabs, R-Q). While the next day computes, the last one stays at 60 % with "Updating…" after 150 ms;
 * a day that fails shows the error alone, never the previous day's values under the new date.
 */
import { Fragment, useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react'
import { SUNRISE_DEFINITION_LABELS } from '@shared/constants'
import type { ChartResult, Place, YearInfo } from '@shared/types'
import { unwrap } from '../api'
import { ChoghadiyaStrip, HoraStrip, horaNoteText, horaStripShown } from '../components/Choghadiya'
import {
  At,
  AtSpan,
  ChoghadiyaNow,
  DayFlagLine,
  DayInfoNotes,
  DayKalas,
  DayLimbs,
  DayShiftNote,
  DayWarnings,
  ErrorWell,
  HalfLength,
  KshayaMonthTag,
  Ltag,
  QualWord,
  Sep,
  ThenWord,
  TimeWord,
  VaraLine,
  dayCtx,
  dayNotes,
  fig,
  type LimbCell,
  type LimbMarks,
  type RingLimb,
  longCivilDate,
  moonSignAt,
  unverifiedAt,
  withChartInstant,
  type DayCtx,
} from '../components/DayParts'
import { DayScroll } from '../components/DayScroll'
import { Icon } from '../components/Icon'
import { PlaceSearch, placeLabel } from '../components/PlaceSearch'
import { homePlaceOf, useTodaySource } from '../components/TodayPanel'
import { Badge, LatLon } from '../components/ui'
import { ayanamsaName, placeText } from '../model/format'
import { settingPointer } from '../model/gochara'
import { langOf as nameLangOf, masaLabel, nakshatraName, nakshatraNameMode, sanskritMode, signName } from '../model/names'
import { SAMVATSARA_NORTH_RULE, SAMVATSARA_SOUTH_RULE } from '../components/PanchangaBlock'
import { eraName, samvatsaraName } from '../components/planetFacts'
import { DATE_RANGE_MESSAGE, inSupportedRange } from '../model/parseInput'
import {
  ADHIKA_TITLE,
  ADHIKA_WORD,
  ERA_WORDS,
  REGION_WORDS,
  RITU_SYSTEM_TRI,
  SANKRANTI_WORD,
  SUNRISE_FULL,
  ayanaName,
  ayanaSystemWords,
  clockSunriseOf,
  connectivesOf,
  dateSunriseOf,
  dayHolds,
  dayNoteText,
  halvesNote,
  langOf,
  pakshaName,
  qual,
  rituName,
  termLang,
} from '../model/panchangaDay'
import { useDelayed, useSwr } from '../model/swr'
import { civilDate, dayPanchangaZone, formatOffset, shiftCivilDate, type ZoneSpec } from '../model/time'
import { useApp, useNow } from '../state'
import { setInstant, tabIdOf, useInstrumentView, useTabBus, type Instant } from '../instruments/kit/bus'
import { ORRERY_ID, isYearScope } from '../instruments/orrery/data'
import { orrFold } from '../instruments/orrery/geometry'
import { publishOrreryCells, publishOrreryInspector, publishOrrerySelected } from '../instruments/orrery/inspector'
import { Orrery, type OrrLink } from '../instruments/orrery/Orrery'
import type { Ring } from '../instruments/orrery/model'
import { alignInto, heldWords, inRangeNearest, orrNames, sameClockDaysOn } from '../instruments/orrery/names'
import type { MonthRef } from '../instruments/orrery/year'
import { YearTable } from '../instruments/orrery/YearTable'

const STORE = 'jyotish.ui.panchanga.v1'
const UTC_ZONE: ZoneSpec = { kind: 'fixed', offsetMinutes: 0, label: 'UTC' }

interface Stored {
  date: string
  /** A place the user picked here (absent: the home place, else the birth place). */
  place: Place | null
  /** The date is "today" and follows the clock (Today, or the view opened on today). */
  follow: boolean
}

/** The tab's stored state (`<STORE>.<tab>`): it never crosses chart tabs, and a new tab opens at the defaults (R-Q). */
const storeKey = (tab: string): string => `${STORE}.${tab}`

function readStored(key: string): Stored | null {
  try {
    const raw = sessionStorage.getItem(key)
    if (!raw) return null
    const v = JSON.parse(raw) as Partial<Stored>
    if (typeof v.date !== 'string' || shiftCivilDate(v.date, 0) === null) return null
    const p = v.place
    const place =
      p && typeof p.name === 'string' && typeof p.lat === 'number' && typeof p.lon === 'number' && typeof p.tz === 'string'
        ? {
            name: p.name,
            lat: p.lat,
            lon: p.lon,
            elevation: typeof p.elevation === 'number' ? p.elevation : 0,
            tz: p.tz,
            ...(typeof p.countryCode === 'string' ? { countryCode: p.countryCode } : {}),
            ...(typeof p.admin1 === 'string' ? { admin1: p.admin1 } : {}),
          }
        : null
    return { date: v.date, place, follow: v.follow === true }
  } catch {
    return null
  }
}

/** "YYYY-MM-DD" inside the supported range (astro-core §1.3: 1800-02-01 .. 2399-11-30). */
export function civilInRange(date: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date)
  return !!m && inSupportedRange({ year: Number(m[1]), month: Number(m[2]), day: Number(m[3]) })
}

/** Days from civil date a to b ("YYYY-MM-DD", proleptic Gregorian). */
function civilDays(a: string, b: string): number {
  const ms = (d: string): number => Date.UTC(Number(d.slice(0, 4)), Number(d.slice(5, 7)) - 1, Number(d.slice(8, 10)))
  return Math.round((ms(b) - ms(a)) / 86_400_000)
}

/** Ring → the day scroll's lane (T-LINK: the segment a dial cell or a limb row names). */
const LANE_OF: Readonly<Partial<Record<Ring, { lane: string; list: 'tithi' | 'nakshatra' | 'yoga' | 'karana' }>>> = {
  tithi: { lane: 'Tithi', list: 'tithi' },
  nakshatra: { lane: 'Nakṣatra', list: 'nakshatra' },
  yoga: { lane: 'Yoga', list: 'yoga' },
  karana: { lane: 'Karaṇa', list: 'karana' },
}
/** The Orrery's card at its full height: the 480 dial, the readout's five lines, the legend and the card's chrome. */
const ORR_CARD_H = 683
/** The card's chrome: its body is the card less this (InstrumentCard). */
const ORR_CHROME = 76

function isTyping(el: Element | null): boolean {
  if (!el) return false
  const t = el.tagName
  if (t === 'TEXTAREA' || t === 'SELECT' || (el as HTMLElement).isContentEditable) return true
  return t === 'INPUT' && !['checkbox', 'radio', 'button', 'submit', 'range', 'color'].includes((el as HTMLInputElement).type)
}

/**
 * A view's single-key shortcuts (plan-redesign keyboard map; U4's rule for its non-arrow keys): no modifier but Shift,
 * single-key shortcuts on, the view showing (not hidden by Activity or under `inert`), no modal open, not typing, and
 * focus not in a widget that reads letters or punctuation (a dialog, a list box, a menu, a combo box). The view-bar tab
 * list, a radio group, the inspector and the time bar own only their arrow keys, and these views bind none, so `,` `.`
 * `n` `g` work there too: click "Pañcāṅga" in the view bar, then press `.`. `onKey` gets the physical key (`e.code`)
 * and Shift, and returns whether it acted.
 */
export function useViewKeys(rootRef: RefObject<HTMLElement | null>, onKey: (code: string, shift: boolean) => boolean): void {
  const { display } = useApp()
  const singleKeys = display.ui.singleKeyShortcuts
  const ref = useRef(onKey)
  useEffect(() => {
    ref.current = onKey
  })
  useEffect(() => {
    if (!singleKeys) return
    const h = (e: KeyboardEvent): void => {
      if (e.defaultPrevented || e.isComposing || e.metaKey || e.ctrlKey || e.altKey) return
      const root = rootRef.current
      if (!root || !root.getClientRects().length || root.closest('[inert]')) return
      if (document.querySelector('[role="dialog"][aria-modal="true"]')) return
      const a = document.activeElement
      if (isTyping(a) || a?.closest('[role="dialog"], [role="listbox"], [role="menu"], [role="combobox"]')) return
      if (ref.current(e.code, e.shiftKey)) e.preventDefault()
    }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [singleKeys, rootRef])
}

/** A keycap button (24 × 24 hit area, the U4 Daśā grammar). */
export function KeyCap(props: { icon: 'arrowl' | 'arrowr'; label: string; keys?: string; onClick: () => void }): React.JSX.Element {
  return (
    <button type="button" className={`kcap-btn ${props.icon === 'arrowl' ? 'l' : 'r'}`} aria-label={props.label} aria-keyshortcuts={props.keys} title={props.label} onClick={props.onClick}>
      <kbd className="kc-ico" aria-hidden="true">
        <Icon name={props.icon} size={10} />
      </kbd>
    </button>
  )
}

const spotKey = (p: Pick<Place, 'lat' | 'lon' | 'tz'> | null | undefined): string => (p ? `${p.lat},${p.lon},${p.tz}` : '')

/** The same spot on the Earth in the same zone (a home place stores no admin area or country). */
export function samePlace(a: Pick<Place, 'lat' | 'lon' | 'tz'> | null | undefined, b: Pick<Place, 'lat' | 'lon' | 'tz'> | null | undefined): boolean {
  return !!a && !!b && spotKey(a) === spotKey(b)
}

/**
 * The key of a place field (`PlaceSearch` takes its text from `value` when it mounts). It changes only when the place
 * changes from outside the field (a reset, another home place, another chart), so a pick made in the field keeps the
 * field mounted and the keyboard focus in it. Call `picking` with the place the field is about to report.
 */
export function usePlaceFieldKey(place: Place | null): { fieldKey: number; picking: (p: Place) => void } {
  const k = spotKey(place)
  const [s, setS] = useState<{ k: string; gen: number; picked: string | null }>({ k, gen: 0, picked: null })
  let cur = s
  if (s.k !== k) {
    cur = { k, gen: s.picked === k ? s.gen : s.gen + 1, picked: null }
    setS(cur)
  }
  const picking = useCallback((p: Place) => setS((x) => ({ ...x, picked: spotKey(p) })), [])
  return { fieldKey: cur.gen, picking }
}

/**
 * A panel title (DESIGN §2.2 card title, 15/20 in the display face; the IAST name in the UI face as the prototype's
 * `.sa`, its Devanagari gloss after it), with an English note and anything on the right (the choghaḍiyā now). A panel
 * with no Sanskrit name of its own takes an English one (`en`, in the same face and weight) and no gloss: the transit
 * events beside the Gocara table (U5 f2 #10: titled "Ledger Gocara", one view showed two Gocara panels).
 */
export function PanelTitle({ id, iast, deva, en, lead, note, badge, right }: { id: string; note?: ReactNode; badge?: ReactNode; right?: ReactNode; lead?: string } & ({ iast: string; deva: string; en?: undefined } | { en: string; iast?: undefined; deva?: undefined })): React.JSX.Element {
  return (
    <header className="panel-h">
      <h3 id={id}>
        {lead && (
          <>
            <b>{lead}</b>{' '}
          </>
        )}
        {en !== undefined ? (
          en
        ) : (
          <>
            <span lang="sa-Latn">{iast}</span>
            <span className="deva-gloss" lang="sa-Deva">
              {deva}
            </span>
          </>
        )}
      </h3>
      {badge}
      {note && <span className="h-note">{note}</span>}
      {right && (
        <>
          <span className="grow" />
          {right}
        </>
      )}
    </header>
  )
}

/**
 * Where a day view's place comes from, one affordance and one phrasing in Pañcāṅga and Transits (U5 QA2 #25): the note
 * "Home place" while the place is the home place, else the link "Set as home"; and, while a picked place stands in for
 * the default, the link back to it ("Use home place", or "Use birthplace" when there is no home place). A link that
 * removes itself hands the focus to the slot beside it (never to <body>).
 */
export function PlaceSource({ what, place, picked, birth, onReset }: { what: string; place: Place | null; picked: Place | null; birth: Place | null; onReset: () => void }): React.JSX.Element | null {
  const { display, setDisplay, announce } = useApp()
  const home = display.home.place
  const slot = useRef<HTMLElement | null>(null)
  const refocus = useRef(false)
  useEffect(() => {
    if (!refocus.current) return
    refocus.current = false
    slot.current?.focus()
  })
  if (!place) return null
  const fallback = home ?? birth
  const showReset = picked !== null && fallback !== null && !samePlace(picked, fallback)
  const setSlot = (el: HTMLElement | null): void => {
    slot.current = el
  }
  return (
    <>
      {samePlace(place, home) ? (
        <span ref={setSlot} className="t3 place-src" tabIndex={-1}>
          Home place
        </span>
      ) : (
        <button
          ref={setSlot}
          type="button"
          className="linkbtn"
          onClick={() => {
            setDisplay({ home: { place: homePlaceOf(place) } })
            refocus.current = true
            announce(`${placeLabel(place)} is now the home place`)
          }}
          title={`Use ${placeLabel(place)} as the home place: Today on Home, and the default place of Pañcāṅga and Transits`}
        >
          Set as home
        </button>
      )}
      {showReset && fallback && (
        <button
          type="button"
          className="linkbtn"
          onClick={() => {
            onReset()
            refocus.current = true
            announce(`${what}: ${home ? 'the home place' : 'the birthplace'}, ${placeLabel(fallback)}`)
          }}
        >
          {home ? 'Use home place' : 'Use birthplace'}
        </button>
      )}
    </>
  )
}

/** The view's words with no place set (and the inspector's Orrery section's then). */
const NO_PLACE = 'Choose a place to compute the day.'

export function PanchangaView({ chart, idPrefix = 'pv' }: { chart: ChartResult | null; sub?: string; onSub?: (s: string) => void; idPrefix?: string }): React.JSX.Element {
  const { api, calc, display, mode, announce } = useApp()
  const nowRaw = useNow()
  const busId = tabIdOf(idPrefix) ?? `pv-${idPrefix}`
  const stored = useMemo(() => readStored(storeKey(busId)), [busId])
  const [picked, setPicked] = useState<Place | null>(stored?.place ?? null)
  const home = display.home.place
  const birth = chart?.input.place ?? null
  const place: Place | null = picked ?? home ?? birth
  const tz = place?.tz ?? null
  const zone: ZoneSpec | null = useMemo(() => (tz ? { kind: 'iana', zone: tz, label: tz } : null), [tz])
  const pk = place ? `${place.lat},${place.lon},${place.elevation},${place.tz}` : ''

  // "Today" is the record the engine gives for now, as on Home (`useTodaySource`: the day request with the instant,
  // panchanga §15.14; U5 f4): before today's sunrise at the place the Vedic day of the civil date before; late on a date
  // with no sunrise of its own the next date's day (from local mean midnight); between that midnight and the first
  // sunrise after a polar night the date's record without a sunrise. While `follow` holds (Today, not stepped or typed)
  // the view shows it and moves with the clock: the Day field names its date, and the last day stands while the next is
  // asked for, so the date never flickers through a day that does not hold now. A date stepped to or typed is asked for
  // by its date (§16.1), the ordinary record of that date.
  //
  // The view instant (R21; the tab's bus, kit/bus): `now` or a JD UT, which the Orrery moves (keys, drag, Play). While
  // `follow` holds, the day shown is the engine's record holding the instant (now, or where the dial has gone); a date
  // stepped to or typed moves the instant to the same clock time on that date (into its day's window once its record
  // has come), and Today (`n`) returns the instant to now. Today is pressed only while both follow the clock.
  const calcKey = useMemo(() => JSON.stringify(calc), [calc])
  const [follow, setFollow] = useState(stored ? stored.follow : true)
  // with no place there is no card to publish the inspector's Orrery sections: the view says why (IN-orrery §3)
  const insTab = tabIdOf(idPrefix)
  const noPlace = !place
  useLayoutEffect(() => {
    if (!insTab || !noPlace) return
    publishOrrerySelected(insTab, [NO_PLACE])
    publishOrreryCells(insTab, [NO_PLACE])
    publishOrreryInspector(insTab, [NO_PLACE])
    return () => {
      publishOrrerySelected(insTab, undefined)
      publishOrreryCells(insTab, undefined)
      publishOrreryInspector(insTab, undefined)
    }
  }, [insTab, noPlace])
  const instant: Instant = useTabBus(busId).instant
  const tView = instant === 'now' ? nowRaw : instant
  const civilToday = civilDate(nowRaw, zone ?? UTC_ZONE)
  // (keyed by the chart tab, as the Orrery's own day requests are, so a closed tab's entries go with it)
  const todaySrc = useTodaySource(place, tView, `panchanga-${idPrefix}`.slice(0, 64), insTab)
  const hinduToday = todaySrc.today?.date ?? todaySrc.last?.date ?? civilDate(tView, zone ?? UTC_ZONE)
  const [date, setDate] = useState(() => stored?.date ?? civilToday)
  const day = follow ? hinduToday : date
  const today = follow && instant === 'now'
  // A date asked for by its date moves the instant into its day once the record has come (the same clock time, a day on
  // or back where that time falls before its sunrise); a view opened on a kept date does so too, and so does another
  // place under a kept date, once that place's record has come (IN-orrery §5).
  const align = useRef(stored !== null && !stored.follow)
  const spot = spotKey(place)
  const alignedSpot = useRef(spot)
  useEffect(() => {
    if (alignedSpot.current === spot) return
    alignedSpot.current = spot
    if (!follow) align.current = true
  }, [spot, follow])

  const [draft, setDraft] = useState<string | null>(null)
  const singleKeys = display.ui.singleKeyShortcuts
  const rootRef = useRef<HTMLDivElement>(null)
  const dateRef = useRef<HTMLInputElement>(null)
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '')

  useEffect(() => {
    try {
      sessionStorage.setItem(storeKey(busId), JSON.stringify({ date: day, place: picked, follow } satisfies Stored))
    } catch {
      // storage full or blocked: the state still lives in the view
    }
  }, [busId, day, picked, follow])

  // A move to a date in range whose same clock lies outside the bus's range takes the range's nearest instant, and says
  // so (R-G; IN-orrery §5): the words, on the place's clock, or null where the same clock stands.
  const countryCode = place?.countryCode
  const heldSaid = useCallback((jd: number): string | null => heldWords(jd, orrNames(display, mode, zone ?? UTC_ZONE, { countryCode }).dateTime), [display, mode, zone, countryCode])

  const step = useCallback(
    (n: number) => {
      const next = shiftCivilDate(day, n)
      if (!next) return
      if (!civilInRange(next)) {
        announce(DATE_RANGE_MESSAGE)
        return
      }
      // the bus holds the tab instant to its range (SCOPE C90): a date in range takes an instant in it
      const to = sameClockDaysOn(tView, n, zone ?? UTC_ZONE)
      setInstant(busId, inRangeNearest(to))
      setFollow(false)
      setDate(next)
      setDraft(null)
      align.current = true
      const held = heldSaid(to)
      announce(held ? `${longCivilDate(next, display.format.numerals)}. ${held}` : longCivilDate(next, display.format.numerals))
    },
    [day, announce, display.format.numerals, busId, tView, zone, heldSaid],
  )
  const goToday = useCallback(() => {
    setFollow(true)
    setDraft(null)
    setInstant(busId, 'now')
    announce(`Today, ${longCivilDate(instant === 'now' ? hinduToday : civilToday, display.format.numerals)}`)
  }, [hinduToday, civilToday, instant, busId, announce, display.format.numerals])

  useViewKeys(rootRef, (code, shift) => {
    if (code === 'Comma') step(shift ? -7 : -1)
    else if (code === 'Period') step(shift ? 7 : 1)
    else if (code === 'KeyN' && !shift) goToday()
    else if (code === 'KeyG' && !shift) {
      dateRef.current?.focus()
      dateRef.current?.select()
    } else return false
    return true
  })

  // One request sequence for both (the last day stays while the next computes, whichever way it is asked for).
  const key = !place ? null : follow ? todaySrc.key : `date|${day}|${pk}|${calcKey}`
  const swr = useSwr(
    key,
    follow ? todaySrc.fetch : async () => unwrap(await api.dayPanchanga({ date: day, place: place as Place, settings: calc, coalesceKey: `panchanga-${idPrefix}`.slice(0, 64) })),
  )
  // A failed day shows its error alone: the previous day's values never stand under the new date.
  const failed = swr.error !== null && swr.valueKey !== swr.key
  const rec = failed ? null : swr.value
  // The chart's own instant reads from its UTC echo wherever the record holds it (U5 f1 item 5, `withChartInstant`):
  // on the birth day under the sunrise anchor the Sunrise row, the vāra line, the scroll and the strips name the minute
  // the inspector and the header name for it. Every other instant keeps display §9.6.0's reading.
  const chartTime = chart?.time ?? null
  const p = useMemo(() => (rec && chartTime ? withChartInstant(rec, chartTime) : rec), [rec, chartTime])
  const updating = useDelayed(swr.pending && p !== null ? swr.key : null, 150)
  // The Orrery and the month table read only this place's record (the last place's stands while the next computes, and
  // names nothing here: R-R), and name times on this place's clock, one object while it holds (their names and layout
  // are memoised on it): the record's birthplace mean time where it holds one, the place's zone otherwise.
  const pHere = p && samePlace(p.place, place) ? p : null
  const lmt = pHere?.civilOffset.birthplaceLmt ? pHere.civilOffset.minutes : null
  const orrZone = useMemo(
    () => (place && lmt !== null ? dayPanchangaZone({ place, civilOffset: { minutes: lmt, birthplaceLmt: true } }) : (zone ?? UTC_ZONE)),
    [place, lmt, zone],
  )
  // The tab instant moved by another view (Transits' N or steps, the instant chip; R21), heard on the render it changes
  // in (a hidden section's, or the one that shows it again): a date asked for by its date whose record no longer holds
  // the instant gives way to the record holding it, so the Orrery never waits on a record nobody asks for (R-R). The
  // view's own moves pass by: a date asked for is still computing when its instant moves (the align below moves the
  // instant into its day), the align lands in the record, and the Orrery's moves follow by `onInstant`.
  const [heard, setHeard] = useState<Instant>(instant)
  if (heard !== instant) {
    setHeard(instant)
    if (!follow && rec && rec.date === day && !dayHolds(rec, tView)) setFollow(true)
  }
  useEffect(() => {
    if (!align.current || follow || !rec || rec.date !== day || !samePlace(rec.place, place)) return
    align.current = false
    if (dayHolds(rec, tView)) return
    const z = dayPanchangaZone(rec)
    // never outside the bus's range (SCOPE C90, C146): the same clock a day on from a 2399-11-30 instant before its
    // sunrise can lie past 2399-12-01 00:00 UT (wherever that day's window runs past it, IN-orrery §5: New Delhi as well
    // as New York), so the record's sunrise stands instead; on the day dated 1800-02-01 that sunrise can lie before
    // 1800-02-01 00:00 UT (Tokyo), so the range's first instant stands, said once on line 1's clock (R-G)
    const { from, at } = alignInto(rec, tView, z)
    setInstant(busId, at)
    const held = heldWords(from, orrNames(display, mode, z, { countryCode }).dateTime)
    if (held) announce(held)
  }, [rec, day, follow, tView, busId, display, mode, countryCode, announce, place])
  // The Orrery moves the instant: past the date's day the view follows it (the record holding it is asked for). A move
  // the bus refuses (outside its range, SCOPE C90) changes nothing here; the kit's status says so, and the card reads
  // the false it returns, so it says nothing more.
  const onInstant = useCallback(
    (jd: number): boolean => {
      if (!setInstant(busId, jd)) return false
      if (!follow && p && !dayHolds(p, jd)) setFollow(true)
      return true
    },
    [follow, p, busId],
  )
  // T-LINK: a dial cell hovered REVEALs its limb row and day-scroll segment; a limb row hovered REVEALs its dial cell.
  const [dialLink, setDialLink] = useState<OrrLink | null>(null)
  const [rowLink, setRowLink] = useState<OrrLink | null>(null)
  const [focusRing, setFocusRing] = useState<Ring | null>(null)
  // The selected cell (IN-orrery §5, ruling C70): a click or Enter on the dial or a limb row's key; none in the Year.
  const [sel, setSel] = useState<OrrLink | null>(null)
  // The Year scope (IN-orrery §13.5): the month table before the day scroll, linked both ways with the spiral.
  const yearScope = isYearScope(useInstrumentView(insTab, ORRERY_ID))
  const [yearRow, setYearRow] = useState<MonthRef | null>(null)
  const [yearDial, setYearDial] = useState<MonthRef | null>(null)
  const [yearFocus, setYearFocus] = useState<MonthRef | null>(null)
  const shown = dialLink ?? rowLink
  const lane = shown ? LANE_OF[shown.ring] : undefined
  const laneEl = lane && p ? p[lane.list].find((e) => e.index === shown?.index) : undefined
  const reveal = lane && laneEl ? { lane: lane.lane, start: laneEl.start, end: laneEl.end } : null
  const ringLimb = (r: Ring | undefined): RingLimb | null => (r === 'tithi' || r === 'nakshatra' || r === 'yoga' || r === 'karana' ? r : null)
  const linkLimb = ringLimb(dialLink?.ring)
  const selLimb = ringLimb(sel?.ring)
  const limbMarks: LimbMarks = {
    link: dialLink && linkLimb ? { limb: linkLimb, index: dialLink.index } : null,
    focus: ringLimb(focusRing ?? undefined),
    sel: sel && selLimb ? { limb: selLimb, index: sel.index } : null,
    ...(place && !yearScope ? { onSelect: (l: LimbCell | null) => setSel(l ? { ring: l.limb, index: l.index } : null) } : {}),
  }
  const onRowOver = (e: React.PointerEvent<HTMLElement>): void => {
    const row = (e.target as Element).closest<HTMLElement>('.limb[data-limb]')
    const next = row ? { ring: row.dataset.limb as Ring, index: Number(row.dataset.index) } : null
    if (next?.ring !== rowLink?.ring || next?.index !== rowLink?.index) setRowLink(next)
  }
  // The Orrery's card height: the dial at 480 with its readout and legend, or the workspace less 20 px if shorter.
  const [cardH, setCardH] = useState(ORR_CARD_H)
  useLayoutEffect(() => {
    // The workspace above the root, there whenever this runs: a tab's layout effects run only while it shows, and its
    // host joins the document before them (AppShell `HostAttach`, SCOPE C147), so a tab shown again from another chart
    // tab or the Settings route finds it at once. Before C147 the host joined after them, no `.workspace` was above the
    // root, and the card kept its 900 px height at every smaller window.
    const ws = rootRef.current?.closest<HTMLElement>('.workspace')
    if (!ws) return
    const read = (): void => {
      const h = ws.clientHeight
      // a body too short for the column scrolls: shortened to end between two readout lines, never through one
      if (h > 0) setCardH(orrFold(Math.min(ORR_CARD_H, Math.floor(h - 20)) - ORR_CHROME) + ORR_CHROME)
    }
    const ro = new ResizeObserver(read)
    ro.observe(ws)
    read()
    return () => ro.disconnect()
  }, [])
  const field = usePlaceFieldKey(place)

  const draftText = draft?.trim() ?? null
  const draftProblem = draftText === null ? null : shiftCivilDate(draftText, 0) === null ? 'Write the date as YYYY-MM-DD.' : civilInRange(draftText) ? null : DATE_RANGE_MESSAGE
  const commitDraft = (how: 'enter' | 'blur'): void => {
    if (draftText === null) return
    if (draftProblem) {
      if (how === 'enter') announce(draftProblem)
      else setDraft(null)
      return
    }
    if (draftText !== day) {
      // a date in range takes an instant in the bus's range (SCOPE C90), said where it is not the same clock
      const to = sameClockDaysOn(tView, civilDays(day, draftText), zone ?? UTC_ZONE)
      setInstant(busId, inRangeNearest(to))
      setFollow(false)
      setDate(draftText)
      align.current = true
      const held = heldSaid(to)
      if (held) announce(held)
    }
    setDraft(null)
  }
  const c = p ? dayCtx(p, tView, dayPanchangaZone(p), mode, display, calc.panchanga.masa.display, instant !== 'now') : null
  const notes = p ? dayNotes(p, calc.panchanga.nearBoundarySeconds, display.format.numerals) : []
  const polar = !!p && p.sun.sunrise === null
  // Before sunrise the Day field holds the Vedic day's date, the civil date before now's (and late on a date with no
  // sunrise of its own, the next): the field is described by the note under the vāra line that says so
  // (`DayShiftNote`), and its title repeats it.
  const hdayText = c && p && p.date === day ? dayNoteText(p, c.now, c.zone, display.format.numerals) : null

  return (
    <div className={`view-panchanga pv-root${place ? ' pv-orr' : ''}`} ref={rootRef} style={{ '--orr-h': `${cardH}px` } as React.CSSProperties}>
      {/* The card and the companion share a box: the card stays in view while the companion scrolls, and leaves with
          the box's end, so it never stands over the strips' row below. */}
      <div className="pv-top">
      {place && (
        <div className="pv-dial">
          <Orrery
            chart={chart}
            tabId={tabIdOf(idPrefix)}
            place={place}
            p={pHere}
            dayFailed={failed}
            zone={orrZone}
            t={tView}
            isNow={instant === 'now'}
            link={rowLink}
            onLink={setDialLink}
            onFocusRing={setFocusRing}
            selected={yearScope ? null : sel}
            onSelect={setSel}
            onInstant={onInstant}
            onNow={goToday}
            yearLink={yearRow}
            onYearLink={setYearDial}
            onYearFocus={setYearFocus}
          />
        </div>
      )}
      <div className="pv-comp">
      <div className="pv-bar">
        <div className="pv-keys">
          <div className="ctl ctl-keys" role="group" aria-label="Day">
            <span className="lbl">Day</span>
            <KeyCap icon="arrowl" label="Previous day (⇧ a week)" keys={singleKeys ? ', Shift+,' : undefined} onClick={() => step(-1)} />
            <KeyCap icon="arrowr" label="Next day (⇧ a week)" keys={singleKeys ? '. Shift+.' : undefined} onClick={() => step(1)} />
          </div>
          <label className="pv-date" htmlFor="pv-date">
            <span className="visually-hidden">Date (YYYY-MM-DD)</span>
            <input
              ref={dateRef}
              id="pv-date"
              className={`num${draftProblem ? ' bad' : ''}`}
              type="text"
              inputMode="numeric"
              spellCheck={false}
              autoComplete="off"
              aria-keyshortcuts={singleKeys ? 'G' : undefined}
              aria-invalid={draftProblem ? true : undefined}
              aria-describedby={draftProblem ? `${uid}-dmsg` : hdayText !== null ? `${uid}-hday` : undefined}
              title={draftProblem ? undefined : (hdayText ?? undefined)}
              value={draft ?? day}
              onChange={(e) => setDraft(e.target.value)}
              onBlur={() => commitDraft('blur')}
              onKeyDown={(e) => {
                if (e.key === 'Enter') commitDraft('enter')
                else if (e.key === 'Escape' && draft !== null) {
                  e.preventDefault()
                  e.stopPropagation()
                  setDraft(null)
                }
              }}
            />
            {singleKeys && <kbd aria-hidden="true">G</kbd>}
            {/* the field's problem in words under it while it is marked (IN-orrery §5): its description, kept out of
                the label's name */}
            {draftProblem && (
              <span id={`${uid}-dmsg`} className="pv-date-msg" aria-hidden="true">
                {draftProblem}
              </span>
            )}
          </label>
          <span className="vdiv" aria-hidden="true" />
          <button type="button" className={`ctl pv-today${today ? ' on' : ''}`} aria-pressed={today} onClick={goToday} aria-keyshortcuts={singleKeys ? 'N' : undefined} title={today ? `Today: the day follows the clock${singleKeys ? ' (n)' : ''}` : singleKeys ? 'Today (n)' : 'Today'}>
            <Icon name="target" size={12} />
            Today
            {singleKeys && <kbd aria-hidden="true">N</kbd>}
          </button>
        </div>
        <div className="pv-place">
          <PlaceSearch
            key={field.fieldKey}
            label="Place"
            value={place}
            onPick={(x) => {
              field.picking(x)
              setPicked({ name: x.name, lat: x.lat, lon: x.lon, elevation: x.elevation, tz: x.tz, ...(x.countryCode ? { countryCode: x.countryCode } : {}), ...(x.admin1 ? { admin1: x.admin1 } : {}) })
            }}
            id={`${uid}-place`}
          />
          <PlaceSource what="Place" place={place} picked={picked} birth={birth} onReset={() => setPicked(null)} />
        </div>
      </div>

      {/* The head's rows stand from the first paint (ruling C62, R-R): the vāra line's row and the note's are kept, empty
          and hidden from assistive technology, while the day computes or the day shown is not the record's, so nothing
          under them moves as the record lands. The note's row comes last, under the zone line, so an empty one parts
          no two lines (review 1 of wave 3: between the vāra line and the zone line it floated the zone line 18 px down). */}
      <header className="pv-head">
        <div className="pv-day">
          <h2 className="date">{longCivilDate(day, display.format.numerals)}</h2>
          {c && p && p.date === day ? <VaraLine c={c} place={p.place.name} sunriseTitle={`Sunrise: ${SUNRISE_FULL[p.sunriseDefinition]}`} fixedName /> : place && <div className="vara-sp" aria-hidden="true" />}
        </div>
        <div className="pv-meta">
          <span className="updating" role="status">
            {updating ? 'Updating…' : ''}
          </span>
          <DayInfoNotes notes={notes} d={display} />
          {c && p && (
            <span className="t3 zone" title={c.zone.kind === 'iana' ? c.zone.zone : c.zone.label}>
              times in {c.zoneName}
              {!c.zoneName.startsWith('UTC') && (
                <>
                  <Sep />
                  {fig(formatOffset(p.civilOffset.minutes), display)}
                </>
              )}
            </span>
          )}
        </div>
        {c && p && p.date === day ? <DayShiftNote c={c} id={`${uid}-hday`} reserve /> : place && <div className="hday-sp" aria-hidden="true" />}
      </header>

      {!place && <p className="t2">{NO_PLACE}</p>}
      {swr.error && (
        <ErrorWell onRetry={swr.retry}>
          The pañcāṅga for {longCivilDate(day, display.format.numerals)} could not be computed ({swr.error}). Try again, or choose another date or place.
        </ErrorWell>
      )}
      {/* The first record's pending state (R-R, ruling C62: no exception for the companion): a box as tall as the
          window, so the view overflows the workspace from its first paint as it does once the day lands, and the
          workspace's scroll bar stands from that paint (review 1 of wave 3: painted short, the view grew as the record
          landed, the 11 px scroll bar appeared, and the bar's right-aligned `Set as home` moved 11 px left). */}
      {place && !p && !swr.error && <div className="pv-pend" aria-busy="true" />}
      {c && p && (
        <div className={`pv-body${updating ? ' stale' : ''}`} aria-busy={swr.pending}>
          <DayWarnings notes={notes} />
          {place && yearScope && (
            <section className="panel orr-yt" aria-labelledby={`${uid}-yt ${uid}-yt-n`}>
              <PanelTitle id={`${uid}-yt`} iast="Māsa" deva="मास" note={<span id={`${uid}-yt-n`}>the amānta year</span>} />
              <YearTable tabId={insTab} place={place} zone={orrZone} p={pHere} t={tView} link={yearDial} focus={yearFocus} onRow={setYearRow} />
            </section>
          )}
          {/* The scroll runs sunrise to next sunrise: a day without either end has no scroll (U5 f1 item 2: Tromsø
              2025-11-22 has its sunrise and no next one, and drew an empty panel). Its Horā lane stays, as the view
              shipped it (T-TRAD; review 1: the companion had dropped it, and the host step's lane check with it). */}
          {!polar && p.sun.nextSunrise !== null && (
            <section className="panel pv-scroll" aria-label="The day from sunrise to sunrise">
              <DayScroll p={p} now={c.now} zone={c.zone} mode={mode} d={display} withHora reveal={reveal} />
            </section>
          )}
          <div className="pv-grid">
            <section className="panel pv-limbs" aria-labelledby={`${uid}-limbs ${uid}-limbs-n`} onPointerOver={onRowOver} onPointerLeave={() => setRowLink(null)}>
              <PanelTitle id={`${uid}-limbs`} iast="Pañca aṅga" deva="पञ्च अङ्ग" note={<span id={`${uid}-limbs-n`}>the five limbs</span>} />
              <DayLimbs c={c} withHora={false} withVara mark={limbMarks} fixedEnds />
              <DayFlagLine c={c} />
            </section>
            <section className="panel" aria-labelledby={`${uid}-sun ${uid}-sun-n`}>
              <PanelTitle id={`${uid}-sun`} iast="Sūrya · Candra" deva="सूर्य · चन्द्र" note={<span id={`${uid}-sun-n`}>Sun and Moon</span>} />
              <SunMoon c={c} />
            </section>
            {!polar && (
              <section className="panel" aria-labelledby={`${uid}-kala ${uid}-kala-n`}>
                <PanelTitle id={`${uid}-kala`} iast="Kāla · Muhūrta" deva="काल · मुहूर्त" note={<span id={`${uid}-kala-n`}>periods of the day</span>} />
                <DayKalas c={c} />
                <Periods c={c} />
              </section>
            )}
            {!polar && (
              <section className="panel" aria-labelledby={`${uid}-cal ${uid}-cal-n`}>
                <PanelTitle id={`${uid}-cal`} iast="Māsa · Saṃvat" deva="मास · संवत्" note={<span id={`${uid}-cal-n`}>calendar</span>} />
                <CalendarKv c={c} />
              </section>
            )}
          </div>
        </div>
      )}
      </div>
      </div>
      {/* The strips and the foot run under the dial and the companion, across the view's width: a strip's twelve
          horās with their start times need it (the companion is 561 px at 1440 and 401 at 1280). */}
      {c && p && (
        <div className={`pv-body pv-wide${updating ? ' stale' : ''}`} aria-busy={swr.pending}>
          {(p.choghadiya || horaStripShown(p)) && (
            <div className="pv-strips">
              {p.choghadiya && (
                <section className="panel chog" aria-labelledby={`${uid}-chog`}>
                  <PanelTitle id={`${uid}-chog`} iast="Choghaḍiyā" deva="चौघड़िया" note={halvesNote(p.choghadiya.day.length, p.choghadiya.night.length)} right={<ChoghadiyaNow c={c} />} />
                  <ChoghadiyaStrip p={p} now={c.now} zone={c.zone} mode={mode} d={display} withTimes />
                </section>
              )}
              {horaStripShown(p) && (
                <section className="panel chog" aria-labelledby={`${uid}-hora`}>
                  <PanelTitle
                    id={`${uid}-hora`}
                    iast="Horā"
                    deva="होरा"
                    badge={unverifiedAt(p, 'panchanga §15.4') ? <Badge kind="unverified">Unverified</Badge> : undefined}
                    note={
                      // From the record's count: `twelve of the day, twelve of the night`, or `twelve of the day` where
                      // the night's are not computed (no next sunrise), or `24 equal hours from sunrise`.
                      <>
                        {horaNoteText(p)}; the first is the <span lang="sa-Latn">vāra</span> lord’s
                      </>
                    }
                  />
                  <HoraStrip p={p} now={c.now} zone={c.zone} mode={mode} d={display} />
                </section>
              )}
            </div>
          )}
          <p className="pv-foot">
            {/* The setting's option in the Settings view's own words, then where it lives in the app's one path grammar
                (U5 f2 item 3: `Settings: <option>` was the retired form, and named an option value, not a place). */}
            <span title={`Sunrise definition: ${SUNRISE_DEFINITION_LABELS[p.sunriseDefinition]}. Settings › ${settingPointer('core.sunrise.definition')}.`}>
              Sunrise: {SUNRISE_FULL[p.sunriseDefinition]}
              <Sep />
            </span>
            <span>
              <span lang="sa-Latn">Ayanāṃśa</span>: {ayanamsaName(p.ayanamsaMode)}
              {p.calendarAyanamsa && p.calendarAyanamsa !== p.ayanamsaMode && <> (calendar: {ayanamsaName(p.calendarAyanamsa)})</>}
              <Sep />
            </span>
            <span title={placeLabel(p.place)}>
              {placeText(p.place)} <LatLon lat={p.place.lat} lon={p.place.lon} />
            </span>
          </p>
        </div>
      )}
    </div>
  )
}

function Row({ k, children, title }: { k: React.ReactNode; children: React.ReactNode; title?: string }): React.JSX.Element {
  return (
    <div className="kv-r" title={title}>
      <dt>{k}</dt>
      <dd>{children}</dd>
    </div>
  )
}

function SunMoon({ c }: { c: DayCtx }): React.JSX.Element {
  const { p, mode } = c
  const sr = p.sun.sunrise
  const ss = p.sun.sunset
  const nsr = p.sun.nextSunrise
  const me = p.moonEvents
  const moon = moonSignAt(p, c.now ?? sr)
  const nextMoon = moon ? p.moonRashi[moon.i + 1] : undefined
  const L = langOf(mode)
  const sk = p.sunRashi.sankrantiToday
  const sunName = signName(p.sunRashi.index, mode)
  const sankranti = qual(SANKRANTI_WORD, mode)
  const w = connectivesOf(mode)
  // A date without its sunrise (SUNRISE_POLAR): one Sunrise row, not three rows of "none" (U5 QA #27), saying what the
  // record says and no more (W4): the date has no sunrise of its own. Whether the Sun stays up or down is not in the
  // record, and on a §15.0.5 date it rises during the date for another one (Vorkuta 2020-07-07 23:04 MSK starts the
  // next date's Vedic day): that instant and its reason are the engine's (`clockSunriseOf`). The record of an instant
  // before the date's own sunrise (panchanga §15.14's second branch, Today at Tromsø 2027-01-19 09:00) names that sunrise
  // as the start of the date's Vedic day (`dateSunriseOf`), never "none".
  const noSun = sr === null && ss === null && nsr === null
  const clockSr = noSun ? clockSunriseOf(p) : null
  const dateSr = noSun ? dateSunriseOf(p) : null
  return (
    <dl className="kv">
      {noSun && dateSr !== null ? (
        <Row k="Sunrise">
          <span className="it">
            <At jd={dateSr} c={c} /> <span className="t3">starts this date’s Vedic day</span>
          </span>
        </Row>
      ) : noSun ? (
        <Row k="Sunrise">
          <span className="it t3">
            none for this date
            {clockSr && <Sep />}
          </span>
          {clockSr && (
            <span className="it">
              <At jd={clockSr.at} c={c} /> <span className="t3">{clockSr.kind === 'startsNextDay' ? 'starts the next date’s Vedic day' : 'falls before local mean midnight'}</span>
            </span>
          )}
        </Row>
      ) : (
        <>
          <Row k="Sunrise">{sr !== null ? <At jd={sr} c={c} /> : <span className="t3">none</span>}</Row>
          <Row k="Sunset">{ss !== null ? <At jd={ss} c={c} /> : <span className="t3">none</span>}</Row>
          <Row k="Next sunrise">{nsr !== null ? <At jd={nsr} c={c} /> : <span className="t3">none</span>}</Row>
        </>
      )}
      {/* The day length whenever the record has a sunrise and a sunset; the night's from the record, `not computed`
          without a next sunrise (U5 f2 item 2: the whole row was dropped, and the computed day length with it). */}
      {sr !== null && ss !== null && (
        <Row k="Day · night">
          <HalfLength c={c} half="day" />
          <Sep />
          <HalfLength c={c} half="night" />
        </Row>
      )}
      {me && (
        <>
          <Row k="Moonrise">{me.moonrise !== null ? <At jd={me.moonrise} c={c} /> : <span className="t3">no moonrise this day</span>}</Row>
          <Row k="Moonset">{me.moonset !== null ? <At jd={me.moonset} c={c} /> : <span className="t3">no moonset this day</span>}</Row>
        </>
      )}
      {moon && (
        <Row k="Moon sign">
          <span className="it">
            <span lang={L}>{signName(moon.index, mode)}</span>
            {moon.since !== null && (
              <>
                {' '}
                <TimeWord c={c} jd={moon.since} word="since" w={w} />
              </>
            )}
            {nextMoon && (
              <>
                {' '}
                <TimeWord c={c} jd={p.moonRashi[moon.i]!.end} word="until" w={w} />
                <Sep />
              </>
            )}
          </span>
          {nextMoon && (
            <span className="it">
              <ThenWord w={w} /> <span lang={L}>{signName(nextMoon.index, mode)}</span>
            </span>
          )}
        </Row>
      )}
      <Row k="Sun sign">
        <span lang={L}>{sunName}</span>
        {sk !== null && (
          <>
            {' '}
            <TimeWord c={c} jd={sk} word="until" w={w} />{' '}
            <Ltag title={`The Sun leaves ${sunName} today: its saṃkrānti`} lang={sankranti.lang}>
              {sankranti.text}
            </Ltag>
          </>
        )}
      </Row>
    </dl>
  )
}

/** A window's nakṣatra, muted: `in Revatī`, `in रेवती` (the connective English in every label mode: U5 w2r #6). */
function InNakshatra({ i, c }: { i: number; c: DayCtx }): React.JSX.Element {
  const w = connectivesOf(c.mode)
  return (
    <span className="t3">
      {w.in} <span lang={nameLangOf(nakshatraNameMode(c.d))}>{nakshatraName(i, c.d)}</span>
    </span>
  )
}

/** The muhūrtas and windows of panchanga §15 the record carries (E6b `periods`), and Bhadrā from the karaṇa list. */
function Periods({ c }: { c: DayCtx }): React.JSX.Element | null {
  const { p } = c
  const pr = p.periods
  const nowIn = (s: { start: number; end: number }): boolean => c.now !== null && c.now >= s.start && c.now < s.end
  // Each span is one unbreakable item; the separator ends the item before it, so a wrapped line never starts with it.
  const span = (s: { start: number; end: number }, k: number, n: number, extra?: ReactNode): React.JSX.Element => (
    <span key={k} className="span">
      <AtSpan s={s} c={c} />
      {extra}
      {nowIn(s) && (
        <>
          {' '}
          <span className="state now">{c.atInstant ? 'at the instant' : 'now'}</span>
        </>
      )}
      {k < n - 1 && <Sep />}
    </span>
  )
  const none = <span className="t3">none this day</span>
  // An item the record does not compute (panchanga §15.0.2 `flags.unavailable`: Niśītha needs the night, so a day without
  // its next sunrise has none computed) is said so, never "none this day" (U5 f1 item 2).
  const notComputed = <span className="t3">not computed</span>
  const absent = (key: string): React.JSX.Element => (p.flags.unavailable?.includes(key) ? notComputed : none)
  // Bhadrā is the Viṣṭi karaṇa: its whole span as the record lists it (it may begin before sunrise or end after the
  // next one; the clock's `−1d` / `+1d` says so).
  const bhadra = p.karana.filter((k) => k.name === 'Vishti')
  return (
    <dl className="kv periods">
      {pr && <Row k={<span lang="sa-Latn">Durmuhūrta</span>}>{pr.durmuhurta.length ? pr.durmuhurta.map((s, k, a) => span(s, k, a.length)) : absent('durmuhurta')}</Row>}
      {pr && (
        <Row k={<span lang="sa-Latn">Varjyam</span>}>
          {pr.varjyam.length
            ? pr.varjyam.map((v, k, a) =>
                span(
                  v,
                  k,
                  a.length,
                  <>
                    {' '}
                    <InNakshatra i={v.nakshatra} c={c} />
                  </>,
                ),
              )
            : none}
        </Row>
      )}
      {pr && (
        <Row k={<span lang="sa-Latn">Amṛta kāla</span>}>
          {pr.amritaKala.length
            ? pr.amritaKala.map((v, k, a) =>
                span(
                  v,
                  k,
                  a.length,
                  <>
                    {' '}
                    <InNakshatra i={v.nakshatra} c={c} />
                  </>,
                ),
              )
            : none}
        </Row>
      )}
      <Row k={<span lang="sa-Latn">Bhadrā</span>} title="The Viṣṭi karaṇa (Bhadrā), its whole span">
        {bhadra.length ? bhadra.map((s, k, a) => span(s, k, a.length)) : none}
      </Row>
      {pr && <Row k={<span lang="sa-Latn">Brāhma muhūrta</span>}>{pr.brahmaMuhurta ? span(pr.brahmaMuhurta, 0, 1) : absent('brahmaMuhurta')}</Row>}
      {pr && <Row k={<span lang="sa-Latn">Niśītha</span>}>{pr.nishita ? span(pr.nishita, 0, 1) : absent('nishita')}</Row>}
    </dl>
  )
}

function MonthFlags({ m, mode, kshaya }: { m: { name: number; adhika: boolean }; mode: DayCtx['mode']; kshaya: boolean }): React.JSX.Element {
  return (
    <>
      {m.adhika && (
        <>
          {' '}
          <Ltag tone="caution" title={ADHIKA_TITLE} lang={termLang(mode)}>
            {ADHIKA_WORD[mode]}
          </Ltag>
        </>
      )}
      {kshaya && (
        <>
          {' '}
          <KshayaMonthTag mode={mode} name={m.name} />
        </>
      )}
    </>
  )
}

/**
 * The saṃvatsara (panchanga §13.2–13.4) in the label mode, in the birth pañcāṅga's order and words (cohesion review 11:
 * one order on every screen, `PanchangaBlock`): the southern name, then the northern one, always both (a reader sees
 * that the two reckonings agree, not one name whose reckoning is unsaid), each titled with its rule as the birth block
 * titles it (`SAMVATSARA_SOUTH_RULE`, `SAMVATSARA_NORTH_RULE`); last, the Kārttikādi (Gujarati) name of the Vikrama year
 * where it differs from the northern. Each name keeps its qualifier on its line; the separator never starts a line.
 */
function SamvatsaraRow({ y, mode, unverified }: { y: YearInfo; mode: DayCtx['mode']; unverified: boolean }): React.JSX.Element {
  const { calc, display } = useApp()
  // A saṃvatsara is a Sanskrit name: IAST in English mode too (model/names `sanskritMode`), as the birth block writes it.
  const L = termLang(mode)
  const sm = sanskritMode(mode)
  const showKartikadi = y.samvatsaraKartikadi !== y.samvatsaraNorth
  return (
    <Row k={<span lang="sa-Latn">Saṃvatsara</span>} title="The year’s name in the 60-year cycle">
      <span className="it" title={SAMVATSARA_SOUTH_RULE}>
        <span lang={L}>{samvatsaraName(y.samvatsaraSouth, sm)}</span> <QualWord q={qual(REGION_WORDS.south, mode)} />
        <Sep />
      </span>
      <span className="it" title={SAMVATSARA_NORTH_RULE[calc.panchanga.samvatsara.north]}>
        <span lang={L}>{samvatsaraName(y.samvatsaraNorth, sm)}</span> <QualWord q={qual(REGION_WORDS.north, mode)} />
        {unverified && <Badge kind="unverified">Unverified</Badge>}
        {showKartikadi && <Sep />}
      </span>
      {showKartikadi && (
        <span className="it" title={`The Kārttikādi (Gujarati) Vikrama year ${fig(y.vsKartikadi, display)}, named (Vikrama + 8) in the 60-year cycle`}>
          <span lang={L}>{samvatsaraName(y.samvatsaraKartikadi, sm)}</span> <QualWord q={qual(ERA_WORDS.kartikadi, mode)} />
        </span>
      )}
    </Row>
  )
}

function CalendarKv({ c }: { c: DayCtx }): React.JSX.Element {
  const { p, mode } = c
  // Month, pakṣa, ṛtu and ayana names are Sanskrit: IAST in English mode too (model/names `sanskritMode`).
  const L = termLang(mode)
  const m = p.masa
  const y = p.year
  const north = unverifiedAt(p, 'panchanga §13.4')
  return (
    <dl className="kv">
      {m && (
        <>
          <Row k={<span lang="sa-Latn">Amānta</span>} title="The lunar month from new moon to new moon">
            <span lang={L}>{masaLabel(m.amanta.name, false, mode)}</span>
            <MonthFlags m={m.amanta} mode={mode} kshaya={m.amanta.kshayaFollows === true} />
          </Row>
          <Row k={<span lang="sa-Latn">Pūrṇimānta</span>} title="The lunar month from full moon to full moon">
            <span lang={L}>{masaLabel(m.purnimanta.name, false, mode)}</span>
            <MonthFlags m={m.purnimanta} mode={mode} kshaya={false} />
          </Row>
        </>
      )}
      {p.paksha && (
        <Row k={<span lang="sa-Latn">Pakṣa</span>}>
          <span lang={L}>{pakshaName(p.paksha, mode)}</span>
        </Row>
      )}
      {p.ritu && (
        <Row k={<span lang="sa-Latn">Ṛtu</span>}>
          <span lang={L}>{rituName(p.ritu, mode)}</span>
          {p.rituSystem && (
            <>
              {' '}
              <QualWord q={qual(RITU_SYSTEM_TRI[p.rituSystem], mode)} />
            </>
          )}
        </Row>
      )}
      {p.ayana && (
        <Row k={<span lang="sa-Latn">Ayana</span>}>
          <span lang={L}>{ayanaName(p.ayana, mode)}</span>
          {p.ayanaSystem && (
            <>
              {' '}
              <span className="t3">
                {ayanaSystemWords(p.ayanaSystem, p.ayana, mode).map((q, k) => (
                  <Fragment key={k}>
                    {k > 0 && ' '}
                    <span lang={q.lang}>{q.text}</span>
                  </Fragment>
                ))}
              </span>
            </>
          )}
        </Row>
      )}
      {y && (
        <>
          {/* The keys in IAST, as every key of this list (U5 f2 #4: in Devanagari mode शक, विक्रम and कलि stood among
              IAST keys, and their taller Devanagari line set the rows 1.5 px off the values' baselines). */}
          <Row k={<span lang="sa-Latn">{eraName('shaka', 'iast')}</span>}>
            <b className="num">{fig(y.shaka, c.d)}</b>
          </Row>
          <Row k={<span lang="sa-Latn">{eraName('vikrama', 'iast')}</span>} title="Vikrama saṃvat">
            <span className="it">
              <b className="num">{fig(y.vsChaitradi, c.d)}</b> <QualWord q={qual(ERA_WORDS.chaitradi, mode)} />
              {y.vsKartikadi !== y.vsChaitradi && <Sep />}
            </span>
            {y.vsKartikadi !== y.vsChaitradi && (
              <span className="it">
                <b className="num">{fig(y.vsKartikadi, c.d)}</b> <QualWord q={qual(ERA_WORDS.kartikadi, mode)} />
              </span>
            )}
          </Row>
          <Row k={<span lang="sa-Latn">{eraName('kali', 'iast')}</span>}>
            <b className="num">{fig(y.kali, c.d)}</b>
          </Row>
          <SamvatsaraRow y={y} mode={mode} unverified={north} />
        </>
      )}
    </dl>
  )
}
