import type { Clock } from '../../ports/index.js';

export type BreakerState = 'closed' | 'open' | 'half-open';

/**
 * Classic circuit breaker. After `failureThreshold` consecutive failures the route opens for
 * `cooldownMs`; then one probe is allowed (half-open). Success closes it, failure re-opens it.
 * Prevents a crashed GPU session or exhausted quota from adding a timeout to every turn.
 */
export class CircuitBreaker {
  private failures = 0;
  private openedAt = 0;
  private state: BreakerState = 'closed';
  private probeInFlight = false;

  constructor(
    private readonly clock: Pick<Clock, 'now'>,
    private readonly failureThreshold = 3,
    private readonly cooldownMs = 60_000,
  ) {}

  /** Whether a request may proceed now. Claims the single half-open probe slot when applicable. */
  allow(): boolean {
    if (this.state === 'closed') return true;
    if (this.state === 'open') {
      if (this.clock.now() - this.openedAt >= this.cooldownMs) {
        this.state = 'half-open';
        this.probeInFlight = false;
      } else {
        return false;
      }
    }
    // half-open: allow exactly one probe
    if (this.probeInFlight) return false;
    this.probeInFlight = true;
    return true;
  }

  success(): void {
    this.failures = 0;
    this.state = 'closed';
    this.probeInFlight = false;
  }

  failure(): void {
    this.probeInFlight = false;
    if (this.state === 'half-open') {
      this.trip();
      return;
    }
    this.failures++;
    if (this.failures >= this.failureThreshold) this.trip();
  }

  /** Aborts are not the route's fault: release the probe slot without counting a failure. */
  release(): void {
    this.probeInFlight = false;
  }

  current(): BreakerState {
    if (this.state === 'open' && this.clock.now() - this.openedAt >= this.cooldownMs) return 'half-open';
    return this.state;
  }

  private trip(): void {
    this.state = 'open';
    this.openedAt = this.clock.now();
    this.failures = 0;
  }
}
