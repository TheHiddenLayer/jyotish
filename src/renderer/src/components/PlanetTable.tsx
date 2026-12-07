/**
 * Planetary positions ("Graha" table, display §8.1). Every value is the engine's; angles via @shared/format.
 */
import { useMemo, useState } from 'react'
import { formatDecimal6, formatLongitude, formatTruncated } from '@shared/format'
import { NAKSHATRA_NAMES } from '@shared/constants'
import type { ChartResult, PointId } from '@shared/types'
import { POINT_IDS } from '@shared/types'
import { baladiLabel, dignityLabel, jagradadiLabel, nakshatraName, signAbbr, signName, karakaLabel } from '../model/names'
import { useApp, useSelection } from '../state'
import { Chevron, Chip, Graha, Nm } from './ui'

type SortKey = 'canonical' | 'sign' | 'lon' | 'nak' | 'dignity' | 'speed'

export function useLongitudeFormatter(): (lon: number) => string {
  const { display } = useApp()
  return (lon: number) =>
    formatLongitude(lon, {
      style: display.format.longitude,
      rounding: display.format.angleRounding,
      secondsDecimals: display.format.secondsDecimals,
      script: display.labels.script,
      numerals: display.format.numerals,
    })
}

export function PlanetTable({ chart }: { chart: ChartResult }): React.JSX.Element {
  const { display, mode } = useApp()
  const { selection, select, setHover } = useSelection()
  const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 }>({ key: 'canonical', dir: 1 })
  const [showSpeed, setShowSpeed] = useState(false)
  const fmt = useLongitudeFormatter()

  const rows = useMemo(() => {
    const list = POINT_IDS.map((p) => {
      const isAs = p === 'As'
      const pt = isAs ? chart.lagna : chart.bodies[p]
      const body = isAs ? null : chart.bodies[p]
      return { p, pt, body }
    })
    const keyOf = (r: (typeof list)[number]): number => {
      switch (sort.key) {
        case 'sign':
          return r.pt.sign
        case 'lon':
          return r.pt.lon
        case 'nak':
          return r.pt.nakshatra.padaIndex
        case 'dignity': {
          const order = ['exalted', 'moolatrikona', 'own', 'greatFriend', 'friend', 'neutral', 'enemy', 'greatEnemy', 'debilitated', 'none']
          return r.p === 'As' ? -1 : order.indexOf(chart.dignity.dignity[r.p])
        }
        case 'speed':
          return r.body?.speedLon ?? 0
        default:
          return POINT_IDS.indexOf(r.p)
      }
    }
    const pinned = list.filter((r) => r.p === 'As')
    const rest = list.filter((r) => r.p !== 'As').sort((a, b) => (keyOf(a) - keyOf(b)) * sort.dir)
    return [...pinned, ...rest]
  }, [chart, sort])

  const sel = selection?.kind === 'graha' ? selection.code : null
  const nodeDignityOff = !display.markers.nodesDignity

  const header = (key: SortKey, label: React.ReactNode, title?: string): React.JSX.Element => (
    <th
      scope="col"
      className={key === 'lon' || key === 'speed' ? 'num' : undefined}
      aria-sort={sort.key === key ? (sort.dir === 1 ? 'ascending' : 'descending') : 'none'}
      title={title}
    >
      <button type="button" className="th-sort" onClick={() => setSort((s) => ({ key, dir: s.key === key ? ((-s.dir) as 1 | -1) : 1 }))}>
        {label}
        {sort.key === key && <Chevron dir={sort.dir === 1 ? 'up' : 'down'} size={8} />}
      </button>
    </th>
  )

  return (
    <div className="table-wrap">
      <div className="table-tools">
        <button type="button" className="linklike small" onClick={() => setSort({ key: 'canonical', dir: 1 })} disabled={sort.key === 'canonical' && sort.dir === 1}>
          Reset sort
        </button>
        <label className="small">
          <input type="checkbox" checked={showSpeed} onChange={(e) => setShowSpeed(e.target.checked)} /> Speed column
        </label>
      </div>
      <table className="data-table planets">
        <caption className="visually-hidden">Planetary positions</caption>
        <thead>
          <tr>
            {header('canonical', 'Graha')}
            {header('sign', <Nm mode="iast">Rāśi</Nm>)}
            {header('lon', 'Longitude', 'Sidereal longitude, truncated (display §4.1)')}
            {header('nak', <Nm mode="iast">Nakṣatra-pada</Nm>)}
            <th scope="col" title="Vimśottarī lord of the nakṣatra">Lord</th>
            {display.table.showKpSubLord && (
              <th scope="col" title="KP sub-lord (dasha spec); not supplied by the engine yet">
                Sub-lord
              </th>
            )}
            {header('dignity', 'Dignity')}
            <th scope="col">
              <Nm mode="iast">Kāraka</Nm>
            </th>
            <th scope="col">
              <Nm mode="iast">Avasthā</Nm>
            </th>
            <th scope="col">Flags</th>
            {showSpeed && header('speed', '°/day')}
          </tr>
        </thead>
        <tbody>
          {rows.map(({ p, pt, body }) => {
            const isAs = p === 'As'
            const dig = isAs ? null : chart.dignity.dignity[p]
            const digLabel = dig && !((p === 'Ra' || p === 'Ke') && nodeDignityOff) ? dignityLabel(dig, mode) : null
            const karaka = isAs ? undefined : chart.karakas.byPlanet[p]
            const nak = NAKSHATRA_NAMES[pt.nakshatra.index]
            const vg = chart.vargas.vargottama.D9?.[p] === true
            const combust = !isAs && chart.dignity.combustion[p]?.combust
            const av = isAs
              ? '—'
              : display.avastha.kind === 'jagradadi'
                ? jagradadiLabel(chart.avasthas.jagradadi[p], mode)
                : baladiLabel(chart.avasthas.baladi[p], mode)
            return (
              <tr
                key={p}
                aria-selected={sel === p}
                className={sel === p ? 'row-sel' : undefined}
                onMouseEnter={() => setHover({ kind: 'graha', code: p as PointId })}
                onMouseLeave={() => setHover(null)}
              >
                <th scope="row">
                  <button type="button" className="row-btn" onClick={() => select(sel === p ? null : { kind: 'graha', code: p })} aria-pressed={sel === p}>
                    <Graha code={p} />
                  </button>
                </th>
                <td>
                  <Nm mode={display.labels.script === 'hi' ? 'hi' : 'en'} className="abbr">
                    {signAbbr(pt.sign, display.labels.script)}
                  </Nm>{' '}
                  <Nm>{signName(pt.sign, mode)}</Nm>
                </td>
                <td className="num" title={`${formatLongitude(pt.lon, { style: 'absolute-dms' })} = ${formatDecimal6(pt.lon)}°`}>
                  {fmt(pt.lon)}
                </td>
                <td>
                  <Nm mode={display.nakshatra.nameStyle === 'devanagari' ? 'hi' : display.nakshatra.nameStyle === 'simple' ? 'en' : 'iast'}>{nakshatraName(pt.nakshatra.index, display)}</Nm> {pt.nakshatra.pada}
                </td>
                <td>{nak?.lord ? <Graha code={nak.lord} full={false} /> : '—'}</td>
                {display.table.showKpSubLord && <td className="muted">—</td>}
                <td>
                  {digLabel ? (
                    <span title={digLabel.full}>
                      <span className={`dig dig-${dig}`}>{digLabel.abbr}</span> <Nm className="muted">{digLabel.full}</Nm>
                    </span>
                  ) : (
                    '—'
                  )}
                </td>
                <td title={karaka ? karakaLabel(karaka, 'iast') : undefined}>{karaka ?? ''}</td>
                <td>
                  <Nm>{av}</Nm>
                </td>
                <td className="flags">
                  {body?.retrograde && (p !== 'Ra' && p !== 'Ke' ? true : chart.settings.core.nodes.type === 'true' || display.markers.nodesRetro) && (
                    <Chip tone="retro" title="Retrograde (vakrī)">
                      R
                    </Chip>
                  )}
                  {combust && (
                    <Chip tone="combust" title={`Combust (asta): ${formatTruncated(chart.dignity.combustion[p as Exclude<PointId, 'As'>].distanceDeg, 2)}° from the Sun`}>
                      C
                    </Chip>
                  )}
                  {vg && (
                    <Chip tone="accent" title="Vargottama: same sign in D1 and D9">
                      Vg
                    </Chip>
                  )}
                  {body?.stationary && (
                    <Chip tone="muted" title="Stationary (app convention, astro-core §7.1)">
                      St
                    </Chip>
                  )}
                </td>
                {showSpeed && <td className="num">{body ? `${body.speedLon >= 0 ? '+' : '−'}${Math.abs(body.speedLon).toFixed(4)}` : '—'}</td>}
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
