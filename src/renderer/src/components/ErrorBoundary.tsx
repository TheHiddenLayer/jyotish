/**
 * Render-error boundary: a throw while rendering one view (e.g. a malformed instant reaching a formatter) shows the
 * error in place of that view and keeps the rest of the app usable, instead of unmounting the whole window.
 * `resetKey` remounts the content when it changes (another tab or chart).
 */
import { Component, type ErrorInfo, type ReactNode } from 'react'
import { boundaryErrorState, boundaryResetState, type BoundaryState } from '../model/errorBoundary'

interface Props {
  children: ReactNode
  resetKey?: string
  label?: string
}

export class ErrorBoundary extends Component<Props, BoundaryState> {
  override state: BoundaryState = { error: null, key: this.props.resetKey }

  static getDerivedStateFromError(error: unknown): Partial<BoundaryState> {
    return boundaryErrorState(error)
  }

  static getDerivedStateFromProps(props: Props, state: BoundaryState): BoundaryState | null {
    return boundaryResetState(props.resetKey, state)
  }

  override componentDidCatch(error: unknown, info: ErrorInfo): void {
    console.error(`View failed to render${this.props.label ? ` (${this.props.label})` : ''}:`, error, info.componentStack)
  }

  override render(): ReactNode {
    const { error } = this.state
    if (error === null) return this.props.children
    return (
      <div className="banner error" role="alert">
        <strong>This view could not be displayed{this.props.label ? ` (${this.props.label})` : ''}.</strong> {error.message}
        <div>
          <button type="button" className="btn small" onClick={() => this.setState({ error: null })}>
            Try again
          </button>
        </div>
      </div>
    )
  }
}
