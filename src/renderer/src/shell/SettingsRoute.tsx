/**
 * Settings route (plan-redesign §2.1): replaces the header and canvas; "Back to chart" or Esc returns. The header sits
 * on the body's grid (settings.css `.st-root`): Back over the section tablist, the title over the settings column, on
 * one baseline.
 */
import { useEffect, useRef } from 'react'
import { Icon } from '../components/Icon'
import { SettingsView } from '../views/Settings'

export function SettingsRoute({ onBack, backLabel }: { onBack: () => void; backLabel: string }): React.JSX.Element {
  const back = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    back.current?.focus()
  }, [])
  return (
    <div className="settings-route">
      <div className="route-h">
        <button ref={back} type="button" className="btn small back" onClick={onBack} aria-keyshortcuts="Escape" title={backLabel}>
          <Icon name="arrowl" size={12} />
          <span className="back-t">{backLabel}</span>
        </button>
        <h1 className="route-title">Settings</h1>
      </div>
      <div className="route-body">
        <SettingsView />
      </div>
    </div>
  )
}
