/**
 * Typed results of the IPC API (src/shared/api.ts): unwrap a `Result`, the error that carries the engine's code, and an
 * error's text for a message. Pure: no DOM or Vite globals, so the models that import it run and type-check under Node
 * too (vitest, tsconfig.node.json). Loading the bridge itself (`window.jyotish`, or the dev-only mock) is ./bridge.
 */
import type { Result } from '@shared/api'

/** An engine or IPC error, carrying its code (`INVALID_INPUT`, `ENGINE_UNAVAILABLE`, …). */
export class EngineCallError extends Error {
  constructor(
    public readonly code: string,
    message: string,
  ) {
    super(message)
  }
}

/** Unwrap a Result, throwing an EngineCallError carrying the engine code. */
export function unwrap<T>(r: Result<T>): T {
  if (r.ok) return r.value
  throw new EngineCallError(r.error.code, r.error.message)
}

/**
 * An error's text for a message the user reads: the message alone. The engine's code (`INVALID_INPUT`) is for a
 * tooltip or a details line (`errorCode`, `errorDetail`), never the start of a sentence in a toast.
 */
export function errorText(e: unknown): string {
  if (e instanceof Error) return e.message
  return String(e)
}

/** The engine or IPC code an error carries (`INVALID_INPUT`), or null for any other error. */
export function errorCode(e: unknown): string | null {
  return e instanceof EngineCallError ? e.code : null
}

/** The error in full for a tooltip or a details line: the code, then the message (`INVALID_INPUT: …`). */
export function errorDetail(e: unknown): string {
  const code = errorCode(e)
  return code === null ? errorText(e) : `${code}: ${errorText(e)}`
}
