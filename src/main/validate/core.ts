/**
 * Primitive validators for IPC payloads (the renderer is untrusted input). Each returns the checked value or throws
 * `ValidationError` (code INVALID_INPUT) naming the offending path. Frozen with validate/index.ts (plan C2).
 */

export class ValidationError extends Error {
  readonly code = 'INVALID_INPUT' as const
  constructor(message: string) {
    super(message)
    this.name = 'ValidationError'
  }
}

export type Rec = Record<string, unknown>

export function fail(path: string, what: string): never {
  throw new ValidationError(`${path}: ${what}`)
}

export function record(v: unknown, path: string): Rec {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) fail(path, 'expected an object')
  return v as Rec
}

export function str(v: unknown, path: string, maxLen: number, opts: { allowEmpty?: boolean } = {}): string {
  if (typeof v !== 'string') fail(path, 'expected a string')
  if (v.length > maxLen) fail(path, `longer than ${maxLen} characters`)
  if (!opts.allowEmpty && v.trim().length === 0) fail(path, 'must not be empty')
  return v
}

export function num(v: unknown, path: string, min: number, max: number): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) fail(path, 'expected a finite number')
  if (v < min || v > max) fail(path, `${v} outside [${min}, ${max}]`)
  return v
}

export function int(v: unknown, path: string, min: number, max: number): number {
  const n = num(v, path, min, max)
  if (!Number.isInteger(n)) fail(path, 'expected an integer')
  return n
}

export function bool(v: unknown, path: string): boolean {
  if (typeof v !== 'boolean') fail(path, 'expected a boolean')
  return v
}

export function oneOf<T extends string | number>(v: unknown, path: string, values: readonly T[]): T {
  if (!(values as readonly unknown[]).includes(v)) fail(path, `expected one of ${values.join(', ')}`)
  return v as T
}

export function optional<T>(v: unknown, f: (x: unknown) => T): T | undefined {
  return v === undefined ? undefined : f(v)
}

/** An array of at most `maxLen` items, each checked by `item`. */
export function list<T>(v: unknown, path: string, maxLen: number, item: (x: unknown, path: string) => T): T[] {
  if (!Array.isArray(v)) fail(path, 'expected an array')
  if (v.length > maxLen) fail(path, `more than ${maxLen} entries`)
  return v.map((x, i) => item(x, `${path}[${i}]`))
}

export function noArgs(v: unknown): void {
  if (v !== undefined) fail('request', 'this method takes no arguments')
}
