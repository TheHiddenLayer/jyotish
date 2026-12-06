/**
 * Nakṣatra wheel (display §9.5): sign ring, 27 nakṣatra sectors with pada ticks, natal ring, transit ring (innermost,
 * display §9.4) and the lagna radial line. Labels are spread so centres keep 9° apart; the true-position tick stays at
 * the exact angle.
 */
import { NAKSHATRA_NAMES } from '@shared/constants'
import type { ChartResult, PointId } from '@shared/types'
import { PLANET_IDS } from '@shared/types'
import { pointAbbr, signAbbr, signEnglish, pointEnglish } from '../model/names'
import { WHEEL_C, WHEEL_R, sectorPath, spreadRingLabels, wheelPoint, wheelTheta } from '../model/wheel'
import { useApp, useSelection } from '../state'

const NAK_ARC = 360 / 27

export function NakshatraWheel({ natal, transit, title }: { natal: ChartResult; transit: ChartResult | null; title: string }): React.JSX.Element {
  const { display } = useApp()
  const { selection, select } = useSelection()
  const o = display.wheel.orientation
  const d = display.wheel.direction
  const asc = natal.lagna.lon
  const pt = (lon: number, r: number): readonly [number, number] => wheelPoint(lon, r, o, d, asc)
  const script = display.labels.script

  const ring = (chart: ChartResult, r: number, prefix: string, cls: string): React.JSX.Element => {
    const items: { item: PointId; lon: number }[] = PLANET_IDS.map((p) => ({ item: p as PointId, lon: chart.bodies[p].lon }))
    if (!prefix) items.unshift({ item: 'As', lon: chart.lagna.lon })
    const placed = spreadRingLabels(items)
    return (
      <g className={cls}>
        {placed.map((l) => {
          const rr = r + l.step * 12 * (prefix ? -1 : 1)
          const [tx0, ty0] = pt(l.lon, r + (prefix ? 12 : -12))
          const [tx1, ty1] = pt(l.lon, r + (prefix ? 18 : -18))
          const [lx, ly] = pt(l.shownLon, rr)
          const code = l.item
          const sel = selection?.kind === 'graha' && selection.code === code && !prefix
          const body = code === 'As' ? null : chart.bodies[code]
          const retro = body?.retrograde && (code !== 'Ra' && code !== 'Ke' ? true : chart.settings.core.nodes.type === 'true' || display.markers.nodesRetro)
          const name = `${prefix ? 'transit ' : ''}${pointEnglish(code)} ${signEnglish(code === 'As' ? chart.lagna.sign : (body?.sign ?? 0))}${retro ? ' retrograde' : ''}`
          return (
            <g key={code} className={`wheel-body${sel ? ' sel' : ''}`}>
              <line x1={tx0} y1={ty0} x2={tx1} y2={ty1} className="wheel-tick" />
              <text
                x={lx}
                y={ly}
                textAnchor="middle"
                dominantBaseline="central"
                className={`wheel-label${prefix ? ' transit' : ''}`}
                role={prefix ? undefined : 'button'}
                tabIndex={prefix ? undefined : 0}
                aria-label={name}
                onClick={prefix ? undefined : () => select(sel ? null : { kind: 'graha', code })}
                onKeyDown={
                  prefix
                    ? undefined
                    : (e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault()
                          select(sel ? null : { kind: 'graha', code })
                        }
                      }
                }
              >
                <title>{name}</title>
                {prefix}
                {pointAbbr(code, display)}
                {retro ? (script === 'hi' ? 'व' : 'R') : ''}
              </text>
            </g>
          )
        })}
      </g>
    )
  }

  const [l0x, l0y] = pt(asc, WHEEL_R.lagnaInner)
  const [l1x, l1y] = pt(asc, WHEEL_R.signOuter)

  return (
    <figure className="wheel">
      <svg viewBox="0 0 400 400" role="group" aria-label={title} className="wheel-svg">
        <title>{title}</title>
        <circle cx={WHEEL_C} cy={WHEEL_C} r={WHEEL_R.signOuter} className="wheel-bg" />
        {Array.from({ length: 12 }, (_, s) => {
          const [x, y] = pt(s * 30 + 15, WHEEL_R.signLabel)
          return (
            <g key={s}>
              <path d={sectorPath(s * 30, s * 30 + 30, WHEEL_R.signInner, WHEEL_R.signOuter, o, d, asc)} className={`wheel-sign${s === natal.lagna.sign ? ' lagna' : ''}`} />
              <text x={x} y={y} textAnchor="middle" dominantBaseline="central" className="wheel-sign-label">
                {signAbbr(s, script)}
              </text>
            </g>
          )
        })}
        {NAKSHATRA_NAMES.map((n, i) => {
          const mid = i * NAK_ARC + NAK_ARC / 2
          const [x, y] = pt(mid, WHEEL_R.nakLabel)
          let rot = wheelTheta(mid, o, d, asc) + 90
          rot = ((rot % 360) + 360) % 360
          if (rot > 90 && rot < 270) rot -= 180
          return (
            <g key={i}>
              <path d={sectorPath(i * NAK_ARC, (i + 1) * NAK_ARC, WHEEL_R.nakInner, WHEEL_R.nakOuter, o, d, asc)} className="wheel-nak" />
              {[1, 2, 3].map((q) => {
                const lon = i * NAK_ARC + (q * NAK_ARC) / 4
                const [a, b] = pt(lon, WHEEL_R.padaTickInner)
                const [c, e] = pt(lon, WHEEL_R.padaTickOuter)
                return <line key={q} x1={a} y1={b} x2={c} y2={e} className="wheel-pada" />
              })}
              <text x={x} y={y} textAnchor="middle" dominantBaseline="central" transform={`rotate(${rot.toFixed(2)} ${x.toFixed(2)} ${y.toFixed(2)})`} className="wheel-nak-label">
                {script === 'hi' ? n.shortHi : n.shortEn}<title>{n.iast}</title>
              </text>
            </g>
          )
        })}
        <circle cx={WHEEL_C} cy={WHEEL_C} r={WHEEL_R.nakInner} className="wheel-inner" />
        {transit && <circle cx={WHEEL_C} cy={WHEEL_C} r={WHEEL_R.transit + 16} className="wheel-transit-ring" />}
        <line x1={l0x} y1={l0y} x2={l1x} y2={l1y} className="wheel-lagna" />
        {ring(natal, WHEEL_R.natal, '', 'wheel-natal')}
        {transit && ring(transit, WHEEL_R.transit, 't', 'wheel-transit')}
      </svg>
      <figcaption className="muted small">
        Outer: signs; middle: nakṣatras with pada ticks; natal ring; {transit ? 'inner ring: transits (t-prefixed); ' : ''}accent line: lagna.
      </figcaption>
    </figure>
  )
}
