/**
 * The rule line (INSTRUMENTS §1.3, §1.9; docs/spec/redesign/IK.md §11): `Rule · <what> · <source>` and the variant
 * tags on the left, the checks on the right (each its label and a check or cross icon, the failed ones in
 * `--negative`), 400 10 px `--text-3` on an 18 px line.
 *
 * Fit ladder, never an ellipsis: the full line; then the source left to the title; then `what` in its short form. The
 * room is the left part's own box (fractional px, ResizeObserver) and each rung is measured as it is set (`Rule` at
 * 500, the rest at 400, kit/measure), so a rung the fit accepts never clips. Where no rung fits, the line shows `Rule`
 * alone, its title the whole rule. A screen reader always hears the whole rule.
 */
import { useLayoutEffect, useRef, useState } from 'react'
import { Icon } from '../../components/Icon'
import { Txt } from '../../components/ui'
import type { CheckResult } from '../kit/checks'
import { fitLadder, kitMeasure, useKitFonts } from '../kit/measure'

export interface RuleTag {
  text: string
  /** `[convention]`, `[modern]`, `[unverified]` (its component in `title`), or a variant in force (`[BAV bphs]`). */
  kind: 'convention' | 'modern' | 'unverified' | 'variant'
  title?: string
}

export interface RuleLineProps {
  what: string
  /** The short form of `what`, the ladder's last rung (none: the ladder stops at `what`). */
  whatShort?: string
  source: string
  tags?: readonly RuleTag[]
  checks: readonly CheckResult[]
}

/** The rule line's text size and weights (instruments.css `.inst-rule`). */
export const RULE_PX = 10

/** The rungs of the ladder after `Rule · `, widest first. */
export function ruleRungs(p: Pick<RuleLineProps, 'what' | 'whatShort' | 'source'>): string[] {
  const rungs = [`${p.what} · ${p.source}`, p.what]
  if (p.whatShort && p.whatShort !== p.what) rungs.push(p.whatShort)
  return rungs
}

/** The whole rule in words (its title, and what a screen reader hears). */
export function ruleText(p: Pick<RuleLineProps, 'what' | 'source'>): string {
  return `Rule · ${p.what} · ${p.source}`
}

/** The width of `Rule · <rung>` as it is set: `Rule` at 500, the rest at 400 (fractional px). */
export function ruleWidth(rung: string): number {
  return kitMeasure('Rule', RULE_PX, 500) + kitMeasure(` · ${rung}`, RULE_PX, 400)
}

export function RuleLine(p: RuleLineProps): React.JSX.Element {
  // A face that arrives re-renders the line, and the fit below measures again in the new generation.
  useKitFonts()
  const what = useRef<HTMLSpanElement>(null)
  const [room, setRoom] = useState<number | null>(null)
  useLayoutEffect(() => {
    const el = what.current
    if (!el) return
    const ro = new ResizeObserver((entries) => {
      const w = entries[entries.length - 1]?.contentRect.width
      if (w !== undefined) setRoom(w)
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  const rungs = ruleRungs(p)
  // Before the box is known (the first render), the full line; then the first rung that fits.
  const i = room === null ? 0 : fitLadder(rungs, room, ruleWidth)
  const full = ruleText(p)
  return (
    <div className="inst-rule">
      <span ref={what} className="inst-rl-what" title={i === 0 ? undefined : full}>
        <span aria-hidden="true">
          <b className="inst-rl-k">Rule</b>
          {i >= 0 && <Txt>{` · ${rungs[i]!}`}</Txt>}
        </span>
        <span className="visually-hidden">
          <Txt>{full}</Txt>
        </span>
      </span>
      {p.tags?.map((t) => (
        <span key={t.text} className={`inst-tag inst-tag-${t.kind}`} title={t.title}>
          <Txt>{t.text}</Txt>
        </span>
      ))}
      {p.checks.length > 0 && (
        <span className="inst-rl-checks">
          {p.checks.map((c) => (
            <span key={c.name} className={`inst-rl-chk${c.ok ? '' : ' fail'}`} title={c.ok ? undefined : c.withheldText}>
              <Txt>{c.label}</Txt>
              <Icon name={c.ok ? 'check' : 'x'} size={10} />
              <span className="visually-hidden">{c.ok ? 'holds' : 'fails'}</span>
            </span>
          ))}
        </span>
      )}
    </div>
  )
}
