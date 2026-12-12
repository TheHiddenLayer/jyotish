/**
 * Help: what the app is built on, and the attribution the data licences require (GeoNames CC BY 4.0, Swiss
 * Ephemeris). Links use target="_blank": the main process denies the new window and opens only https:// URLs via
 * shell.openExternal. Focus starts on the title (plan-redesign §2.2). While single-key shortcuts are off (D29) the
 * inert `?` is not advertised: the button below is the way to the sheet. The versions line is the status bar's
 * (`Versions`) in full: the app's version before it, the runtime after it.
 */
import type { AppInfo } from '@shared/api'
import { Dialog, Keys } from '../components/ui'
import { useApp } from '../state'
import { Versions } from './StatusBar'

export function HelpDialog({ onClose, onShortcuts, info, opener }: { onClose: () => void; onShortcuts: () => void; info: AppInfo | null; opener?: HTMLElement | null }): React.JSX.Element {
  const { display } = useApp()
  return (
    <Dialog title="Help" onClose={onClose} initialFocus="title" opener={opener}>
      <p>
        Every value on screen comes from the calculation engine; the window only formats it. Press <Keys chord="mod+k" spoken /> to find a view, a chart or a command
        {display.ui.singleKeyShortcuts ? (
          <>
            , and <Keys chord="?" spoken /> for all keyboard shortcuts.
          </>
        ) : (
          '.'
        )}
      </p>
      <p>
        <button type="button" className="btn small" onClick={onShortcuts}>
          Keyboard shortcuts
        </button>
      </p>
      <h3 className="h-small">Credits</h3>
      <ul className="small credits">
        <li>
          Places:{' '}
          <a className="linklike" href="https://www.geonames.org/" target="_blank" rel="noreferrer">
            GeoNames
          </a>{' '}
          (place data, licensed under{' '}
          <a className="linklike" href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">
            CC BY 4.0
          </a>
          ).
        </li>
        <li>
          Ephemeris:{' '}
          <a className="linklike" href="https://www.astro.com/swisseph/" target="_blank" rel="noreferrer">
            Swiss Ephemeris
          </a>{' '}
          by Astrodienst AG, dual-licensed under the GNU AGPL v3 or the Swiss Ephemeris Professional License.
        </li>
        <li>Time zones: the IANA time zone database as built into the app’s runtime (ICU).</li>
      </ul>
      {info && (
        <p className="small muted">
          <Versions info={info} scope="full" />
        </p>
      )}
    </Dialog>
  )
}
