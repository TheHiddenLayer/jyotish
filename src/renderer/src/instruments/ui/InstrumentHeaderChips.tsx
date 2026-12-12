/**
 * The chart header's bus-driven chip (A6; INSTRUMENTS-PORT §3.3, §4.8; docs/spec/redesign/IK.md §10), mounted once in
 * the header's chip row: while the tab holds a trial offset from the Sandhi ladder, `Trial +4:12` in `--caution` (its
 * word and the clock icon say it too: colour is never the only signal). Nothing is rendered while the tab's bus has
 * no trial offset, so the row is exactly as it was. `useInstrumentHeaderText` is the chip's text for the row's fit.
 */
import { toNumerals } from '@shared/format'
import { Icon } from '../../components/Icon'
import { useApp } from '../../state'
import { useTabBus } from '../kit/bus'
import { offsetText, trialChipText } from '../kit/format'

/** The chip's whole text ('' when it is not drawn), for the header row's content. */
export function useInstrumentHeaderText(tabId: string | null): string {
  const { display } = useApp()
  const { trialOffsetMs } = useTabBus(tabId)
  return tabId === null || trialOffsetMs === 0 ? '' : toNumerals(trialChipText(trialOffsetMs), display.format.numerals)
}

export function InstrumentHeaderChips({ tabId }: { tabId: string | null }): React.JSX.Element | null {
  const { display } = useApp()
  const { trialOffsetMs } = useTabBus(tabId)
  if (tabId === null || trialOffsetMs === 0) return null
  const offset = toNumerals(offsetText(trialOffsetMs), display.format.numerals)
  return (
    <span className="hchip inst-trial" title={`A trial birth time, ${offset} from the recorded time (Sandhi ladder)`}>
      <Icon name="clock" size={12} />
      <span className="hchip-t">Trial</span> <b className="num">{offset}</b>
    </span>
  )
}
