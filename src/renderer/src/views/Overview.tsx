/**
 * Overview: D1 and D9 side by side with synchronised selection (display §9.3), the planet table (§8.1), the birth
 * pañcāṅga (§8.3) and the running daśā.
 */
import { formatDms } from '@shared/format'
import type { ChartResult, ChartWarning } from '@shared/types'
import { ChartView } from '../components/ChartView'
import { CurrentDasha } from '../components/Dasha'
import { PanchangaBlock } from '../components/PanchangaBlock'
import { PlanetTable } from '../components/PlanetTable'
import { Panel } from '../components/ui'
import { chartZone, displayZone, fmtDateTime, formatOffset } from '../model/time'
import { vargaTitle } from '../model/vargaNames'
import { useApp } from '../state'

export function ChartHeader({ chart }: { chart: ChartResult }): React.JSX.Element {
  const { display } = useApp()
  const zone = chartZone(chart.input, chart.time)
  const { place } = chart.input
  const lat = `${formatDms(Math.abs(place.lat))}${place.lat >= 0 ? 'N' : 'S'}`
  const lon = `${formatDms(Math.abs(place.lon))}${place.lon >= 0 ? 'E' : 'W'}`
  return (
    <div className="chart-header">
      <h1 className="chart-name">{chart.input.name}</h1>
      <p className="chart-meta">
        <span className="num">{fmtDateTime(chart.time.jdUt, zone, display, true)}</span> <span className="muted">({zone.label}{chart.time.offsetMinutes !== null && zone.kind === 'iana' ? `, ${formatOffset(chart.time.offsetMinutes)}` : ''})</span>
        {' · '}
        {place.name} <span className="muted num">{lat} {lon}</span>
        {' · '}
        <span title="Ayanāṃśa shown per core.ayanamsa.display">
          {chart.ayanamsa.mode} <span className="num">{formatDms(chart.ayanamsa.displayDeg)}</span>
        </span>
        {' · '}
        <span className="muted">{chart.settings.core.nodes.type} nodes</span>
        {chart.meta.topocentric && (
          <>
            {' · '}
            <strong>Topocentric</strong>
          </>
        )}
      </p>
    </div>
  )
}

export function Warnings({ list }: { list: readonly ChartWarning[] }): React.JSX.Element | null {
  if (!list.length) return null
  return (
    <details className="warnings" open={list.some((w) => w.severity !== 'info')}>
      <summary>
        {list.length} note{list.length === 1 ? '' : 's'} from the engine
      </summary>
      <ul>
        {list.map((w, i) => (
          <li key={i} className={`warn-${w.severity}`}>
            <span className="warn-code">{w.code}</span> {w.message} <span className="muted small">({w.source})</span>
          </li>
        ))}
      </ul>
    </details>
  )
}

export function Overview({ chart }: { chart: ChartResult }): React.JSX.Element {
  const { display } = useApp()
  const zone = displayZone(chart.input, chart.time, display)
  return (
    <div className="overview">
      <div className="chart-pair">
        <ChartView chart={chart} varga="D1" chartId="ov-D1" title={vargaTitle('D1')} subtitle={chart.input.name} />
        <ChartView chart={chart} varga="D9" chartId="ov-D9" title={vargaTitle('D9')} subtitle={chart.input.name} />
      </div>
      <Panel title="Grahas">
        <PlanetTable chart={chart} />
      </Panel>
      <div className="two-col">
        <Panel title="Birth pañcāṅga">
          <PanchangaBlock chart={chart} zone={zone} />
        </Panel>
        <Panel title="Running Vimśottarī daśā">
          <CurrentDasha chart={chart} />
        </Panel>
      </div>
      <Warnings list={chart.warnings} />
    </div>
  )
}
