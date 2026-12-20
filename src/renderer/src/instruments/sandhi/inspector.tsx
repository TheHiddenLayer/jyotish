/**
 * The Sandhi Ladder's inspector section (INSTRUMENTS T1-06 Header; INSTRUMENTS-PORT §6.4 Ratify, R17 as reconciled;
 * docs/spec/redesign/IN-sandhi.md §2a): `Trial time`, on the Overview while the tab's Sandhi state is open on a chart
 * with a known time, under the Inspector's own `Birth time` section (§9 R35: one title per content). The readout
 * (`Recorded · U ±15 min` at t₀; off t₀ the trial note, the probe's clock reading and the rows the probe's value text
 * names), `Pin` and `Back to t₀`, and the Pins list (`—` with no pin, W15). The card publishes what it says at the
 * probe and at each pin for its tab (`publishSandhiInspector`); the section reads that and the tab's bus, so it states
 * nothing the card has not (D24: formatting and lookups only).
 */
import { useSyncExternalStore } from 'react'
import { toNumerals } from '@shared/format'
import { None, Txt } from '../../components/ui'
import { useApp } from '../../state'
import { setTrialOffset, tabBus, useTabBus } from '../kit/bus'
import { registerInspectorSection, type InspectorSectionProps } from '../kit/inspector'
import { offsetSec, trialNote, uTag } from './model'
import { SANDHI_OPEN } from './open'
import { pinAt, usePins } from './pins'

/** What the card says at its probe and at each pin, for one tab (IN-sandhi §2a). */
export interface SandhiReadout {
  /** The probe's offset (ms from t₀) these words are for. */
  probeMs: number
  /** The probe's clock reading, or that it is computing; null where there is none. */
  reading: string | null
  /** The rows the probe's value text names (`D9 Lagna Makara · Deva; 6 others as recorded`). */
  rows: string
  /** Each pin: its offset, its clock reading and its line of the spoken list (`Pin P1 +4:12: plus 4 minutes …`). */
  pins: readonly { ms: number; reading: string | null; line: string }[]
}

const byTab = new Map<string, SandhiReadout>()
const listeners = new Set<() => void>()

function subscribe(l: () => void): () => void {
  listeners.add(l)
  return () => listeners.delete(l)
}

/** The card's words for a tab; `undefined` when the card leaves (the state's close, a view switch). */
export function publishSandhiInspector(tabId: string, r: SandhiReadout | undefined): void {
  if (r === undefined ? !byTab.delete(tabId) : byTab.get(tabId) === r) return
  if (r !== undefined) byTab.set(tabId, r)
  for (const l of [...listeners]) l()
}

export function TrialTimeSection({ chart, tabId }: InspectorSectionProps): React.JSX.Element | null {
  const { display, announce } = useApp()
  const ms = useTabBus(tabId).trialOffsetMs
  const pins = usePins(tabId)
  const said = useSyncExternalStore(subscribe, () => byTab.get(tabId), () => byTab.get(tabId))
  const s = chart.sensitivity
  if (!s) return null
  const numerals = display.format.numerals
  const num = (x: string): string => toNumerals(x, numerals)
  // the card's words for this very offset only: a readout one probe step behind is not shown
  const at = said && said.probeMs === ms ? said : null
  return (
    <div className="sl-ins">
      <p className={`sl-ins-r${ms !== 0 ? ' sl-ins-trial' : ''}`}>{ms !== 0 ? trialNote(ms, num) : `Recorded · ${uTag(s, numerals)}`}</p>
      {ms !== 0 && at && (
        <p className="sl-ins-p">
          {at.reading && <span className="num">{`${at.reading}: `}</span>}
          <Txt>{at.rows}</Txt>
        </p>
      )}
      <div className="sl-ins-b">
        <button type="button" className="btn small" title="Pin the probe (P)" onClick={() => announce(num(pinAt(tabId, ms)))}>
          Pin
        </button>
        <button
          type="button"
          className="btn small"
          aria-disabled={ms === 0}
          title={ms === 0 ? 'The probe is at t₀' : 'Back to the recorded time (Home)'}
          onClick={() => {
            if (ms !== 0) setTrialOffset(tabId, 0)
          }}
        >
          Back to t₀
        </button>
      </div>
      <dl className="kv sl-ins-pins" aria-label="Pins">
        {pins.length === 0 ? (
          <>
            <dt>Pins</dt>
            {/* the one empty value (W15): `—` drawn, `none` spoken */}
            <dd>
              <None title="P pins the probe" />
            </dd>
          </>
        ) : (
          pins.map((p, i) => {
            const w = said?.pins.find((x) => x.ms === p)
            return [
              <dt key={`${p}-k`}>{num(`P${i + 1}`)}</dt>,
              <dd key={`${p}-v`} className="num" title={w?.line}>
                {num(offsetSec(p))}
                {w?.reading ? ` · ${w.reading}` : ''}
              </dd>,
            ]
          })
        )}
      </dl>
    </div>
  )
}

registerInspectorSection({
  id: 'sandhi.trialTime',
  title: 'Trial time',
  order: 10,
  applies: (p) => p.section === 'overview' && !!p.chart.sensitivity && !p.chart.unknownTime && tabBus(p.tabId).open[SANDHI_OPEN] === true,
  Body: TrialTimeSection,
})
