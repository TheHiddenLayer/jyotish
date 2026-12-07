/**
 * Strength (strength.md): Ṣaḍbala components per graha, required-vs-actual bars in rūpas, Iṣṭa / Kaṣṭa phala and
 * Bhāva bala. Every number is the engine's.
 */
import type { ChartResult, SevenPlanetId, ShadbalaPlanet } from '@shared/types'
import { SEVEN_PLANET_IDS } from '@shared/types'
import { Graha, Nm, Panel } from '../components/ui'
import { signName } from '../model/names'
import { useApp } from '../state'

type Row = { key: keyof ShadbalaPlanet; label: string; group?: boolean; sub?: boolean }

const ROWS: readonly Row[] = [
  { key: 'sthana', label: 'Sthāna bala', group: true },
  { key: 'uchcha', label: 'Ucca', sub: true },
  { key: 'saptavargaja', label: 'Saptavargaja', sub: true },
  { key: 'ojayugma', label: 'Ojayugma', sub: true },
  { key: 'kendradi', label: 'Kendrādi', sub: true },
  { key: 'drekkana', label: 'Drekkāṇa', sub: true },
  { key: 'dig', label: 'Dig bala', group: true },
  { key: 'kala', label: 'Kāla bala', group: true },
  { key: 'natonnata', label: 'Natonnata', sub: true },
  { key: 'paksha', label: 'Pakṣa', sub: true },
  { key: 'tribhaga', label: 'Tribhāga', sub: true },
  { key: 'abda', label: 'Abda', sub: true },
  { key: 'masa', label: 'Māsa', sub: true },
  { key: 'vara', label: 'Vāra', sub: true },
  { key: 'hora', label: 'Horā', sub: true },
  { key: 'ayana', label: 'Ayana', sub: true },
  { key: 'yuddha', label: 'Yuddha', sub: true },
  { key: 'cheshta', label: 'Ceṣṭā bala', group: true },
  { key: 'naisargika', label: 'Naisargika bala', group: true },
  { key: 'drik', label: 'Dṛk bala', group: true },
  { key: 'total', label: 'Total (virūpa)', group: true },
  { key: 'rupas', label: 'Total (rūpa)', group: true },
  { key: 'required', label: 'Required (virūpa)' },
  { key: 'ratio', label: 'Ratio' },
]

const fmt = (v: unknown, d = 2): string => (typeof v === 'number' && Number.isFinite(v) ? v.toFixed(d) : '—')

export function Strength({ chart }: { chart: ChartResult }): React.JSX.Element {
  const sb = chart.strength.shadbala
  return (
    <div className="strength">
      {!sb ? (
        <Panel title="Ṣaḍbala">
          <p className="muted">Ṣaḍbala is undefined for this chart (no sunrise at the birthplace, strength §1).</p>
        </Panel>
      ) : (
        <>
          <Panel title={<Nm mode="iast">Ṣaḍbala: actual vs required (virūpa)</Nm>}>
            <RequiredBars sb={sb} />
          </Panel>
          <Panel title={<Nm mode="iast">Ṣaḍbala components (virūpa)</Nm>}>
            <div className="table-wrap">
              <table className="data-table shadbala">
                <thead>
                  <tr>
                    <th scope="col">Component</th>
                    {SEVEN_PLANET_IDS.map((p) => (
                      <th scope="col" key={p} className="num">
                        <Graha code={p} full={false} />
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {ROWS.map((r) => (
                    <tr key={r.key} className={r.group ? 'group-row' : r.sub ? 'sub-row' : undefined}>
                      <th scope="row">
                        <Nm mode="iast">{r.label}</Nm>
                      </th>
                      {SEVEN_PLANET_IDS.map((p) => (
                        <td key={p} className="num">
                          {fmt(sb[p][r.key], r.key === 'ratio' ? 3 : 2)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>
          <Panel title={<Nm mode="iast">Iṣṭa / Kaṣṭa phala</Nm>}>
            <IshtaKashta sb={sb} />
          </Panel>
        </>
      )}
      <BhavaBala chart={chart} />
      {chart.strength.context && (
        <Panel title="Kāla context">
          <dl className="kv">
            {(['abdaLord', 'masaLord', 'varaLord', 'horaLord'] as const).map((k) => {
              const v = chart.strength.context?.[k]
              return (
                <div key={k} className="kv-row">
                  <dt>{{ abdaLord: 'Abda lord', masaLord: 'Māsa lord', varaLord: 'Vāra lord', horaLord: 'Horā lord' }[k]}</dt>
                  <dd>{v ? <Graha code={v} /> : '—'}</dd>
                </div>
              )
            })}
            <div className="kv-row">
              <dt>Birth time</dt>
              <dd>{chart.strength.context.birthTimeClass ?? '—'}</dd>
            </div>
          </dl>
        </Panel>
      )}
    </div>
  )
}

function RequiredBars({ sb }: { sb: Record<SevenPlanetId, ShadbalaPlanet> }): React.JSX.Element {
  const max = Math.max(1, ...SEVEN_PLANET_IDS.map((p) => Math.max(sb[p].total, sb[p].required))) * 1.1
  const W = 600
  const rowH = 30
  const left = 60
  const H = SEVEN_PLANET_IDS.length * rowH + 24
  const x = (v: number): number => left + (Math.max(0, v) / max) * (W - left - 70)
  return (
    <figure className="bars">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-labelledby="sb-bars-title" className="bar-chart">
        <title id="sb-bars-title">Ṣaḍbala in virūpas against the required minimum for each graha</title>
        {SEVEN_PLANET_IDS.map((p, i) => {
          const r = sb[p]
          const y = i * rowH + 6
          const ok = r.ratio >= 1
          return (
            <g key={p}>
              <title>{`${p}: ${r.total.toFixed(2)} virūpa (${r.rupas.toFixed(2)} rūpa), required ${r.required.toFixed(2)} virūpa, ratio ${r.ratio.toFixed(3)}`}</title>
              <text x={left - 8} y={y + 10} textAnchor="end" dominantBaseline="central" className="bar-label">
                {p}
              </text>
              <rect x={left} y={y} width={x(r.total) - left} height={20} className={ok ? 'bar-ok' : 'bar-low'} />
              <line x1={x(r.required)} x2={x(r.required)} y1={y - 3} y2={y + 23} className="bar-req" />
              <text x={x(Math.max(r.total, r.required)) + 6} y={y + 10} dominantBaseline="central" className="bar-value">
                {r.total.toFixed(1)} / {r.required.toFixed(0)} ({r.ratio.toFixed(2)})
              </text>
            </g>
          )
        })}
      </svg>
      <figcaption className="muted small">
        Bar = total virūpas; vertical tick = required minimum (strength §B); the label shows total / required (ratio). Filled bars meet the requirement; outlined bars fall short.
      </figcaption>
    </figure>
  )
}

function IshtaKashta({ sb }: { sb: Record<SevenPlanetId, ShadbalaPlanet> }): React.JSX.Element {
  return (
    <table className="data-table">
      <thead>
        <tr>
          <th scope="col">Graha</th>
          <th scope="col" className="num">Iṣṭa</th>
          <th scope="col" className="num">Kaṣṭa</th>
          <th scope="col" className="bar-col">
            <span className="visually-hidden">Balance</span>
          </th>
        </tr>
      </thead>
      <tbody>
        {SEVEN_PLANET_IDS.map((p) => {
          const r = sb[p]
          const tot = Math.max(1e-9, r.ishta + r.kashta)
          return (
            <tr key={p}>
              <th scope="row">
                <Graha code={p} />
              </th>
              <td className="num">{fmt(r.ishta)}</td>
              <td className="num">{fmt(r.kashta)}</td>
              <td className="bar-col" aria-hidden="true">
                <svg viewBox="0 0 100 8" preserveAspectRatio="none" className="mini-bar">
                  <rect x="0" y="0" width={(r.ishta / tot) * 100} height="8" className="bar-ishta" />
                  <rect x={(r.ishta / tot) * 100} y="0" width={(r.kashta / tot) * 100} height="8" className="bar-kashta" />
                </svg>
              </td>
            </tr>
          )
        })}
      </tbody>
    </table>
  )
}

function BhavaBala({ chart }: { chart: ChartResult }): React.JSX.Element {
  const { mode } = useApp()
  const rows = chart.strength.bhavaBala
  if (!rows) {
    return (
      <Panel title="Bhāva bala">
        <p className="muted">Bhāva bala is undefined for this chart.</p>
      </Panel>
    )
  }
  const max = Math.max(1, ...rows.map((r) => r.total))
  return (
    <Panel title={<Nm mode="iast">Bhāva bala (virūpa)</Nm>}>
      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th scope="col">Bhāva</th>
              <th scope="col">Sign</th>
              <th scope="col" className="num">Adhipati</th>
              <th scope="col" className="num">Dig</th>
              <th scope="col" className="num">Dṛṣṭi</th>
              <th scope="col" className="num">Occupation</th>
              <th scope="col" className="num">Day/night</th>
              <th scope="col" className="num">Total</th>
              <th scope="col" className="num">Rūpa</th>
              <th scope="col" className="bar-col">
                <span className="visually-hidden">Bar</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.bhava}>
                <th scope="row">{r.bhava}</th>
                <td>
                  <Nm>{signName(r.sign, mode)}</Nm> <span className="muted small">({r.digClass})</span>
                </td>
                <td className="num">{fmt(r.adhipati)}</td>
                <td className="num">{fmt(r.dig)}</td>
                <td className="num">{fmt(r.drishti)}</td>
                <td className="num">{fmt(r.occupation)}</td>
                <td className="num">{fmt(r.dayNight)}</td>
                <td className="num">{fmt(r.total)}</td>
                <td className="num">{fmt(r.total / 60)}</td>
                <td className="bar-col" aria-hidden="true">
                  <svg viewBox="0 0 100 8" preserveAspectRatio="none" className="mini-bar">
                    <rect x="0" y="0" width="100" height="8" className="bar-bg" />
                    <rect x="0" y="0" width={(Math.max(0, r.total) / max) * 100} height="8" className="bar-fg" />
                  </svg>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Panel>
  )
}
