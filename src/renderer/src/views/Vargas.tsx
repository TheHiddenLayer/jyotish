/**
 * Vargas: grid of every divisional chart the engine returned (vargas §2, §4), click or Enter to enlarge, and the
 * Viṃśopaka table (vargas §5) per scheme with per-varga contributions. Experimental vargas and the extras with
 * secondary sources only (vargas §4, §12) are labelled.
 */
import { useState } from 'react'
import type { ChartResult, PlanetId, VargaKey, VimshopakaScheme } from '@shared/types'
import { PLANET_IDS } from '@shared/types'
import { ChartView } from '../components/ChartView'
import { Badge, Dialog, Graha, Nm, Panel, Segmented } from '../components/ui'
import { signName } from '../model/names'
import { VARGA_NAMES, VARGA_ORDER, vargaTitle } from '../model/vargaNames'
import { useApp } from '../state'

/**
 * Display words for the engine's `bphs4` grade keys (vargas §7.3, BPHS ch. 7 vv. 26–27 wording). The `santhanam8` grades
 * are already the BPHS 7.30–32 names and are shown as they come.
 */
const GRADE_LABEL: Readonly<Record<string, string>> = {
  notAuspicious: 'not auspicious',
  someGood: 'some good effects',
  mediocre: 'mediocre',
  whollyFavourable: 'wholly favourable',
}

const SCHEMES: readonly { value: VimshopakaScheme; label: string }[] = [
  { value: 'shadvarga', label: 'Ṣaḍvarga' },
  { value: 'saptavarga', label: 'Saptavarga' },
  { value: 'dasavarga', label: 'Daśavarga' },
  { value: 'shodasavarga', label: 'Ṣoḍaśavarga' },
]

export function Vargas({ chart }: { chart: ChartResult }): React.JSX.Element {
  const keys = VARGA_ORDER.filter((k) => chart.vargas.charts[k])
  const [enlarged, setEnlarged] = useState<VargaKey | null>(null)
  return (
    <div className="vargas">
      <div className="varga-grid" role="list" aria-label="Divisional charts">
        {keys.map((k) => {
          const vc = chart.vargas.charts[k]
          return (
            <div key={k} role="listitem" className="varga-tile">
              <ChartView
                chart={chart}
                varga={k}
                chartId={`vg-${k}`}
                title={k}
                subtitle={VARGA_NAMES[k]}
                compact
                footer={
                  <div className="tile-foot">
                    <button type="button" className="linklike small" onClick={() => setEnlarged(k)} aria-label={`Enlarge ${vargaTitle(k)}`}>
                      {vargaTitle(k)}
                    </button>
                    {vc?.experimental && <Badge kind="experimental" />}
                    {vc?.unverified && (
                      <span title="Secondary sources only; no primary text (vargas §4, §12)">
                        <Badge kind="unverified" />
                      </span>
                    )}
                    <span className="muted small"> {vc?.method}</span>
                  </div>
                }
              />
            </div>
          )
        })}
      </div>
      <VimshopakaPanel chart={chart} />
      {enlarged && (
        <Dialog title={vargaTitle(enlarged)} onClose={() => setEnlarged(null)} wide>
          <div className="enlarged">
            <ChartView chart={chart} varga={enlarged} chartId={`vg-big-${enlarged}`} title={vargaTitle(enlarged)} subtitle={chart.input.name} />
          </div>
          <p className="muted small">
            Method: {chart.vargas.charts[enlarged]?.method}
            {chart.vargas.charts[enlarged]?.experimental ? ' · experimental (vargas §3.2, §4)' : ''}
            {chart.vargas.charts[enlarged]?.unverified ? ' · UNVERIFIED: secondary sources only (vargas §4, §12)' : ''}
          </p>
        </Dialog>
      )}
    </div>
  )
}

function VimshopakaPanel({ chart }: { chart: ChartResult }): React.JSX.Element {
  const { mode } = useApp()
  const [scheme, setScheme] = useState<VimshopakaScheme>('shodasavarga')
  const [open, setOpen] = useState<PlanetId | null>(null)
  const table = chart.vargas.vimshopaka[scheme]
  const groups = chart.vargas.amsaGroups[scheme]
  const rows = PLANET_IDS.filter((p) => table[p])
  const detail = open ? table[open] : undefined
  return (
    <Panel
      title={
        <>
          <Nm mode="iast">Viṃśopaka bala</Nm> <span className="muted small">(vargas §5, out of 20)</span>
        </>
      }
      actions={<Segmented label="Viṃśopaka scheme" value={scheme} onChange={setScheme} options={SCHEMES} small />}
    >
      {rows.length === 0 ? (
        <p className="muted">No Viṃśopaka scores for this scheme.</p>
      ) : (
        <table className="data-table vimshopaka">
          <thead>
            <tr>
              <th scope="col">Graha</th>
              <th scope="col" className="num">Score</th>
              <th scope="col" className="bar-col">
                <span className="visually-hidden">Bar</span>
              </th>
              <th scope="col">Grade</th>
              <th scope="col" title="Amśa group: count of good vargas (vargas §5.4)">Amśa group</th>
              <th scope="col">
                <span className="visually-hidden">Details</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((p) => {
              const v = table[p]
              if (!v) return null
              const g = p !== 'Ra' && p !== 'Ke' ? groups[p] : undefined
              return (
                <tr key={p}>
                  <th scope="row">
                    <Graha code={p} />
                  </th>
                  <td className="num">{v.score.toFixed(2)}</td>
                  <td className="bar-col" aria-hidden="true">
                    <svg viewBox="0 0 100 8" className="mini-bar" preserveAspectRatio="none">
                      <rect x="0" y="0" width="100" height="8" className="bar-bg" />
                      <rect x="0" y="0" width={Math.max(0, Math.min(100, (v.score / 20) * 100))} height="8" className="bar-fg" />
                    </svg>
                  </td>
                  <td>{GRADE_LABEL[v.grade] ?? v.grade}</td>
                  <td>{g ? `${g.goodCount}${g.name ? ` ${g.name}` : ''}` : '—'}</td>
                  <td>
                    <button type="button" className="linklike small" aria-expanded={open === p} onClick={() => setOpen(open === p ? null : p)}>
                      {open === p ? 'Hide' : 'Contributions'}
                    </button>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      )}
      {open && detail && (
        <table className="data-table contributions">
          <caption>
            <Graha code={open} /> contributions ({scheme})
          </caption>
          <thead>
            <tr>
              <th scope="col">Varga</th>
              <th scope="col" className="num">Weight</th>
              <th scope="col">Sign</th>
              <th scope="col">Lord</th>
              <th scope="col" className="num">Viśva</th>
              <th scope="col" className="num">Points</th>
            </tr>
          </thead>
          <tbody>
            {detail.contributions.map((c) => (
              <tr key={c.varga}>
                <th scope="row">{vargaTitle(c.varga)}</th>
                <td className="num">{c.weight}</td>
                <td>
                  <Nm>{signName(c.sign, mode)}</Nm>
                </td>
                <td>
                  <Graha code={c.signLord} full={false} />
                </td>
                <td className="num">{c.vishwa}</td>
                <td className="num">{c.points.toFixed(2)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Panel>
  )
}
