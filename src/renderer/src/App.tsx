/**
 * Application root: loads the API (the real bridge, or, in dev builds only, the mock when `window.jyotish` is
 * undefined) and the settings, then renders the providers and the shell (shell/AppShell.tsx). While loading, the
 * window shows the theme's canvas colour only (P10: no light frame on a dark start, no flash of text).
 */
import { useEffect, useState } from 'react'
import type { AppSettings } from '@shared/types'
import { errorText, unwrap } from './api'
import { BridgeError, loadApi, type ApiHandle } from './bridge'
import { AppShell } from './shell/AppShell'
import { WorkspaceProvider } from './shell/workspace'
import { AppProvider, NowProvider } from './state'

type Boot = { state: 'loading' } | { state: 'error'; message: string; bridge: boolean } | { state: 'ready'; handle: ApiHandle; settings: AppSettings }

export function App(): React.JSX.Element {
  const [boot, setBoot] = useState<Boot>({ state: 'loading' })
  useEffect(() => {
    let alive = true
    const run = async (): Promise<void> => {
      try {
        const handle = await loadApi()
        const settings = unwrap(await handle.api.getSettings())
        if (alive) setBoot({ state: 'ready', handle, settings })
      } catch (e) {
        if (alive) setBoot({ state: 'error', message: errorText(e), bridge: e instanceof BridgeError })
      }
    }
    void run()
    return () => {
      alive = false
    }
  }, [])

  if (boot.state === 'loading') return <div className="boot" aria-busy="true" />
  if (boot.state === 'error') {
    return (
      <div className="boot error" role="alert">
        <h1>Jyotish could not start</h1>
        <p>{boot.message}</p>
        {boot.bridge && <p className="muted">The preload bridge does not expose the full API. The mock engine is available only in development (`npm run dev`, renderer opened in a plain browser).</p>}
      </div>
    )
  }
  return (
    <AppProvider api={boot.handle.api} mock={boot.handle.mock} initialSettings={boot.settings}>
      <NowProvider>
        <WorkspaceProvider>
          <AppShell />
        </WorkspaceProvider>
      </NowProvider>
    </AppProvider>
  )
}
