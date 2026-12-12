/**
 * The view instant in the time bar (I5, A6; INSTRUMENTS-PORT §4.8; docs/spec/redesign/IK.md §10): while the tab's
 * instant is not now, `at 2027-03-16 07:35 · Now N` beside the MD/AD/PD chain, the date and time in the display zone
 * and format; `Now` (and the key `N`, bound by the time bar's owner, its cap shown only with single-key shortcuts on,
 * D29) returns the instant to now. Nothing is drawn while the instant is now. Instrument headers never carry it.
 */
import type { ChartResult } from '@shared/types'
import { Keys, Txt } from '../../components/ui'
import { displayZone, fmtDateTime } from '../../model/time'
import { useApp } from '../../state'
import { toNow, useTabBus } from '../kit/bus'

export function InstantChip({ chart, tabId }: { chart: ChartResult; tabId: string }): React.JSX.Element | null {
  const { display } = useApp()
  const { instant } = useTabBus(tabId)
  if (instant === 'now') return null
  const singleKeys = display.ui.singleKeyShortcuts
  const when = fmtDateTime(instant, displayZone(chart.input, chart.time, display), display)
  return (
    <span className="inst-instant">
      <span>
        at <Txt>{when}</Txt>
      </span>
      <span className="inst-instant-sep" aria-hidden="true">
        ·
      </span>
      <button type="button" className="linklike" aria-keyshortcuts={singleKeys ? 'N' : undefined} title={singleKeys ? 'Back to now (N)' : 'Back to now'} onClick={() => toNow(tabId)}>
        Now
        {singleKeys && <Keys chord="n" />}
      </button>
    </span>
  )
}
