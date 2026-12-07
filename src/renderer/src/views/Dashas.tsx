/**
 * Daśās: Vimśottarī (to 5 levels), Yoginī, Aṣṭottarī and Cara (dashas.md), each with a timeline (display §9.6) and a
 * drill-down tree grid (display §8.2). Dates are shown in `dasha.displayTimeZone`.
 */
import { useId, useState } from 'react'
import type { ChartResult, DashaSystem, DashaTree } from '@shared/types'
import { CurrentDasha, DashaTimeline, DashaTreeGrid, dashaZone } from '../components/Dasha'
import { Badge, Graha, Nm, Panel, TabPanel, Tabs } from '../components/ui'
import { nakshatraName, signName } from '../model/names'
import { fmtBirth } from '../model/time'
import { useApp } from '../state'
import { Warnings } from './Overview'
import { formatTruncated } from '@shared/format'

const SYSTEMS: readonly { id: DashaSystem; label: string; cite: string }[] = [
  { id: 'vimshottari', label: 'Vimśottarī', cite: 'dashas §2' },
  { id: 'yogini', label: 'Yoginī', cite: 'dashas §3' },
  { id: 'ashtottari', label: 'Aṣṭottarī', cite: 'dashas §4' },
  { id: 'chara', label: 'Cara (Jaimini)', cite: 'dashas §5' },
]

export function Dashas({ chart }: { chart: ChartResult }): React.JSX.Element {
  const [sys, setSys] = useState<DashaSystem>('vimshottari')
  const prefix = useId()
  const tree = chart.dashas[sys]
  return (
    <div className="dashas">
      <Tabs
        label="Daśā system"
        idPrefix={prefix}
        value={sys}
        onChange={setSys}
        tabs={SYSTEMS.map((s) => ({ id: s.id, label: <Nm mode="iast">{s.label}</Nm>, hint: s.cite }))}
      />
      <TabPanel id={sys} idPrefix={prefix}>
        <DashaSystemView chart={chart} tree={tree} system={sys} />
      </TabPanel>
    </div>
  )
}

function DashaSystemView({ chart, tree, system }: { chart: ChartResult; tree: DashaTree; system: DashaSystem }): React.JSX.Element {
  const { display, mode } = useApp()
  const zone = dashaZone(chart)
  const cite = SYSTEMS.find((s) => s.id === system)?.cite
  const chara = tree.chara
  return (
    <div className="dasha-system">
      <Panel title="Timeline">
        <DashaTimeline chart={chart} tree={tree} key={`${system}-${chart.time.jdUt}`} />
      </Panel>
      <div className="two-col">
        <Panel title="Running periods">
          <CurrentDasha chart={chart} system={system} />
        </Panel>
        <Panel title={`About this daśā (${cite ?? ''})`}>
          <dl className="kv">
            <dt>Birth</dt>
            <dd className="num">{fmtBirth(chart.input, chart.time, zone, display)}</dd>
            {tree.seedNakshatra !== undefined && (
              <>
                <dt>Seed nakṣatra</dt>
                <dd>
                  <Nm>{nakshatraName(tree.seedNakshatra, display)}</Nm> <span className="muted small">({formatTruncated(tree.elapsedAtBirth * 100, 2)}% elapsed)</span>
                </dd>
              </>
            )}
            <dt>Balance at birth</dt>
            <dd className="num">{formatTruncated(tree.balanceYears, 4)} years</dd>
            <dt>Year</dt>
            <dd>
              {tree.yearLength} = <span className="num">{tree.yearDays.toFixed(6)}</span> days
            </dd>
            <dt>Levels</dt>
            <dd>
              {tree.maxLevels} (computed eagerly: {tree.levelsComputed})
            </dd>
            {system === 'ashtottari' && (
              <>
                <dt>Applicability</dt>
                <dd>
                  {tree.applicable === null || tree.applicable === undefined ? 'undefined for this chart' : tree.applicable ? 'applies' : 'does not apply'}{' '}
                  <span className="muted small">({tree.applicabilityRule ?? chart.settings.dasha.ashtottari.applicability}; shown regardless, dashas §4.4)</span>
                </dd>
              </>
            )}
            {tree.chara && (
              <>
                <dt>Cara variant</dt>
                <dd>
                  {tree.chara.variant} · {tree.chara.forward ? 'forward' : 'reverse'} <Badge kind="disputed">variant</Badge>
                </dd>
              </>
            )}
          </dl>
        </Panel>
      </div>
      {tree.chara && (
        <Panel title="Cara daśā years (dashas §5)">
          <table className="data-table">
            <thead>
              <tr>
                <th scope="col">Sign</th>
                <th scope="col">Lord used</th>
                <th scope="col" className="num">Cycle 1</th>
                <th scope="col" className="num">Cycle 2</th>
              </tr>
            </thead>
            <tbody>
              {tree.chara.sequence.map((s) => {
                const lord = chara?.lordUsed[s]
                return (
                  <tr key={s}>
                    <th scope="row">
                      <Nm>{signName(s, mode)}</Nm>
                    </th>
                    <td>{lord === undefined ? '—' : lord === 'both' ? 'both co-lords' : <Graha code={lord} full={false} />}</td>
                    <td className="num">{chara?.years1[s]}</td>
                    <td className="num">{chara?.years2[s]}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </Panel>
      )}
      <Panel title="Periods">
        <DashaTreeGrid chart={chart} tree={tree} key={`${system}-${chart.time.jdUt}`} />
      </Panel>
      <Warnings list={tree.warnings} />
    </div>
  )
}
