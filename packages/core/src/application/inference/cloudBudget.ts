import type { Clock } from '../../ports/index.js';
import { dayKey } from '../../domain/text.js';

/**
 * Client-side cloud spend guard: a token bucket (burst = perMinute, refilled continuously)
 * plus a hard daily cap. Defence in depth on top of App Check + AI Logic per-user limits,
 * protecting the free-tier quota shared by every judge and user of the project.
 */
export class CloudBudget {
  private tokens: number;
  private lastRefill: number;
  private day: string;
  private usedToday = 0;

  constructor(
    private readonly clock: Pick<Clock, 'now'>,
    private perMinute: number,
    private perDay: number,
  ) {
    this.tokens = perMinute;
    this.lastRefill = clock.now();
    this.day = dayKey(clock.now());
  }

  reconfigure(perMinute: number, perDay: number): void {
    this.perMinute = Math.max(0, perMinute);
    this.perDay = Math.max(0, perDay);
    this.tokens = Math.min(this.tokens, this.perMinute);
  }

  /** Attempts to consume one unit. Returns false when the minute bucket or daily cap is exhausted. */
  take(): boolean {
    this.refill();
    if (this.usedToday >= this.perDay || this.tokens < 1) return false;
    this.tokens -= 1;
    this.usedToday += 1;
    return true;
  }

  /** Give a unit back (e.g. the request was aborted before reaching the network). */
  refund(): void {
    this.tokens = Math.min(this.perMinute, this.tokens + 1);
    this.usedToday = Math.max(0, this.usedToday - 1);
  }

  remaining(): { minute: number; day: number } {
    this.refill();
    return { minute: Math.floor(this.tokens), day: Math.max(0, this.perDay - this.usedToday) };
  }

  private refill(): void {
    const now = this.clock.now();
    const today = dayKey(now);
    if (today !== this.day) {
      this.day = today;
      this.usedToday = 0;
    }
    const elapsed = now - this.lastRefill;
    if (elapsed > 0) {
      this.tokens = Math.min(this.perMinute, this.tokens + (elapsed / 60_000) * this.perMinute);
      this.lastRefill = now;
    }
  }
}
