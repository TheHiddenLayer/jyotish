/**
 * Fail closed (INSTRUMENTS §1.9, INSTRUMENTS-PORT §4.5–§4.6; docs/spec/redesign/IK.md §7): when a check on the engine's
 * output fails, the drawing is not drawn and this DESIGN empty state stands in its place, naming the check and its
 * numbers: `Instrument withheld: SAV sums to 335 over 12 signs, expected 337 over 12 under bavVariant bphs. The table
 * below is the engine's output.` The companion is left exactly as it is.
 */
import { Icon } from '../../components/Icon'
import { Txt } from '../../components/ui'
import { withheldSentence, type CheckResult } from '../kit/checks'

export function Withheld({ check, companionWhere }: { check: CheckResult; companionWhere: string }): React.JSX.Element {
  return (
    <div className="empty-well inst-withheld" role="status" data-withheld={check.name}>
      <Icon name="warn" size={14} />
      <p>
        <Txt>{withheldSentence(check, companionWhere)}</Txt>
      </p>
    </div>
  )
}
