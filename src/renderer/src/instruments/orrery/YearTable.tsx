/**
 * The Year scope's companion panel's body (IN-orrery §13.5; the host gives the panel and its title): PA3's amānta
 * months as a table, Māsa, the opening new moon, the saṃkrāntis in the month and the status with its decisive margin,
 * linked both ways with the spiral (T-LINK). It reads the card's own PA3 keys through the kit's cache, so the record is
 * asked once. Formatting and lookups only (D24).
 */
import { useMemo, useRef } from 'react'
import type { CalendarYear, DayPanchanga, Place } from '@shared/types'
import { None, SrText } from '../../components/ui'
import type { LabelMode } from '../../model/names'
import { ADHIKA_WORD, KSHAYA_MONTH_WORD, dayHolds, kshayaMonthTitle, qual, termLang } from '../../model/panchangaDay'
import type { ZoneSpec } from '../../model/time'
import { useApp } from '../../state'
import { LABEL, ORRERY_ID, pa3OutWords, useYearRecord } from './data'
import { standInText, type OrrNames } from './model'
import { orrNames, useNamePlace } from './names'
import { dayMonthAt, decisiveMargin, droppedText, marginParts, marginWords, marginsOf, monthAt, monthIn, monthStatusText, monthText, tableDates, type MonthRef } from './year'

export interface YearTableProps {
  tabId: string | null
  place: Place
  /** The place's clock, as the card names its instants with (one object while it holds). */
  zone: ZoneSpec
  /** The place's day record, or null (never another place's). */
  p: DayPanchanga | null
  t: number
  /** The month the spiral's hover links (REVEAL), and the ↑ / ↓ focus, each of its record (none in another's table). */
  link: MonthRef | null
  focus: MonthRef | null
  /** A row hovered, as a month of the table's record. */
  onRow: (m: MonthRef | null) => void
}

export function YearTable({ tabId, place, zone, p, t, link, focus, onRow }: YearTableProps): React.JSX.Element {
  const { api, calc, display, mode } = useApp()
  const ya = useYearRecord(api, tabId ?? ORRERY_ID, place, calc, t, true)
  const namePlace = useNamePlace(place)
  const n = useMemo(() => orrNames(display, mode, zone, namePlace), [display, mode, zone, namePlace])
  const y = ya.status === 'done' ? ya.y : null
  const at = y ? monthAt(y, t) : -1
  // the day's month by sunrise (the calendar lines'), marked where it is not the instant's (from a new moon to the next
  // sunrise: IN-orrery §13.5)
  const pt = p && dayHolds(p, t) ? p : null
  const day = y && pt ? dayMonthAt(y, pt) : -1
  // the spiral's link and focus in this record (review 3: a bare index named the new record's month of that index)
  const linkI = y ? monthIn(link, y) : null
  const focusI = y ? monthIn(focus, y) : null
  // the rows change with the instant's month, not with each step of the instant (T-PERF: a scrub re-renders no row)
  const rows = useMemo(() => (y ? <YearRows y={y} n={n} mode={mode} at={at} day={day} link={linkI} focus={focusI} /> : null), [y, n, mode, at, day, linkI, focusI])
  // the row last reported hovered (a pointer moving inside one row reports nothing again)
  const over = useRef<MonthRef | null>(null)
  // a fixed-size pending state (R-R): the box (`.orr-yt-b`) holds the tallest table's height, a kṣaya year's, from the
  // first paint, so the table landing moves nothing below it (review: the pending line was one line high, and the day
  // scroll moved 308 px down when PA3 landed); a shorter table leaves the rest of the box under its last month. The
  // pending line has no margin and the table's bleed (panchanga.css), so the box stands where the table does
  if (!y)
    return (
      <div className="orr-yt-b">
        <p className="t2">{ya.status === 'out' ? pa3OutWords(n).full : standInText(LABEL.pa3, ya.status === 'failed')}</p>
      </div>
    )
  const report = (m: MonthRef | null): void => {
    if (m?.start === over.current?.start && m?.i === over.current?.i) return
    over.current = m
    onRow(m)
  }
  const onOver = (e: React.PointerEvent<HTMLTableElement>): void => {
    const row = (e.target as Element).closest<HTMLElement>('tr[data-month]')
    report(row ? { start: y.start, i: Number(row.dataset.month) } : null)
  }
  return (
    <div className="orr-yt-b">
      <table className="orr-yt-t" onPointerOver={onOver} onPointerLeave={() => report(null)}>
        <caption className="orr-yt-c">
          <span className="num">{n.dateTime(y.start)}</span> to <span className="num">{n.dateTime(y.end)}</span> · {n.num(String(y.months.length))} lunations
        </caption>
        <thead>
          <tr>
            <th scope="col" lang="sa-Latn">
              Māsa
            </th>
            <th scope="col">New moon</th>
            <th scope="col" lang="sa-Latn">
              Saṃkrānti
            </th>
            <th scope="col">Status</th>
          </tr>
        </thead>
        {rows}
      </table>
    </div>
  )
}

/**
 * The table's body: a row per month, the instant's `.cur`, the day's month by sunrise `.day` where it is another (its
 * name underlined dashed, and said), the linked `.rv`, the focused `.fx`. The status terms are written in the label
 * mode's script, as the month names and the calendar lines (review 2: `अधिक ज्येष्ठ` beside a Latin `adhika`); each of
 * the status's two parts, and each date and time, is kept on one line (review 2: at 1280 every row broke a date). A
 * month-day keeps to its time or its sign too; the one date that carries its year may stand under them, so the table's
 * narrowest width fits the panel at 1280 (fix round 2: it stood 3 px past it).
 */
function YearRows({ y, n, mode, at, day, link, focus }: { y: CalendarYear; n: OrrNames; mode: LabelMode; at: number; day: number; link: number | null; focus: number | null }): React.JSX.Element {
  const dayOther = day >= 0 && day !== at
  // a month-day in the record's zone, the year on the first date of a new civil year (the caption gives the year's
  // bounds and the zone; each cell's title the full date)
  const md = tableDates(y, n)
  const withYear = (jd: number): boolean => md.get(jd) === n.date(jd)
  const ks = qual(KSHAYA_MONTH_WORD, mode)
  return (
    <tbody>
      {y.months.map((m, i) => {
        const name = monthText(m, n)
        const sk = y.sankrantis.filter((k) => k.jdUt > m.start && k.jdUt <= m.end)
        const g = decisiveMargin(y, m)
        const q = g ? marginParts(g, n) : null
        // the margins, and the kṣaya month's status in ruling C35's sentence, as the calendar lines' tag says it
        const title = [...marginsOf(y, m).map((x) => marginWords(x, n, true)), ...(m.kshayaFollows ? [kshayaMonthTitle(m.name)] : [])].join('; ')
        const isDay = dayOther && i === day
        const cls = [i === at ? 'cur' : '', isDay ? 'day' : '', i === link ? 'rv' : '', i === focus ? 'fx' : ''].filter(Boolean).join(' ')
        const rowTitle =
          i === at
            ? `The instant’s month${dayOther ? `; the day’s month by sunrise is ${monthStatusText(y.months[day]!, n)}` : ''}`
            : isDay
              ? `The day’s month by sunrise (the calendar lines’ month); the instant’s month is ${monthText(y.months[at]!, n)}, from its new moon at ${n.dateTime(y.months[at]!.start)}`
              : undefined
        return (
          <tr key={m.start} data-month={i} className={cls || undefined} aria-current={i === at ? 'true' : undefined} title={rowTitle}>
            <th scope="row" className={m.adhika || m.kshayaFollows ? 'orr-yt-st' : undefined}>
              <span lang={n.langOf(name)}>{name}</span>
              {isDay && <SrText>, the day’s month by sunrise</SrText>}
            </th>
            <td className={withYear(m.start) ? 'num' : 'num orr-yt-nw'} title={`New moon ${n.dateTime(m.start)}`}>
              <span className="orr-yt-nw">{md.get(m.start)}</span> {n.time(m.start)}
            </td>
            <td>
              {sk.length ? (
                sk.map((k) => (
                  <span key={k.sign} className={withYear(k.jdUt) ? 'orr-yt-s' : 'orr-yt-s orr-yt-nw'} title={`${n.sign(k.sign)} saṃkrānti ${n.dateTime(k.jdUt)}`}>
                    <span lang={n.signLang(false)}>{n.sign(k.sign)}</span> <span className="num orr-yt-nw">{md.get(k.jdUt)}</span>
                  </span>
                ))
              ) : (
                <None title="No saṃkrānti in this lunation: adhika" />
              )}
            </td>
            <td title={title || undefined}>
              {!m.adhika && !m.kshayaFollows && <None title="One saṃkrānti in this lunation: neither adhika nor kṣaya" />}
              {(m.adhika || m.kshayaFollows) && (
                <span className="orr-yt-nw">
                  {m.adhika ? <span lang={termLang(mode)}>{ADHIKA_WORD[mode]}</span> : <span lang={ks.lang}>{ks.text}</span>}
                  {q && (
                    <>
                      {' · '}
                      <span className="num">{q.h} h</span>
                    </>
                  )}
                </span>
              )}
              {q && (
                <>
                  {' '}
                  <span className="orr-yt-nw">
                    {q.rel} <span lang={n.signLang(false)}>{q.sign}</span>
                  </span>
                </>
              )}
              {m.kshayaFollows && (
                <span className="orr-yt-o">
                  <span lang={n.langOf(droppedText(m, n))}>{droppedText(m, n)}</span> omitted
                </span>
              )}
            </td>
          </tr>
        )
      })}
    </tbody>
  )
}
