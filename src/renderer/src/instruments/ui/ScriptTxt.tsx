/**
 * An instrument text with each run tagged for its script (docs/spec/redesign/IK.md §11): a Devanagari run (letters, and
 * the spaces and en dashes between them; `kit/rule` `ruleRuns`) `lang="sa-Deva"`, which base.css sets in `--font-deva`
 * at 1.1 em, and the rest through `Txt` (an IAST word `sa-Latn`). The kit's texts that carry instrument words use it:
 * the rule line, the spoken list and the withheld sentence, so a Devanagari graha name under labels=hi never stands
 * untagged in the UI face.
 */
import { Txt } from '../../components/ui'
import { ruleRuns } from '../kit/rule'

export function ScriptTxt({ children }: { children: string }): React.JSX.Element {
  return (
    <>
      {ruleRuns(children).map((r, k) =>
        r.deva ? (
          <span key={k} lang="sa-Deva">
            {r.text}
          </span>
        ) : (
          <Txt key={k}>{r.text}</Txt>
        ),
      )}
    </>
  )
}
