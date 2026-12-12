/**
 * Stacked strength bar (plan-redesign §3.7, NORTH-STAR §6.11.4; owner U6). Ṣaḍbala and Bhāva bala share the anatomy:
 * positive parts stacked from zero on the data-ink ramp (D27) with a 2 px surface gap and a 1 px control outline, each
 * drawn at its full length; a negative part (Dṛk / dṛṣṭi bala) as a hatched deduction running leftward from the stack's
 * end, in a 4 px lane under the track, so it never paints over a part (drawn over the stack, it hid whole parts the
 * legend still keyed: Saturn's Ceṣṭā and Naisargika on Chennai 1980); the net total as a 2 px rule from just above the
 * track through the lane, where the deduction ends, with no halo (a surface halo cut the part under it in two); an
 * optional required minimum as a caret above the track (a shape of its own, never inside the track); and a track with
 * the axis ticks. Bars are never red or green; the accent is not used.
 *
 * The layout maths is in strengthLayout.ts (pure, tested by test/ui/strength.test.ts): it only sums and scales the
 * engine's components (D24). Values are in the caller's unit (rūpa on the Strength view: virūpa ÷ 60).
 */
import type { CSSProperties } from 'react'
import { pct, type BarPart, type StackLayout } from './strengthLayout'
import { Txt } from './ui'

export {
  BHAVA_BALA_INK,
  SHADBALA_INK,
  avasthaMarks,
  axisLabel,
  axisTicks,
  barDomain,
  bhavaBalaRanks,
  deductedLabels,
  figure,
  pct,
  rankCollisions,
  rankLabels,
  shadbalaNotComputedReason,
  shadbalaRanks,
  stackLayout,
  strengthMarks,
  SAPTAVARGAJA_VARGAS,
  type AvasthaColumnMarks,
  type BarPart,
  type InkStep,
  type RankCollision,
  type StackDeduction,
  type StackLayout,
  type StackSegment,
  type ShadbalaComponent,
  type StrengthMarks,
} from './strengthLayout'

const pctText = (n: number): string => `${Math.round(n * 1000) / 1000}%`

/** A span from `a` to `b` (data units) with `gap` px taken off its right end (the surface gap between segments). */
function spanStyle(a: number, b: number, domain: readonly [number, number], gap: number): CSSProperties {
  const l = pct(a, domain)
  const w = Math.max(0, pct(b, domain) - l)
  return { left: pctText(l), width: gap > 0 ? `max(0px, calc(${pctText(w)} - ${gap}px))` : pctText(w) }
}

/**
 * One stacked bar on a track. `ticks` are drawn under the bar (the track's grammar), `required` as the caret above it. A
 * deduction lies in the lane under the track, from the net total back to the stack's end (its right end meets the last
 * part's ink, before the 2 px gap); the net mark stands where it ends. The bar is decoration for the row's own figures
 * (aria-hidden); `title` carries the parts for a pointer user.
 */
export function StrengthBar(props: { layout: StackLayout; domain: readonly [number, number]; ticks: readonly number[]; required?: number | null; title?: string; className?: string }): React.JSX.Element {
  const { layout, domain, ticks, required, title } = props
  const deductions = layout.deductions.filter((d) => d.x1 > d.x0)
  return (
    <span className={`sbar${props.className ? ` ${props.className}` : ''}`} title={title} aria-hidden="true">
      <span className="sbar-track">
        {ticks.map((t) => (
          <s key={t} className={t === 0 ? 'zero' : undefined} style={{ left: pctText(pct(t, domain)) }} />
        ))}
        {layout.segments
          .filter((s) => s.x1 > s.x0)
          .map((s) => (
            <i key={s.key} className={`seg k${s.step}`} data-part={s.key} style={spanStyle(s.x0, s.x1, domain, 2)} />
          ))}
        {deductions.map((d) => (
          <i key={d.key} className="ded" data-part={d.key} style={spanStyle(d.x0, d.x1, domain, d.x1 === layout.pos ? 2 : 0)} />
        ))}
        {typeof required === 'number' && <b className="req" style={{ left: pctText(pct(required, domain)) }} />}
        {deductions.length > 0 && <b className="net" style={{ left: pctText(pct(layout.end, domain)) }} />}
      </span>
    </span>
  )
}

/** The axis above a column of bars: tick labels at the same positions (first left-aligned, last right-aligned). */
export function StrengthAxis(props: { domain: readonly [number, number]; ticks: readonly number[]; format: (t: number) => string }): React.JSX.Element {
  const { domain, ticks, format } = props
  return (
    <span className="sbar-axis" aria-hidden="true">
      {ticks.map((t, i) => (
        <span key={t} className={i === 0 ? 'a0' : i === ticks.length - 1 ? 'a1' : undefined} style={{ left: pctText(pct(t, domain)) }}>
          {format(t)}
        </span>
      ))}
    </span>
  )
}

/**
 * Legend: one swatch per part (ink step with its outline), plus, when a bar deducts, the hatched lane and the net-total
 * rule, and the required minimum's caret. Labels keep their IAST words language-tagged (display §11.2).
 */
export function StrengthLegend(props: { parts: readonly Pick<BarPart, 'key' | 'label' | 'step'>[]; deduction?: string; required?: string }): React.JSX.Element {
  return (
    <ul className="sbar-legend">
      {props.parts.map((p) => (
        <li key={p.key}>
          <i className={`sw k${p.step}`} aria-hidden="true" />
          <span>
            <Txt>{p.label}</Txt>
          </span>
        </li>
      ))}
      {props.deduction && (
        <>
          <li>
            <i className="sw ded" aria-hidden="true" />
            <span>
              <Txt>{props.deduction}</Txt>
            </span>
          </li>
          <li>
            <i className="sw net" aria-hidden="true" />
            Net total
          </li>
        </>
      )}
      {props.required && (
        <li>
          <i className="sw req" aria-hidden="true" />
          {props.required}
        </li>
      )}
    </ul>
  )
}
