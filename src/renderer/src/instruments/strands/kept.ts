/**
 * The Gocara Strands' kept replies (docs/spec/redesign/IN-strands.md §5, R-R): a request's last landed reply stands in
 * while another request runs (a strand turned on keeps the others drawn), never for the request it answered.
 */
import { useState } from 'react'
import type { Joint } from '../kit/cache'

/**
 * A request's last landed reply and the tag it was asked under, kept while another request runs (state from the previous
 * render). It stands in only for another request: while the card asks the very request the reply answered (`key`), the
 * card draws what the cache holds, so after the cache was emptied (the kit's cold start) the series pends until its reply
 * lands. A hidden card re-renders (`<Activity>`), so letting the reply go as the card hides would keep nothing.
 */
export function useKept<T, Tag>(j: Joint<[T]>, tag: Tag, key: string): { value: T; tag: Tag } | null {
  const [kept, setKept] = useState<{ value: T; tag: Tag; key: string } | null>(null)
  const now = j.status === 'done' ? j.values[0] : null
  if (now !== null && (now !== kept?.value || key !== kept.key)) {
    const next = { value: now, tag, key }
    setKept(next)
    return next
  }
  return now === null && kept?.key === key ? null : kept
}
