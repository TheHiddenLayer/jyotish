/**
 * The status bar's bus-driven item (A6; INSTRUMENTS-PORT §3.3, §4.8; docs/spec/redesign/IK.md §10, §13), mounted once
 * in the status bar. While the active tab holds a trial offset from the Sandhi ladder it reads `Trial +4:12 · not the
 * recorded time` in `--caution` (a status item, `data-st="instrument"`: measured by the bar's fit and never given way,
 * the others give way first); otherwise it renders nothing, so the bar is exactly as it was.
 *
 * Mounted on every screen, it is also where the kit's per-window driver runs (kit/cache `useInstrumentTabs`: the idle
 * prefetcher for the active tab's chart and bus state, and dropping what belongs to tabs that have closed), since
 * INSTRUMENTS-PORT §3.3 gives the kit this mount and the header's and no other (IK.md §13).
 */
import { toNumerals } from '@shared/format'
import { Icon } from '../../components/Icon'
import { Txt } from '../../components/ui'
import { useWorkspace } from '../../shell/workspace'
import { useApp } from '../../state'
import { useTabBus } from '../kit/bus'
import { useInstrumentTabs } from '../kit/cache'
import { trialStatusText } from '../kit/format'

/** The item's whole text ('' when it is not drawn), for the status bar's fit. */
export function useInstrumentStatusText(): string {
  const { display } = useApp()
  const tabId = useWorkspace().activeTab?.id ?? null
  const { trialOffsetMs } = useTabBus(tabId)
  return tabId === null || trialOffsetMs === 0 ? '' : toNumerals(trialStatusText(trialOffsetMs), display.format.numerals)
}

export function InstrumentStatus(): React.JSX.Element | null {
  const { state, activeTab } = useWorkspace()
  useInstrumentTabs(
    state.tabs.map((t) => t.id),
    activeTab?.id ?? null,
    activeTab?.chart ?? null,
  )
  const text = useInstrumentStatusText()
  if (!text) return null
  return (
    <span data-st="instrument" className="st inst-status">
      <Icon name="clock" size={12} />
      <span>
        <Txt>{text}</Txt>
      </span>
    </span>
  )
}
