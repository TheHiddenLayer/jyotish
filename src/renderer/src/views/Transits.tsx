/**
 * Transits (gochara, display §9.4–9.5): the engine computes a chart for the scrubbed instant (same place and settings,
 * time given in UTC) and the UI overlays it on the natal D1 and on the nakṣatra wheel's innermost ring.
 *
 * The IPC contract has no dedicated transit method, so the transit chart is `computeChart` at a fixed UTC offset of 0.
 */
import { useEffect, useState } from 'react'
import type { ChartInput, ChartResult } from '@shared/types'
import { PLANET_IDS } from '@shared/types'
import { unwrap, errorText } from '../api'
import { ChartView } from '../components/ChartView'
import { NakshatraWheel } from '../components/NakshatraWheel'
import { useLongitudeFormatter } from '../components/PlanetTable'
import { Chevron, Graha, Nm, Panel } from '../components/ui'
import { houseOfSign } from '../model/geometry'
import { nakshatraName, signName } from '../model/names'
import { fmtDateTime, jdToMs, msToJd, systemZone } from '../model/time'
import { useApp, useNow } from '../state'

export function transitInput(natal: ChartInput, jdUt: number): ChartInput {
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
    place: natal.place,
    timeMode: 'fixedOffset',
    fixedOffsetMinutes: 0,
    offsetChoice: null,
  }
}

/** Transit chart for an instant (null while loading or on failure). */
export function useTransitChart(natal: ChartResult | null, jdUt: number): { chart: ChartResult | null; error: string | null } {
  const { api } = useApp()
  const [state, setState] = useState<{ key: string; chart: ChartResult | null; error: string | null }>({ key: '', chart: null, error: null })
  const minute = Math.floor(jdToMs(jdUt) / 60000)
  const key = natal ? `${natal.time.jdUt}|${minute}|${JSON.stringify(natal.settings)}` : ''
  useEffect(() => {
    if (!natal) return
    let alive = true
    api
      .computeChart({ input: transitInput(natal.input, msToJd(minute * 60000)), settings: natal.settings })
      .then((r) => {
        if (alive) setState({ key, chart: unwrap(r), error: null })
      })
      .catch((e: unknown) => {
        if (alive) setState({ key, chart: null, error: errorText(e) })
      })
    return () => {
      alive = false
    }
  }, [api, natal, minute, key])
  return state.key === key ? { chart: state.chart, error: state.error } : { chart: null, error: null }
}

function toLocalInput(jd: number): string {
  const d = new Date(jdToMs(jd))
  const p = (n: number): string => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`
}

export function Transits({ chart }: { chart: ChartResult }): React.JSX.Element {
  const { display, mode } = useApp()
  const now = useNow()
  const [jd, setJd] = useState<number | null>(null)
  const at = jd ?? now
  const { chart: transit, error } = useTransitChart(chart, at)
  const fmt = useLongitudeFormatter()
  const zone = systemZone()
  const step = (days: number): void => setJd(at + days)
  const moonSign = chart.bodies.Mo.sign
  return (
    <div className="transits">
      <div className="toolbar">
        <div className="field">
          <label htmlFor="tr-at">Transit instant (system time)</label>
          <div className="row">
            <button type="button" className="btn small" onClick={() => step(-30)} aria-label="Back 30 days">
              <Chevron dir="left" />
              <Chevron dir="left" />
            </button>
            <button type="button" className="btn small" onClick={() => step(-1)} aria-label="Back one day">
              <Chevron dir="left" />
            </button>
            <input
              id="tr-at"
              type="datetime-local"
              value={toLocalInput(at)}
              onChange={(e) => {
                const ms = new Date(e.target.value).getTime()
                if (Number.isFinite(ms)) setJd(msToJd(ms))
              }}
            />
            <button type="button" className="btn small" onClick={() => step(1)} aria-label="Forward one day">
              <Chevron dir="right" />
            </button>
            <button type="button" className="btn small" onClick={() => step(30)} aria-label="Forward 30 days">
              <Chevron dir="right" />
              <Chevron dir="right" />
            </button>
            <button type="button" className="btn small" onClick={() => setJd(null)} disabled={jd === null}>
              Now
            </button>
          </div>
          <span className="muted small num">
            {fmtDateTime(at, zone, display)} {zone.label}
          </span>
        </div>
      </div>
      {error && (
        <p className="error" role="alert">
          Transit chart failed: {error}
        </p>
      )}
      <div className="chart-pair">
        <ChartView chart={chart} varga="D1" chartId="tr-D1" title="D1 + transits" subtitle={chart.input.name} transit={transit} forceOverlay />
        <NakshatraWheel natal={chart} transit={transit} title={`Nakṣatra wheel for ${chart.input.name} with transits`} />
      </div>
      {transit && (
        <Panel title="Transit positions">
          <table className="data-table">
            <thead>
              <tr>
                <th scope="col">Graha</th>
                <th scope="col" className="num">Longitude</th>
                <th scope="col">Nakṣatra</th>
                <th scope="col" className="num" title="House counted from the natal lagna sign (whole sign)">From lagna</th>
                <th scope="col" className="num" title="House counted from the natal Moon sign (gochara)">From Moon</th>
                <th scope="col">Flags</th>
              </tr>
            </thead>
            <tbody>
              {PLANET_IDS.map((p) => {
                const b = transit.bodies[p]
                return (
                  <tr key={p}>
                    <th scope="row">
                      <Graha code={p} />
                    </th>
                    <td className="num">{fmt(b.lon)}</td>
                    <td>
                      <Nm>{nakshatraName(b.nakshatra.index, display)}</Nm> {b.nakshatra.pada}
                    </td>
                    <td className="num">
                      {houseOfSign(b.sign + 1, chart.lagna.sign + 1)} <span className="muted small">(<Nm>{signName(b.sign, mode)}</Nm>)</span>
                    </td>
                    <td className="num">{houseOfSign(b.sign + 1, moonSign + 1)}</td>
                    <td>{b.retrograde && (p !== 'Ra' && p !== 'Ke' ? true : transit.settings.core.nodes.type === 'true' || display.markers.nodesRetro) ? 'R' : ''}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </Panel>
      )}
    </div>
  )
}
