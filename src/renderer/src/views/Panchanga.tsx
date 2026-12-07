/**
 * Day pañcāṅga for any date and place (panchanga §16; layout display §8.3): every element that starts in the
 * sunrise-to-sunrise day with its end time and "then" the next, kālams and abhijit as HH:MM–HH:MM, the 24 horās
 * and the choghaḍiyā. All values are the engine's; the UI only formats.
 */
import { useEffect, useState } from 'react'
import type { ChartResult, DayPanchanga, Place, TimeSpan } from '@shared/types'
import { unwrap, errorText } from '../api'
import { panchangaTimeFormatter } from '../components/PanchangaBlock'
import { PlaceSearch, placeLabel } from '../components/PlaceSearch'
import { Chevron, Graha, Nm, Panel } from '../components/ui'
import { karanaLabel, masaLabel, nakshatraName, SAMVATSARA_NAMES, signName, tithiLabel, varaLabel, yogaLabel } from '../model/names'
import { civilDate, dayPanchangaZone, shiftCivilDate, type ZoneSpec } from '../model/time'
import { useApp, useNow } from '../state'
import { Warnings } from './Overview'

function Then(): React.JSX.Element {
  return (
    <span className="then">
      {' '}
      <Chevron dir="right" size={8} /> then{' '}
    </span>
  )
}

export function PanchangaView({ chart }: { chart: ChartResult | null }): React.JSX.Element {
  const { api, calc, notify } = useApp()
  const now = useNow()
  const [place, setPlace] = useState<Place | null>(chart?.input.place ?? null)
  const zone: ZoneSpec | null = place ? { kind: 'iana', zone: place.tz, label: place.tz } : null
  const [date, setDate] = useState(() => civilDate(now, zone ?? { kind: 'fixed', offsetMinutes: 0, label: 'UTC' }))
  const [data, setData] = useState<{ key: string; value: DayPanchanga } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const key = place ? `${date}|${place.lat}|${place.lon}|${place.tz}|${JSON.stringify(calc)}` : ''

  useEffect(() => {
    if (!place || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return
    let alive = true
    api
      .dayPanchanga({ date, place, settings: calc })
      .then((r) => {
        if (!alive) return
        setData({ key, value: unwrap(r) })
        setError(null)
      })
      .catch((e: unknown) => {
        if (!alive) return
        setError(errorText(e))
        notify(`Pañcāṅga failed: ${errorText(e)}`, 'error')
      })
    return () => {
      alive = false
    }
  }, [api, calc, date, place, key, notify])

  const shiftDay = (n: number): void => {
    const next = shiftCivilDate(date, n) // null while the field holds an incomplete / invalid date
    if (next !== null) setDate(next)
  }

  const p = data && data.key === key ? data.value : null

  return (
    <div className="panchanga-view">
      <div className="toolbar">
        <div className="field">
          <label htmlFor="pv-date">Date</label>
          <div className="row">
            <button type="button" className="btn small" onClick={() => shiftDay(-1)} aria-label="Previous day">
              <Chevron dir="left" />
            </button>
            <input id="pv-date" type="text" inputMode="numeric" value={date} onChange={(e) => setDate(e.target.value)} placeholder="YYYY-MM-DD" />
            <button type="button" className="btn small" onClick={() => shiftDay(1)} aria-label="Next day">
              <Chevron dir="right" />
            </button>
            <button type="button" className="btn small" onClick={() => setDate(civilDate(now, zone ?? { kind: 'fixed', offsetMinutes: 0, label: 'UTC' }))}>
              Today
            </button>
          </div>
        </div>
        <div className="field grow">
          <PlaceSearch label="Place" value={place} onPick={setPlace} id="pv-place" />
        </div>
        {chart && place !== chart.input.place && (
          <button type="button" className="btn small" onClick={() => setPlace(chart.input.place)}>
            Use birthplace
          </button>
        )}
      </div>
      {!place && <p className="muted">Choose a place.</p>}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {p && <DayPanchangaBody p={p} zone={dayPanchangaZone(p)} />}
      {place && !p && !error && <p className="muted">Computing…</p>}
      {p && (
        <p className="muted small">
          {placeLabel(p.place)} · times in {dayPanchangaZone(p).label} · sunrise: {p.sunriseDefinition} · {p.ayanamsaMode}
        </p>
      )}
    </div>
  )
}

function DayPanchangaBody({ p, zone }: { p: DayPanchanga; zone: ZoneSpec }): React.JSX.Element {
  const { display, mode, calc } = useApp()
  const t = panchangaTimeFormatter(zone, p.date, display)
  const ts = panchangaTimeFormatter(zone, p.date, display, true)
  const span = (s: TimeSpan | null): string => (s ? `${t(s.start)}–${t(s.end)}` : '—')
  const upto = (end: number, pastNext: boolean): React.JSX.Element => (
    <span className="upto">
      upto {t(end)}
      {pastNext && <span className="muted small"> (beyond next sunrise)</span>}
    </span>
  )
  const masaShow = calc.panchanga.masa.display
  return (
    <div className="two-col">
      <Panel title={`Pañcāṅga ${p.date}`}>
        <dl className="panchanga-dl">
          <dt>
            <Nm mode="iast">Vāra</Nm>
          </dt>
          <dd>
            {p.vara ? (
              <>
                <Nm>{varaLabel(p.vara.index, mode)}</Nm> <Graha code={p.vara.lord} full={false} />
              </>
            ) : (
              <span className="muted">undefined (no sunrise)</span>
            )}
          </dd>
          <dt>
            <Nm mode="iast">Tithi</Nm>
          </dt>
          <dd>
            {p.tithi.map((x, i) => (
              <span key={i}>
                {i > 0 && <Then />}
                <Nm>{tithiLabel(x.index + 1, mode)}</Nm> {upto(x.end, x.pastNextSunrise)}
                {x.kshaya && <span className="muted small"> (kṣaya)</span>}
              </span>
            ))}
            {p.tithiVriddhi && <span className="muted small"> (vṛddhi)</span>}
          </dd>
          <dt>
            <Nm mode="iast">Nakṣatra</Nm>
          </dt>
          <dd>
            {p.nakshatra.map((x, i) => (
              <span key={i}>
                {i > 0 && <Then />}
                <Nm>{nakshatraName(x.index, display)}</Nm> <Graha code={x.lord} full={false} /> {upto(x.end, x.pastNextSunrise)}
              </span>
            ))}
          </dd>
          <dt>
            <Nm mode="iast">Yoga</Nm>
          </dt>
          <dd>
            {p.yoga.map((x, i) => (
              <span key={i}>
                {i > 0 && <Then />}
                <Nm>{yogaLabel(x.index, mode)}</Nm> {upto(x.end, x.pastNextSunrise)}
              </span>
            ))}
          </dd>
          <dt>
            <Nm mode="iast">Karaṇa</Nm>
          </dt>
          <dd>
            {p.karana.map((x, i) => (
              <span key={i}>
                {i > 0 && <Then />}
                <Nm>{karanaLabel(x.name, mode)}</Nm> {upto(x.end, x.pastNextSunrise)}
              </span>
            ))}
          </dd>
          <dt>Sunrise / Sunset</dt>
          <dd className="num">
            {ts(p.sun.sunrise)} / {ts(p.sun.sunset)}
          </dd>
          <dt>Next sunrise</dt>
          <dd className="num">{ts(p.sun.nextSunrise)}</dd>
          <dt>
            <Nm mode="iast">Candra rāśi</Nm>
          </dt>
          <dd>
            {p.moonRashi.map((x, i) => (
              <span key={i}>
                {i > 0 && <Then />}
                <Nm>{signName(x.index, mode)}</Nm> <span className="upto">upto {t(x.end)}</span>
              </span>
            ))}
          </dd>
          <dt>
            <Nm mode="iast">Sūrya rāśi</Nm>
          </dt>
          <dd>
            <Nm>{signName(p.sunRashi.index, mode)}</Nm>
            {p.sunRashi.sankrantiToday !== null && <span className="muted"> (saṅkrānti at {t(p.sunRashi.sankrantiToday)})</span>}
          </dd>
          {p.masa && (
            <>
              <dt>Lunar month</dt>
              <dd>
                {masaShow !== 'purnimanta' && (
                  <span>
                    <Nm>{masaLabel(p.masa.amanta.name, p.masa.amanta.adhika, mode)}</Nm> <span className="muted">(amānta)</span>
                  </span>
                )}
                {masaShow === 'both' && ', '}
                {masaShow !== 'amanta' && (
                  <span>
                    <Nm>{masaLabel(p.masa.purnimanta.name, p.masa.purnimanta.adhika, mode)}</Nm> <span className="muted">(pūrṇimānta)</span>
                  </span>
                )}
              </dd>
            </>
          )}
          {p.year && (
            <>
              <dt>
                <Nm mode="iast">Saṃvat</Nm>
              </dt>
              <dd>
                Vikrama {p.year.vsChaitradi} · Śaka {p.year.shaka} · {SAMVATSARA_NAMES[p.year.samvatsaraNorth] ?? '?'} <span className="muted">(north)</span> /{' '}
                {SAMVATSARA_NAMES[p.year.samvatsaraSouth] ?? '?'} <span className="muted">(south)</span>
              </dd>
            </>
          )}
          {p.ayana && (
            <>
              <dt>
                <Nm mode="iast">Ayana / Ṛtu</Nm>
              </dt>
              <dd>
                {p.ayana === 'uttarayana' ? 'Uttarāyaṇa' : 'Dakṣiṇāyana'} / {p.ritu}
              </dd>
            </>
          )}
        </dl>
      </Panel>
      <div>
        <Panel title="Periods of the day">
          <dl className="panchanga-dl">
            <dt>
              <Nm mode="iast">Rāhu kālam</Nm>
            </dt>
            <dd className="num">{span(p.rahuKalam)}</dd>
            <dt>
              <Nm mode="iast">Yamagaṇḍa</Nm>
            </dt>
            <dd className="num">{span(p.yamaganda)}</dd>
            <dt>
              <Nm mode="iast">Gulika kālam</Nm>
            </dt>
            <dd className="num">{span(p.gulikaKalam)}</dd>
            <dt>
              <Nm mode="iast">Abhijit</Nm>
            </dt>
            <dd className="num">{p.abhijit ? span(p.abhijit) : <span className="muted">none today</span>}</dd>
          </dl>
        </Panel>
        {p.horas.length > 0 && (
          <Panel title="Horās (panchanga §15.4)">
            <table className="data-table compact">
              <thead>
                <tr>
                  <th scope="col" className="num">#</th>
                  <th scope="col">Lord</th>
                  <th scope="col" className="num">From–to</th>
                </tr>
              </thead>
              <tbody>
                {p.horas.map((h, i) => (
                  <tr key={i} className={i === 12 ? 'row-break' : undefined}>
                    <td className="num">{i < 12 ? `D${i + 1}` : `N${i - 11}`}</td>
                    <td>
                      <Graha code={h.lord} />
                    </td>
                    <td className="num">{span(h)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Panel>
        )}
        {p.choghadiya && (
          <Panel title="Choghaḍiyā">
            <table className="data-table compact">
              <thead>
                <tr>
                  <th scope="col">Day</th>
                  <th scope="col" className="num">From–to</th>
                  <th scope="col">Night</th>
                  <th scope="col" className="num">From–to</th>
                </tr>
              </thead>
              <tbody>
                {p.choghadiya.day.map((d, i) => {
                  const n = p.choghadiya?.night[i]
                  return (
                    <tr key={i}>
                      <td>
                        {d.name} <Graha code={d.lord} full={false} />
                      </td>
                      <td className="num">{span(d)}</td>
                      <td>
                        {n ? (
                          <>
                            {n.name} <Graha code={n.lord} full={false} />
                          </>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="num">{n ? span(n) : '—'}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </Panel>
        )}
        <Warnings list={p.warnings} />
      </div>
    </div>
  )
}
