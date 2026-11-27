/**
 * Typed error model. Every failure crossing a layer boundary is a SpeakUpError with a stable code,
 * so the UI can map codes to human copy and telemetry can aggregate them without content.
 */
export type ErrorCode =
  | 'DEVICE_UNAVAILABLE'
  | 'DEVICE_TIMEOUT'
  | 'CLOUD_DISABLED'
  | 'CLOUD_BUDGET_EXCEEDED'
  | 'CLOUD_TIMEOUT'
  | 'OFFLINE'
  | 'INVALID_OUTPUT'
  | 'BREAKER_OPEN'
  | 'ABORTED'
  | 'PERMISSION_DENIED'
  | 'INVITE_INVALID'
  | 'INVITE_EXPIRED'
  | 'VERSION_CONFLICT'
  | 'VALIDATION_FAILED'
  | 'SPEECH_UNAVAILABLE'
  | 'UNKNOWN';

export class SpeakUpError extends Error {
  readonly code: ErrorCode;
  readonly retryable: boolean;
  readonly route: string | undefined;
  override readonly cause: unknown;

  constructor(code: ErrorCode, message: string, opts: { retryable?: boolean; route?: string; cause?: unknown } = {}) {
    super(message);
    this.name = 'SpeakUpError';
    this.code = code;
    this.retryable = opts.retryable ?? false;
    this.route = opts.route;
    this.cause = opts.cause;
  }

  static is(e: unknown, code?: ErrorCode): e is SpeakUpError {
    return e instanceof SpeakUpError && (code === undefined || e.code === code);
  }

  /** Normalizes anything thrown into a SpeakUpError (AbortError → ABORTED). */
  static from(e: unknown, fallback: ErrorCode = 'UNKNOWN', route?: string): SpeakUpError {
    if (e instanceof SpeakUpError) return e;
    const name = (e as { name?: string } | null)?.name;
    if (name === 'AbortError') return new SpeakUpError('ABORTED', 'Request aborted', { route, cause: e });
    const msg = e instanceof Error ? e.message : String(e);
    return new SpeakUpError(fallback, msg, { route, cause: e });
  }
}
