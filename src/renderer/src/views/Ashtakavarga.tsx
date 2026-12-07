/**
 * Aṣṭakavarga (display §8.4): (a) BAV summary grid with SAV row and invariant banner, sign / house column order and
 * śodhana toggles (raw, trikoṇa, ekādhipatya, from the engine), (b) prastāra for one graha, (c) chart form with SAV
 * bands, plus piṇḍa (strength §A).
 */
import { useState } from 'react'
import type { AvContributor, ChartResult, SevenPlanetId } from '@shared/types'
import { SEVEN_PLANET_IDS } from '@shared/types'
import { toNumerals } from '@shared/format'
import { ChartView } from '../components/ChartView'
import { Graha, Nm, Panel, Segmented } from '../components/ui'
import { AV_CONTRIBUTORS, SAV_BAND_LEGEND, avInvariantViolations, columnSigns, sum, type SavBand } from '../model/ashtakavarga'
import { signAbbr, signName } from '../model/names'
import { useApp } from '../state'

type Reduction = 'raw' | 'trikona' | 'ekadhipatya'
type FormSel = 'SAV' | SevenPlanetId

export function Ashtakavarga({ chart }: { chart: ChartResult }): React.JSX.Element {
  const { display, mode } = useApp()
  const av = chart.ashtakavarga
  const [byHouse, setByHouse] = useState(false)
  const [reduction, setReduction] = useState<Reduction>('raw')
  const [prastara, setPrastara] = useState<SevenPlanetId>('Su')
  const [form, setForm] = useState<FormSel>('SAV')
  const lagna0 = chart.lagna.sign
  const cols = columnSigns(byHouse, lagna0)
  const violations = avInvariantViolations(av)
  const rowsOf = (p: SevenPlanetId): number[] => (reduction === 'raw' ? av.bav[p] : reduction === 'trikona' ? av.trikona[p] : av.ekadhipatya[p])
  const n = (x: number | undefined): string => (x === undefined ? '' : toNumerals(String(x), display.format.numerals))
  const glyph = display.av.pointGlyph

  const formNumbers = form === 'SAV' ? av.sav : av.bav[form]
  return (
    <div className="ashtakavarga">
      {(violations.length > 0 || !av.invariantsOk) && (
        <div className="banner error" role="alert">
          <strong>Aṣṭakavarga invariant violated</strong> (display §8.4a; strength §A3). Values are shown as computed.
          <ul>
            {!av.invariantsOk && <li>Engine flagged invariantsOk = false.</li>}
            {violations.map((v) => (
              <li key={v}>{v}</li>
            ))}
          </ul>
        </div>
      )}
      <Panel
        title={
          <>
            <Nm mode="iast">Bhinnāṣṭakavarga</Nm> <span className="muted small">points (rekhā)</span>
          </>
        }
        actions={
          <div className="row">
            <Segmented
              label="Śodhana"
              small
              value={reduction}
              onChange={setReduction}
              options={[
                { value: 'raw', label: 'Raw' },
                { value: 'trikona', label: 'Trikoṇa śodhana' },
                { value: 'ekadhipatya', label: 'Ekādhipatya' },
              ]}
            />
            <Segmented
              label="Column order"
              small
              value={byHouse ? 'house' : 'sign'}
              onChange={(v) => setByHouse(v === 'house')}
              options={[
                { value: 'sign', label: 'By sign' },
                { value: 'house', label: 'By house from lagna' },
              ]}
            />
          </div>
        }
      >
        <p className="muted small" title="BPHS Ch. 66 vv. 13–15: auspicious places are marked by rekhās (lines), inauspicious by bindus (dots). Many programs call the auspicious count “bindus”.">
          Counts are auspicious points (rekhā). BPHS 66.13–15 marks auspicious places with lines and inauspicious ones with dots.
        </p>
        <div className="table-wrap">
          <table className="data-table av-grid">
            <thead>
              <tr>
                <th scope="col" />
                {cols.map((s, i) => (
                  <th scope="col" key={s} title={signName(s, mode)}>
                    {byHouse ? (
                      <>
                        {i + 1}
                        <br />
                        <span className="muted small">{signAbbr(s, display.labels.script)}</span>
                      </>
                    ) : (
                      signAbbr(s, display.labels.script)
                    )}
                  </th>
                ))}
                <th scope="col">Total</th>
              </tr>
            </thead>
            <tbody>
              {SEVEN_PLANET_IDS.map((p) => {
                const row = rowsOf(p)
                const t = sum(row)
                const bad = reduction === 'raw' && t !== av.expectedTotals.bav[p]
                return (
                  <tr key={p}>
                    <th scope="row">
                      <Graha code={p} full={false} />
                    </th>
                    {cols.map((s) => (
                      <td key={s} className="num">
                        {n(row[s])}
                      </td>
                    ))}
                    <td className={`num total${bad ? ' bad' : ''}`}>{n(t)}</td>
                  </tr>
                )
              })}
              {reduction === 'raw' && (
                <tr className="sav-row">
                  <th scope="row">SAV</th>
                  {cols.map((s) => (
                    <td key={s} className="num">
                      {n(av.sav[s])}
                    </td>
                  ))}
                  <td className={`num total${sum(av.sav) !== av.expectedTotals.sav ? ' bad' : ''}`}>{n(sum(av.sav))}</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        {reduction !== 'raw' && <p className="muted small">Reduced values from the engine (strength §A). The SAV row and the fixed totals apply to raw BAV only.</p>}
      </Panel>

      <div className="two-col">
        <Panel
          title="Chart form (BPHS 72.1–2)"
          actions={
            <Segmented
              label="Chart form source"
              small
              value={form}
              onChange={setForm}
              options={[{ value: 'SAV' as FormSel, label: 'SAV' }, ...SEVEN_PLANET_IDS.map((p) => ({ value: p as FormSel, label: p }))]}
            />
          }
        >
          <ChartView chart={chart} varga="D1" chartId="av-form" title={form === 'SAV' ? 'SAV' : `BAV ${form}`} numbers={formNumbers} bands={form === 'SAV' && display.av.savBands} />
          {form === 'SAV' && display.av.savBands && (
            <>
              <svg width="0" height="0" aria-hidden="true" className="defs-only">
                <defs>
                  <pattern id="legend-pat-B" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                    <line x1="0" y1="0" x2="0" y2="6" className="pat-line" />
                  </pattern>
                  <pattern id="legend-pat-C" width="7" height="7" patternUnits="userSpaceOnUse">
                    <circle cx="3.5" cy="3.5" r="1.1" className="pat-dot" />
                  </pattern>
                </defs>
              </svg>
              <ul className="legend" aria-label="SAV bands">
                {(['A', 'B', 'C'] as SavBand[]).map((b) => (
                  <li key={b}>
                    <svg width="18" height="12" aria-hidden="true">
                      <rect x="0.5" y="0.5" width="17" height="11" className={`fill-band fill-band-${b}`} />
                      {b !== 'A' && <rect x="0.5" y="0.5" width="17" height="11" fill={`url(#legend-pat-${b})`} />}
                    </svg>{' '}
                    {SAV_BAND_LEGEND[b]}
                  </li>
                ))}
              </ul>
            </>
          )}
        </Panel>
        <Panel
          title={
            <>
              <Nm mode="iast">Prastāra</Nm> <Graha code={prastara} />
            </>
          }
          actions={<Segmented label="Prastāra graha" small value={prastara} onChange={setPrastara} options={SEVEN_PLANET_IDS.map((p) => ({ value: p, label: p }))} />}
        >
          <PrastaraGrid chart={chart} p={prastara} cols={cols} glyph={glyph} />
        </Panel>
      </div>

      <Panel title={<Nm mode="iast">Piṇḍa (strength §A)</Nm>}>
        <table className="data-table">
          <thead>
            <tr>
              <th scope="col">Graha</th>
              <th scope="col" className="num">Rāśi piṇḍa</th>
              <th scope="col" className="num">Graha piṇḍa</th>
              <th scope="col" className="num">Śodhya piṇḍa</th>
            </tr>
          </thead>
          <tbody>
            {SEVEN_PLANET_IDS.map((p) => (
              <tr key={p}>
                <th scope="row">
                  <Graha code={p} />
                </th>
                <td className="num">{n(av.pinda[p].rasi)}</td>
                <td className="num">{n(av.pinda[p].graha)}</td>
                <td className="num">{n(av.pinda[p].shodhya)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Panel>
    </div>
  )
}

function PrastaraGrid({ chart, p, cols, glyph }: { chart: ChartResult; p: SevenPlanetId; cols: number[]; glyph: 'digit' | 'rekha-bindu' }): React.JSX.Element {
  const { display } = useApp()
  const pr = chart.ashtakavarga.prastara[p]
  const bav = chart.ashtakavarga.bav[p]
  const cell = (v: number | undefined): React.JSX.Element | string => {
    if (glyph === 'digit') return v ? '1' : ''
    return v ? (
      <svg width="6" height="12" viewBox="0 0 6 12" role="img" aria-label="point">
        <line x1="3" y1="1" x2="3" y2="11" className="rekha" />
      </svg>
    ) : (
      <span aria-label="no point">•</span>
    )
  }
  return (
    <div className="table-wrap">
      <table className="data-table prastara">
        <thead>
          <tr>
            <th scope="col" />
            {cols.map((s) => (
              <th scope="col" key={s}>
                {signAbbr(s, display.labels.script)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {AV_CONTRIBUTORS.map((c: AvContributor) => (
            <tr key={c}>
              <th scope="row">
                <Graha code={c} full={false} />
              </th>
              {cols.map((s) => (
                <td key={s} className="num center">
                  {cell(pr[c][s])}
                </td>
              ))}
            </tr>
          ))}
          <tr className="sav-row">
            <th scope="row">Sum</th>
            {cols.map((s) => {
              const col = AV_CONTRIBUTORS.reduce((a, c) => a + (pr[c][s] ?? 0), 0)
              return (
                <td key={s} className={`num center${col !== bav[s] ? ' bad' : ''}`} title={col !== bav[s] ? `BAV shows ${bav[s] ?? '?'}` : undefined}>
                  {toNumerals(String(col), display.format.numerals)}
                </td>
              )
            })}
          </tr>
        </tbody>
      </table>
    </div>
  )
}
