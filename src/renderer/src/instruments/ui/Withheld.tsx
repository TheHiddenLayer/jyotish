/**
 * Fail closed (INSTRUMENTS §1.9, INSTRUMENTS-PORT §4.5–§4.6; docs/spec/redesign/IK.md §7): when a check on the engine's
 * output fails, the drawing is not drawn and this DESIGN empty state stands in its place, naming the check and its
 * numbers: `Instrument withheld: SAV sums to 335 over 12 signs, expected 337 over 12 with Bhinnāṣṭakavarga tables set to
 * BPHS. The table below is the engine's output.` The companion is left exactly as it is; a companion that is not one table is named by
 * the host's own closing sentence (`WithheldCompanion`). Its words are tagged for their scripts (`ScriptTxt`).
 */
import { Icon } from '../../components/Icon'
import { withheldSentence, type CheckResult, type WithheldCompanion } from '../kit/checks'
import { ScriptTxt } from './ScriptTxt'

export function Withheld({ check, companionWhere }: { check: CheckResult; companionWhere: WithheldCompanion }): React.JSX.Element {
  return (
    <div className="empty-well inst-withheld" role="status" data-withheld={check.name}>
      <Icon name="warn" size={14} />
      <p>
        <ScriptTxt>{withheldSentence(check, companionWhere)}</ScriptTxt>
      </p>
    </div>
  )
}
