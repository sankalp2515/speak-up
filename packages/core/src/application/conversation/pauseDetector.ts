import type { Clock } from '../../ports/index.js';
import { normalize } from '../../domain/text.js';

/**
 * Fires `onPause(text)` when interim transcripts stop changing for `pauseMs`.
 * Lets suggestions start while the partner is finishing their sentence, hiding most of the
 * ~2 s on-device session overhead measured in the speed test.
 */
export class PauseDetector {
  private timer: unknown;
  private lastText = '';
  private firedFor = '';

  constructor(
    private readonly clock: Clock,
    private pauseMs: number,
    private readonly onPause: (text: string) => void,
    private readonly minWords = 2,
  ) {}

  setPauseMs(ms: number): void {
    this.pauseMs = Math.max(150, ms);
  }

  /** Feed every interim transcript update. */
  interim(text: string): void {
    const t = text.trim();
    if (normalize(t) === normalize(this.lastText)) return;
    this.lastText = t;
    this.clear();
    if (t.split(/\s+/).filter(Boolean).length < this.minWords) return;
    this.timer = this.clock.setTimeout(() => {
      this.timer = undefined;
      if (normalize(this.lastText) !== normalize(this.firedFor)) {
        this.firedFor = this.lastText;
        this.onPause(this.lastText);
      }
    }, this.pauseMs);
  }

  /** Whether a speculative request was already fired for (normalized) `text`. */
  alreadyFiredFor(text: string): boolean {
    return normalize(text) === normalize(this.firedFor);
  }

  reset(): void {
    this.clear();
    this.lastText = '';
    this.firedFor = '';
  }

  private clear(): void {
    if (this.timer !== undefined) this.clock.clearTimeout(this.timer);
    this.timer = undefined;
  }
}
