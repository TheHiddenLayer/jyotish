/** The dasha module's error type (its own file so that every dasha module can throw it without an import cycle). */
export class DashaError extends Error {
  constructor(
    readonly code: 'INVALID_INPUT' | 'INTERNAL',
    message: string,
  ) {
    super(message)
    this.name = 'DashaError'
  }
}
