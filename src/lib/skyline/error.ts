export type ErrorCode = 'unreadable' | 'not-a-skyline' | 'build-failed' | 'example-failed' | 'unknown'

/** Trägt nur ein Kürzel, den Text dazu kennt die Oberfläche in der jeweiligen Sprache. */
export class SkylineError extends Error {
  readonly code: ErrorCode
  constructor(code: ErrorCode) {
    super(code)
    this.code = code
  }
}

export const errorCode = (e: unknown): ErrorCode => e instanceof SkylineError ? e.code : 'unknown'
