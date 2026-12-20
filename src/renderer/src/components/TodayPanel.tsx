/**
 * Home · Today · Pañcāṅga (DESIGN §5 Today, reference 01-home; plan-redesign §3.4): the Vedic day holding now at the
 * home place (`display.home.place`, else the place the caller passes, e.g. the last opened chart's): the header with
 * the now chip, the date in display type and the vāra line; the day scroll; the limb list; the kāla grid; the
 * choghaḍiyā; the calendar lines. A flex column of `flex: none` children; with the whole day (its scroll) the spare
 * height is shared between the sections (`justify-content: space-between`), and a day without its scroll packs from
 * the top (`.nosun`, U5 f4), so a polar day never floats its few sections in voids (404 px wide in the Home column;
 * padding 16 / 20 / 14), and says why inline where the scroll would stand: the engine's SUNRISE_POLAR (`todayNotes`).
 *
 * "Today" is the record the engine gives for now (panchanga §15.14 `vedicDayPanchanga`: the day request with the
 * instant, `useTodaySource`; U5 f4): before sunrise the Vedic day that began on the date before; on a date with no
 * sunrise of its own the day from local mean midnight, which late in the evening can be the next date's; between that
 * midnight and the first sunrise after a polar night the date's record without a sunrise (Tromsø 2027-01-19 before
 * 11:44), whose window holds now. The note under the vāra line says when the day is not now's civil date
 * (`DayShiftNote`: `Before sunrise on 9 December: the Vedic day of 8 December`), so its heading and the time bar's civil
 * Now never disagree without a word. The panel asks again the moment now leaves the day shown and keeps that day
 * showing while the next is in flight (stale-while-revalidate, P8).
 */
import { useEffect, useId, useMemo, useRef, useState, type RefObject } from 'react'
import type { JyotishApi } from '@shared/api'
import type { CalcSettings, DayPanchanga, HomePlace, Place } from '@shared/types'
import { ENGINE_CACHE, type EngineRequest } from '../instruments/kit/cache'
import { dayRequest, ORRERY_ID } from '../instruments/orrery/data'
import { Icon } from './Icon'
import { PlaceSearch, placeLabel } from './PlaceSearch'
import { ChoghadiyaStrip } from './Choghadiya'
import { DayScroll } from './DayScroll'
import { ChoghadiyaHead, DayCalendar, DayKalas, DayLimbs, DayShiftNote, DayWarnings, ErrorWell, NoteText, VaraLine, dayCtx, dayNotes, fig, longCivilDate, wallClock, type DayNote } from './DayParts'
import { SUNRISE_FULL, dayNoteText, todayKey } from '../model/panchangaDay'
import { useDelayed, useSwr } from '../model/swr'
import { dayPanchangaZone } from '../model/time'
import { useApp, useNow } from '../state'

/** The five stored fields of a home place (the settings schema rejects any other key). */
export function homePlaceOf(p: Place): HomePlace {
  return { name: p.name, lat: p.lat, lon: p.lon, elevation: p.elevation, tz: p.tz }
}

/**
 * The record's notes on Home (U5 f4): a day without its scroll (no sunrise, or no next sunrise) says why inline, the
 * engine's SUNRISE_POLAR (W4: its message, no copy of ours) in the view's caution callout (`DayWarnings`) where the
 * scroll would stand; the chip keeps the rest. A day with its scroll keeps every note behind the chip.
 */
export function todayNotes(notes: readonly DayNote[], scroll: boolean): { inline: DayNote[]; chip: DayNote[] } {
  const polar = (n: DayNote): boolean => !scroll && n.code === 'SUNRISE_POLAR' && n.severity !== 'info'
  return { inline: notes.filter(polar), chip: notes.filter((n) => !polar(n)) }
}

const placeKey = (p: Pick<Place, 'lat' | 'lon' | 'tz' | 'elevation'>): string => `${p.lat},${p.lon},${p.elevation},${p.tz}`

/** A request key and its fetch, for the caller's own `useSwr` (one request sequence per surface). */
export interface TodaySource {
  /** Null without a place. */
  key: string | null
  fetch: () => Promise<DayPanchanga>
  /** The record holding now at this place under these settings, once it has come; else null. */
  today: DayPanchanga | null
  /** The record last answered at this place under these settings, holding now or not; else null. */
  last: DayPanchanga | null
}

/**
 * The pure part of `useTodaySource` (unit-tested without a DOM): at `now`, with `mine` the record last answered at this
 * place under these settings (`null`: none yet; `scope` null: no place), the request key (`todayKey`) and its fetch: the
 * record in hand while it holds now, else one request for the instant (`ask`), kept (`keep`) before it is returned, so
 * the key that then moves to the held record finds it in hand and asks nothing.
 */
export function todaySource(scope: string | null, mine: DayPanchanga | null, now: number, ask: (instant: number) => Promise<DayPanchanga>, keep: (r: DayPanchanga) => void): TodaySource {
  const k = todayKey(mine, now)
  const held = k.held ? mine : null
  return {
    key: scope === null ? null : `today|${scope}|${k.key}`,
    today: held,
    last: mine,
    fetch: async () => {
      if (held) return held
      const r = await ask(now)
      keep(r)
      return r
    },
  }
}

/**
 * The day request `useTodaySource` sends, through the kit's cache on the view route: the Orrery's own (`dayRequest`,
 * keyed by the tab, the place, the settings and the instant, its series `Day record`), so the host and the Orrery read
 * one entry for an instant both ask, and the e2e's cold start clears it (IK.md §13). A hold keeps the entry pending for
 * the Orrery's card, which reads it; `useTodaySource` awaits the request's own answer, which no hold delays (U5 §3).
 * `tabId` null (Home, or a caller that names no tab) keys it as the Orrery keys a request of no tab. With `coalesceKey`
 * its call carries that key, so a newer day the same surface asks supersedes it in the engine (Port-C wave 4 review 1:
 * the follow mode's day went to the engine past the cache, so nothing could share it).
 */
export function todayRequest(api: JyotishApi, tabId: string | null, place: Place, settings: CalcSettings, instant: number, coalesceKey?: string): EngineRequest<DayPanchanga> {
  const keyed: JyotishApi = coalesceKey ? { ...api, dayPanchanga: (req) => api.dayPanchanga({ ...req, coalesceKey }) } : api
  return dayRequest(keyed, tabId ?? ORRERY_ID, place, settings, instant)
}

/**
 * The day holding now at `place` (panchanga §15.14: the day request with the instant returns the record whose window
 * holds it, whatever date it is named for): the engine decides the day, the renderer never re-derives it (U5 f4: the
 * renderer read the day from the sun times by date and, between local mean midnight and the first sunrise after a polar
 * night, showed a record whose window did not hold now). Asked for once and kept while it holds now (`todayKey`); asked
 * again, with the new instant, the moment now leaves it; a record already in hand is never asked for again, so a cold
 * mount makes one request (`todaySource`), through the kit's cache (`todayRequest`; `tabId` the chart tab the caller
 * shows in, null on Home). One rule for Home's Today panel and the Pañcāṅga view following the clock.
 */
export function useTodaySource(place: Place | null, now: number, coalesceKey?: string, tabId: string | null = null): TodaySource {
  const { api, calc } = useApp()
  const calcKey = useMemo(() => JSON.stringify(calc), [calc])
  const scope = place ? `${placeKey(place)}|${calcKey}` : null
  // The last record answered per place and settings (the newest four), so a late answer for another place never
  // replaces this one's.
  const [last, setLast] = useState<Record<string, DayPanchanga>>({})
  return todaySource(
    scope,
    scope === null ? null : (last[scope] ?? null),
    now,
    (instant) => ENGINE_CACHE.request(todayRequest(api, tabId, place as Place, calc, instant, coalesceKey)),
    (r) => {
      if (scope !== null) setLast((m) => Object.fromEntries([...Object.entries(m).filter(([x]) => x !== scope).slice(-3), [scope, r]]))
    },
  )
}

export function TodayPanel({ fallbackPlace = null }: { fallbackPlace?: Place | null }): React.JSX.Element {
  const { display, mode, setDisplay, announce, calc } = useApp()
  const nowRaw = useNow()
  const place: Place | null = display.home.place ?? fallbackPlace
  const src = useTodaySource(place, nowRaw)
  const swr = useSwr(src.key, src.fetch)
  const p = swr.value
  const updating = useDelayed(swr.pending && p !== null ? swr.key : null, 150)
  const [notesOpen, setNotesOpen] = useState(false)
  const notesId = useId()
  // A home place picked here replaces the picker with the day: the focus goes to the panel's title (it stays mounted
  // through the switch), never to <body>.
  const titleRef = useRef<HTMLSpanElement>(null)
  const focusTitle = useRef(false)
  useEffect(() => {
    if (!focusTitle.current || !place) return
    focusTitle.current = false
    titleRef.current?.focus()
  })

  if (!place) {
    // No home place and no chart to fall back on: the prompt and the picker stand at the panel's optical centre (U5 QA
    // #28: not a line at the top of an empty column), and a pick sets the home place.
    return (
      <aside className="today view-panchanga noplace" aria-label="Today">
        <TodayHead nowText={null} titleRef={titleRef} />
        <div className="today-set">
          {/* DESIGN §5 Empty state: a sunken well with a faint ring, an icon and the sentence that names the key. */}
          <div className="empty-well">
            <Icon name="sun" size={16} />
            <p>Choose a home place below to see the day’s pañcāṅga here; Pañcāṅga and Transits start from it too.</p>
          </div>
          <PlaceSearch
            label="Home place"
            value={null}
            onPick={(x) => {
              focusTitle.current = true
              setDisplay({ home: { place: homePlaceOf(x) } })
              announce(`${placeLabel(x)} is now the home place`)
            }}
            id="today-home"
          />
        </div>
      </aside>
    )
  }
  const c = p ? dayCtx(p, nowRaw, dayPanchangaZone(p), mode, display, calc.panchanga.masa.display) : null
  const allNotes = p ? dayNotes(p, calc.panchanga.nearBoundarySeconds, display.format.numerals) : []
  // The head carries one more line when the day is not now's civil date (`DayShiftNote`); the short window makes room
  // for it (panchanga.css).
  const noted = c !== null && p !== null && dayNoteText(p, c.now, c.zone, display.format.numerals) !== null
  // A day without its scroll (no sunrise, or no next sunrise: polar days) packs from the top (U5 f4).
  const scroll = p !== null && p.sun.sunrise !== null && p.sun.nextSunrise !== null
  const { inline, chip: notes } = todayNotes(allNotes, scroll)
  return (
    <aside className={`today view-panchanga${updating ? ' stale' : ''}${swr.error && !p ? ' failed' : ''}${noted ? ' before-sr' : ''}${p && !scroll ? ' nosun' : ''}`} aria-label="Today" aria-busy={swr.pending}>
      <TodayHead
        titleRef={titleRef}
        notes={notes.length ? { notes, open: notesOpen, id: notesId, toggle: () => setNotesOpen((o) => !o) } : null}
        nowText={
          c ? (
            // One flex item: the clock and the zone keep a word space, not the chip's 6 px gap.
            <span>
              {wallClock(nowRaw, c)} {c.zoneName}
            </span>
          ) : null
        }
      >
        {c && p && (
          <>
            <div className="date">{longCivilDate(p.date, display.format.numerals)}</div>
            <VaraLine c={c} place={p.place.name} sunriseTitle={`Sunrise: ${SUNRISE_FULL[p.sunriseDefinition]}`} />
            <DayShiftNote c={c} />
          </>
        )}
        {notesOpen && notes.length > 0 && (
          <ul id={notesId} className="today-notes">
            {notes.map((n, i) => (
              <li key={i} className={n.severity}>
                <NoteText text={n.text} />
              </li>
            ))}
          </ul>
        )}
        {updating && (
          <span className="updating" role="status">
            Updating…
          </span>
        )}
      </TodayHead>
      {swr.error && !p && (
        <ErrorWell onRetry={swr.retry}>
          Today’s pañcāṅga could not be computed ({swr.error}). Try again, or choose another home place in Settings.
        </ErrorWell>
      )}
      {c && p && (
        <>
          {/* The scroll runs sunrise to next sunrise: a day without either end has none (U5 f1 item 2). */}
          {scroll ? <DayScroll p={p} now={c.now} zone={c.zone} mode={mode} d={display} /> : <DayWarnings notes={inline} />}
          <DayLimbs c={c} />
          <DayKalas c={c} />
          {p.choghadiya && (
            <div className="chog">
              <ChoghadiyaHead c={c} />
              <ChoghadiyaStrip p={p} now={c.now} zone={c.zone} mode={mode} d={display} />
            </div>
          )}
          <DayCalendar c={c} />
        </>
      )}
    </aside>
  )
}

/** The compact notes button of the Home panel: the day record's warnings (D22), listed under the vāra line when open. */
interface NotesToggle {
  notes: readonly DayNote[]
  open: boolean
  id: string
  toggle: () => void
}

function TodayHead({ nowText, notes = null, titleRef, children }: { nowText: React.ReactNode; notes?: NotesToggle | null; titleRef: RefObject<HTMLSpanElement | null>; children?: React.ReactNode }): React.JSX.Element {
  const { display } = useApp()
  const warn = notes?.notes.some((n) => n.severity !== 'info') ?? false
  return (
    <div className="today-h">
      <div className="top">
        <Icon name="sun" size={12} />
        {/* A focus target for the panel (tabIndex −1: not a tab stop), e.g. after a home place is picked here. */}
        <span ref={titleRef} className="today-title" tabIndex={-1}>
          Today · <span lang="sa-Latn">Pañcāṅga</span>
        </span>
        {notes && (
          <button
            type="button"
            className={`today-note${warn ? ' warn' : ''}`}
            aria-expanded={notes.open}
            aria-controls={notes.id}
            aria-label={`${notes.notes.length === 1 ? '1 note' : `${notes.notes.length} notes`} on this day${warn ? ', with a caution' : ''}`}
            title={notes.notes.map((n) => n.text).join('\n')}
            onClick={notes.toggle}
          >
            <Icon name={warn ? 'warn' : 'info'} size={11} />
            <span className="num">{fig(notes.notes.length, display)}</span>
          </button>
        )}
        {nowText && (
          <span className="now">
            <span className="nowdot" aria-hidden="true" />
            {nowText}
          </span>
        )}
      </div>
      {children}
    </div>
  )
}
