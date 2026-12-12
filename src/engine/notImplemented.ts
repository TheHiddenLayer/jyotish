/**
 * The error a seam stub throws for a computation whose package has not landed yet (plan C2). Its `code` maps to the
 * IPC error code NOT_IMPLEMENTED, so the renderer shows "not available yet" instead of a partial or invented result.
 */
export class NotImplementedError extends Error {
  readonly code = 'NOT_IMPLEMENTED' as const
  constructor(what: string) {
    super(`${what} is not available yet`)
    this.name = 'NotImplementedError'
  }
}
