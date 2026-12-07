/** State transitions of components/ErrorBoundary (kept JSX-free so they are unit-testable). */

export interface BoundaryState {
  error: Error | null
  key: string | undefined
}

/** getDerivedStateFromError: anything thrown becomes an Error to display. */
export function boundaryErrorState(thrown: unknown): Pick<BoundaryState, 'error'> {
  return { error: thrown instanceof Error ? thrown : new Error(String(thrown)) }
}

/** getDerivedStateFromProps: a new reset key (other tab or chart) clears the error and remounts the content. */
export function boundaryResetState(resetKey: string | undefined, state: BoundaryState): BoundaryState | null {
  return resetKey !== state.key ? { error: null, key: resetKey } : null
}
