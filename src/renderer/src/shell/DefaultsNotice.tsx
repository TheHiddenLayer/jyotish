/**
 * Changed defaults (D21): when a default changed since the user's settings were written and their stored value still
 * equals the old default, the app says so once, in words (shell/defaultsText.ts: never a raw value), and offers Adopt
 * or Keep (or Review in Settings). Nothing changes until the user adopts. Adopt and Keep both record the current
 * defaults epoch, so the notice does not return.
 *
 * Each change reads `Label — “From” becomes “To”. Why.` (an option's label quoted, a number not); the published
 * sources behind it sit under a Technical details disclosure, a change with none having no row there (defaultsText.ts
 * proseText / technicalText). Its IAST words are tagged `lang="sa-Latn"` (`Txt`), as all chrome text.
 *
 * A neutral strip (I3: the one accent is the primary button's, not a decoration). While the choice is recorded the
 * buttons are `aria-disabled` (a disabled button would drop the focus it holds); before the notice goes, focus moves
 * to the chart name (else the content region), so a keyboard user does not restart from the top of the page.
 */
import { useEffect, useRef, useState } from 'react'
import type { PendingDefaultChange } from '@shared/types'
import { errorText, unwrap } from '../api'
import { Icon } from '../components/Icon'
import { restoreFocus, Txt } from '../components/ui'
import { useApp } from '../state'
import { changeSentence, proseText, technicalText } from './defaultsText'

export function DefaultsNotice({ onReview, inert }: { onReview: () => void; inert?: boolean }): React.JSX.Element | null {
  const { api, notify, applySettings, display } = useApp()
  const [list, setList] = useState<PendingDefaultChange[]>([])
  const [busy, setBusy] = useState(false)
  const ref = useRef<HTMLElement>(null)
  useEffect(() => {
    let alive = true
    api.pendingDefaultChanges().then(
      (r) => {
        if (alive && r.ok) setList(r.value)
      },
      () => undefined,
    )
    return () => {
      alive = false
    }
  }, [api])
  if (!list.length) return null
  const rows = list.map((c) => {
    const t = changeSentence(c)
    const last = c.steps[c.steps.length - 1]
    const why = last ? proseText(last.rationale, display.format) : { text: '', cites: [] }
    return { id: c.id, label: t.label, rest: t.rest, why: why.text, tech: last ? technicalText(last.source, why.cites) : '' }
  })
  const decide = async (ids: string[]): Promise<void> => {
    if (busy) return
    setBusy(true)
    try {
      const s = unwrap(await api.acceptDefaultChanges({ ids }))
      applySettings(s)
      if (ref.current?.contains(document.activeElement)) restoreFocus(null)
      setList([])
      notify(ids.length ? 'New defaults adopted.' : 'Kept your current settings.', 'success')
    } catch (e) {
      notify(`Could not record the choice: ${errorText(e)}`, 'error')
    } finally {
      setBusy(false)
    }
  }
  return (
    <section ref={ref} className="defaults-notice" role="region" aria-label="Changed defaults" inert={inert}>
      <Icon name="info" />
      <div className="dn-body">
        <h2 className="dn-title">{list.length === 1 ? 'A default setting has changed' : `${list.length} default settings have changed`}</h2>
        <ul className="dn-list">
          {rows.map((r) => (
            <li key={r.id}>
              <b>
                <Txt>{r.label}</Txt>
              </b>{' '}
              —{' '}
              <span className="dn-v">
                <Txt>{r.rest}</Txt>
              </span>{' '}
              <Txt>{r.why}</Txt>
            </li>
          ))}
        </ul>
        <p className="dn-note">Your settings stay as they are unless you adopt the new defaults.</p>
        {rows.some((r) => r.tech) && (
          <details className="dn-tech">
            <summary>Technical details</summary>
            <dl>
              {rows.map((r) =>
                r.tech ? (
                  <div key={r.id}>
                    <dt>
                      <Txt>{r.label}</Txt>
                    </dt>
                    <dd>
                      <Txt>{r.tech}</Txt>
                    </dd>
                  </div>
                ) : null,
              )}
            </dl>
          </details>
        )}
      </div>
      <div className="dn-actions">
        <button type="button" className="btn primary small" aria-disabled={busy || undefined} onClick={() => void decide(list.map((c) => c.id))}>
          Adopt new defaults
        </button>
        <button type="button" className="btn small" aria-disabled={busy || undefined} onClick={() => void decide([])}>
          Keep current
        </button>
        <button type="button" className="btn small" aria-disabled={busy || undefined} onClick={() => !busy && onReview()}>
          Review in Settings
        </button>
      </div>
    </section>
  )
}
