/**
 * Stale-while-revalidate with a request sequence guard (plan-redesign P8, §3.4, §3.5; docs/spec/redesign/U5.md §2):
 * a recompute never blanks the view. The last value stays (the view dims it) until the response of the newest request
 * arrives; a response that is not the newest request's (out of order, or superseded) is dropped.
 */
import { useCallback, useEffect, useReducer, useRef, useState } from 'react'
import { errorText } from '../api'

export interface SwrState<T> {
  /** Sequence number of the newest request (0 = none yet). */
  seq: number
  /** The key of the newest request. */
  key: string | null
  /** The last value that arrived for a newest request, and the key it answers. */
  value: T | null
  valueKey: string | null
  /** The newest request has not answered yet. */
  pending: boolean
  /** The newest request failed (the last value stays). */
  error: string | null
}

export type SwrAction<T> =
  | { type: 'request'; seq: number; key: string }
  | { type: 'resolve'; seq: number; value: T }
  | { type: 'reject'; seq: number; error: string }

export function swrInitial<T>(): SwrState<T> {
  return { seq: 0, key: null, value: null, valueKey: null, pending: false, error: null }
}

export function swrReducer<T>(s: SwrState<T>, a: SwrAction<T>): SwrState<T> {
  switch (a.type) {
    case 'request':
      if (a.seq <= s.seq) return s // an older request issued late
      return { ...s, seq: a.seq, key: a.key, pending: true, error: null }
    case 'resolve':
      if (a.seq !== s.seq) return s // out of order or superseded: never overwrite a newer answer
      return { ...s, value: a.value, valueKey: s.key, pending: false, error: null }
    case 'reject':
      if (a.seq !== s.seq) return s
      return { ...s, pending: false, error: a.error }
  }
}

/**
 * True once the same pending `token` (e.g. the request key; null = nothing pending) has held for `ms`: the
 * "Updating…" note appears only after 150 ms (plan-redesign §3.4).
 */
export function useDelayed(token: string | null, ms: number): boolean {
  const [late, setLate] = useState<string | null>(null)
  useEffect(() => {
    if (token === null) return
    const t = setTimeout(() => setLate(token), ms)
    return () => clearTimeout(t)
  }, [token, ms])
  return token !== null && late === token
}

/**
 * Runs `fetch` whenever `key` changes (null = nothing to fetch) and keeps the last answer while the next is in flight.
 * `fetch` is read from a ref, so a new closure with the same key does not refetch. `retry` runs the same key again (an
 * error's "Try again", U5 QA2 #16): a new request in the sequence, so it clears the error and keeps the last value. An
 * effect created again for the key and attempt it last asked asks nothing (U1 Chart tabs stay mounted, SCOPE C148): a
 * section shown again under `<Activity>` has its effects created again, and asking again showed the held answer as
 * pending, so `useDelayed`, still holding that key from a first slow answer, drew the slow state at once.
 */
export function useSwr<T>(key: string | null, fetch: () => Promise<T>): SwrState<T> & { retry: () => void } {
  const [state, dispatch] = useReducer(swrReducer<T>, undefined, swrInitial<T>)
  const [attempt, setAttempt] = useState(0)
  const seq = useRef(0)
  // the attempt and key last asked; their answer, held or still to come, stands
  const asked = useRef<string | null>(null)
  const fetchRef = useRef(fetch)
  useEffect(() => {
    fetchRef.current = fetch
  })
  useEffect(() => {
    if (key === null) {
      asked.current = null
      return
    }
    const id = `${attempt}|${key}`
    if (asked.current === id) return
    asked.current = id
    const n = ++seq.current
    dispatch({ type: 'request', seq: n, key })
    fetchRef.current().then(
      (value) => dispatch({ type: 'resolve', seq: n, value }),
      (e: unknown) => dispatch({ type: 'reject', seq: n, error: errorText(e) }),
    )
  }, [key, attempt])
  const retry = useCallback(() => setAttempt((x) => x + 1), [])
  return { ...state, retry }
}
