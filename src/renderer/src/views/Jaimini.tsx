/**
 * Jaimini and special points (jaimini-misc.md): cara kārakas (§2), ārūḍha padas (§7), special lagnas (§8),
 * upagrahas (§9), rāśi dṛṣṭi (§5) with a chart highlight, and Tārā bala (§10).
 */
import { useState } from 'react'
import type { ChartResult, TimeUpagraha } from '@shared/types'
import { PLANET_IDS } from '@shared/types'
import { ChartView } from '../components/ChartView'
import { useLongitudeFormatter } from '../components/PlanetTable'
import { Graha, Nm, Panel } from '../components/ui'
import { karakaLabel, signName } from '../model/names'
import { displayZone, fmtDateTime } from '../model/time'
import { useApp } from '../state'
import { formatTruncated } from '@shared/format'

export function Jaimini({ chart }: { chart: ChartResult }): React.JSX.Element {
  const { mode } = useApp()
  const [drishtiFrom, setDrishtiFrom] = useState<number | null>(null)
  const targets = drishtiFrom === null ? [] : (chart.dignity.rasiAspects[drishtiFrom] ?? []).map((s) => s + 1)
  return (
    <div className="jaimini">
      <div className="two-col">
        <Panel title={<Nm mode="iast">Cara kārakas</Nm>}>
          <Karakas chart={chart} />
        </Panel>
        <Panel title={<Nm mode="iast">Ārūḍha padas</Nm>}>
          <Arudhas chart={chart} />
        </Panel>
      </div>
      <div className="two-col">
        <Panel title="Special lagnas">
          <SpecialLagnas chart={chart} />
        </Panel>
        <Panel title="Upagrahas">
          <Upagrahas chart={chart} />
        </Panel>
      </div>
      <Panel title={<Nm mode="iast">Rāśi dṛṣṭi</Nm>}>
        <div className="two-col">
          <div>
            <p className="muted small">Select a sign to highlight the signs it aspects (jaimini-misc §5).</p>
            <table className="data-table compact">
              <thead>
                <tr>
                  <th scope="col">Sign</th>
                  <th scope="col">Aspects</th>
                </tr>
              </thead>
              <tbody>
                {chart.dignity.rasiAspects.map((list, s) => (
                  <tr key={s} className={drishtiFrom === s ? 'row-sel' : undefined}>
                    <th scope="row">
                      <button type="button" className="row-btn" aria-pressed={drishtiFrom === s} onClick={() => setDrishtiFrom(drishtiFrom === s ? null : s)}>
                        <Nm>{signName(s, mode)}</Nm>
                      </button>
                    </th>
                    <td>
                      {list.map((t, i) => (
                        <span key={t}>
                          {i > 0 && ', '}
                          <Nm>{signName(t, mode)}</Nm>
                        </span>
                      ))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <ChartView chart={chart} varga="D1" chartId="jm-drishti" title="Rāśi dṛṣṭi" extraHighlight={targets} />
        </div>
      </Panel>
      <Panel title={<Nm mode="iast">Tārā bala (from the Moon)</Nm>}>
        <table className="data-table compact">
          <thead>
            <tr>
              <th scope="col">Graha</th>
              <th scope="col" className="num">Count</th>
              <th scope="col">Tārā</th>
            </tr>
          </thead>
          <tbody>
            {PLANET_IDS.map((p) => (
              <tr key={p}>
                <th scope="row">
                  <Graha code={p} />
                </th>
                <td className="num">{chart.tara[p].count}</td>
                <td>
                  {chart.tara[p].tara}. {chart.tara[p].name}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Panel>
    </div>
  )
}

function Karakas({ chart }: { chart: ChartResult }): React.JSX.Element {
  const { mode } = useApp()
  return (
    <>
      <p className="muted small">Scheme: {chart.karakas.scheme}</p>
      <table className="data-table compact">
        <thead>
          <tr>
            <th scope="col">Kāraka</th>
            <th scope="col">Graha</th>
            <th scope="col" className="num">Degrees advanced</th>
          </tr>
        </thead>
        <tbody>
          {chart.karakas.assignments.map((a) => (
            <tr key={a.karaka}>
              <th scope="row">
                <abbr title={karakaLabel(a.karaka, 'iast')}>{a.karaka}</abbr> <Nm className="muted">{karakaLabel(a.karaka, mode)}</Nm>
              </th>
              <td>{a.planet ? <Graha code={a.planet} /> : '—'}</td>
              <td className="num">{a.advancement === null ? '—' : formatTruncated(a.advancement, 4)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  )
}

function Arudhas({ chart }: { chart: ChartResult }): React.JSX.Element {
  const { mode } = useApp()
  const a = chart.arudhas
  const co = (r: ChartResult['arudhas']['coLords']['scorpio']): React.JSX.Element => (
    <>
      <Graha code={r.lord} full={false} /> <span className="muted small">(rule {String(r.rule)}; candidates {r.candidates.join('/')})</span>
    </>
  )
  return (
    <>
      <p>
        AL <Nm>{signName(a.al, mode)}</Nm> · UL (A{a.ulHouse}) <Nm>{signName(a.ul, mode)}</Nm>
      </p>
      <table className="data-table compact">
        <thead>
          <tr>
            <th scope="col">Pada</th>
            <th scope="col">Sign</th>
            <th scope="col">Lord used</th>
          </tr>
        </thead>
        <tbody>
          {a.padas.map((p) => (
            <tr key={p.house}>
              <th scope="row">{p.house === 1 ? 'A1 (AL)' : `A${p.house}`}</th>
              <td>
                <Nm>{signName(p.sign, mode)}</Nm>
                {p.exceptionApplied && <span className="muted small"> (exception)</span>}
              </td>
              <td>
                <Graha code={p.lordUsed} full={false} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="small">
        Scorpio co-lord: {co(a.coLords.scorpio)}
        <br />
        Aquarius co-lord: {co(a.coLords.aquarius)}
      </p>
    </>
  )
}

function LonCell({ lon }: { lon: number | null }): React.JSX.Element {
  const fmt = useLongitudeFormatter()
  return <td className="num">{lon === null ? <span className="muted">undefined</span> : fmt(lon)}</td>
}

function SpecialLagnas({ chart }: { chart: ChartResult }): React.JSX.Element {
  const { mode } = useApp()
  const s = chart.specialLagnas
  const rows: [string, string, number | null][] = [
    ['HL', 'Horā lagna', s.hora],
    ['GL', 'Ghaṭī lagna', s.ghati],
    ['BL', 'Bhāva lagna', s.bhava],
    ['SL', 'Śrī lagna', s.sree],
    ['PP', 'Prāṇapada', s.pranapada],
  ]
  return (
    <>
      <table className="data-table compact">
        <thead>
          <tr>
            <th scope="col">Point</th>
            <th scope="col" className="num">Longitude</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([code, name, lon]) => (
            <tr key={code}>
              <th scope="row">
                {code} <Nm mode="iast" className="muted">{name}</Nm>
              </th>
              <LonCell lon={lon} />
            </tr>
          ))}
          <tr>
            <th scope="row">
              <Nm mode="iast">Varṇada</Nm>
            </th>
            <td>{s.varnadaSign === null ? '—' : <Nm>{signName(s.varnadaSign, mode)}</Nm>}</td>
          </tr>
        </tbody>
      </table>
      <p className="muted small">
        Elapsed since sunrise: {s.elapsedMinutes === null ? 'undefined' : `${s.elapsedMinutes.toFixed(2)} min`} ({s.ghatis === null ? '—' : `${s.ghatis.toFixed(3)} ghaṭī`})
      </p>
    </>
  )
}

function Upagrahas({ chart }: { chart: ChartResult }): React.JSX.Element {
  const { display } = useApp()
  const u = chart.upagrahas
  const zone = displayZone(chart.input, chart.time, display)
  const sun: [string, string, number][] = [
    ['Dh', 'Dhūma', u.dhuma],
    ['Vy', 'Vyatīpāta', u.vyatipata],
    ['Pv', 'Pariveṣa', u.parivesha],
    ['IC', 'Indracāpa', u.indrachapa],
    ['UK', 'Upaketu', u.upaketu],
  ]
  const timed: [string, string, TimeUpagraha | null][] = [
    ['Gk', 'Gulika', u.gulika],
    ['Md', 'Māndi', u.mandi],
    ['Kl', 'Kāla', u.kaala],
    ['Mr', 'Mṛtyu', u.mrityu],
    ['Ap', 'Ardhaprahara', u.ardhaprahara],
    ['Yg', 'Yamaghaṇṭaka', u.yamaghantaka],
  ]
  return (
    <table className="data-table compact">
      <thead>
        <tr>
          <th scope="col">Point</th>
          <th scope="col" className="num">Longitude</th>
          <th scope="col" className="num">Rising instant</th>
        </tr>
      </thead>
      <tbody>
        {sun.map(([code, name, lon]) => (
          <tr key={code}>
            <th scope="row">
              {code} <Nm mode="iast" className="muted">{name}</Nm>
            </th>
            <LonCell lon={lon} />
            <td className="muted">—</td>
          </tr>
        ))}
        {timed.map(([code, name, t]) => (
          <tr key={code}>
            <th scope="row">
              {code} <Nm mode="iast" className="muted">{name}</Nm>
            </th>
            <LonCell lon={t?.lon ?? null} />
            <td className="num">
              {t ? (
                <>
                  {fmtDateTime(t.instantJdUt, zone, display, true)}{' '}
                  <span className="muted small">
                    ({t.night ? 'night' : 'day'} part {t.portion})
                  </span>
                </>
              ) : (
                '—'
              )}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

