/**
 * Fatigue-aware pacing (docs/PRODUCT-DEPTH.md #10). Watches how long the speaker takes from replies appearing to
 * speaking one. When recent replies take much longer than their own usual pace, the UI offers "Low energy"
 * (fewer, shorter replies). It only suggests: the speaker decides. On device, in memory, content-free.
 */
export interface FatigueOptions {
  /** Recent window compared against the baseline. */
  recent: number;
  /** Minimum samples before a personal baseline exists. */
  minBaseline: number;
  /** Recent median must be this many times the baseline... */
  ratio: number;
  /** ...and at least this slow in absolute terms (ms). */
  floorMs: number;
  /** Without a baseline, a recent median above this (ms) still counts. */
  absoluteMs: number;
  max: number;
}

export const DEFAULT_FATIGUE: FatigueOptions = { recent: 4, minBaseline: 6, ratio: 1.6, floorMs: 8000, absoluteMs: 30_000, max: 40 };

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
};

export class FatigueTracker {
  private samples: number[] = [];
  constructor(private readonly o: FatigueOptions = DEFAULT_FATIGUE) {}

  /** Time from replies shown to a reply spoken (ms). Outliers above 5 min (walked away) are ignored. */
  record(ms: number): void {
    if (!(ms > 0) || ms > 300_000) return;
    this.samples.push(ms);
    if (this.samples.length > this.o.max) this.samples.shift();
  }

  /** True when the speaker seems to be slowing down. */
  tired(): boolean {
    const { recent, minBaseline, ratio, floorMs, absoluteMs } = this.o;
    if (this.samples.length < recent) return false;
    const now = median(this.samples.slice(-recent));
    const before = this.samples.slice(0, -recent);
    if (before.length >= minBaseline) return now >= floorMs && now >= median(before) * ratio;
    return now >= absoluteMs;
  }

  reset(): void { this.samples = []; }
}
