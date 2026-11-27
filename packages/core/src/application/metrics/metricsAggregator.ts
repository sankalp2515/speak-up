import { dayKey } from '../../domain/text.js';
import { METRICS_KEYS, type MetricsDelta } from '../../domain/types.js';
import type { Clock, LocalStore, MetricsRepository } from '../../ports/index.js';

const OUTBOX = 'metricsOutbox';

/**
 * Batches content-free counters and flushes them as commutative increments.
 * - Batching keeps each daily doc far below Firestore's ~1 write/s sustained limit.
 * - Failed flushes go to a local outbox and are retried (increments are order-independent,
 *   so retries are safe; at-least-once delivery may at worst double-count a failed-then-succeeded batch,
 *   which we accept for non-billing metrics).
 */
export class MetricsAggregator {
  private pending = new Map<string, MetricsDelta>();
  private timer: unknown;
  private flushing: Promise<void> | null = null;

  constructor(
    private readonly repo: MetricsRepository,
    private readonly clock: Clock,
    private readonly getUid: () => string | null,
    private readonly store?: LocalStore,
    private readonly flushIntervalMs = 30_000,
  ) {}

  record(delta: MetricsDelta): void {
    const day = dayKey(this.clock.now());
    const cur = this.pending.get(day) ?? {};
    for (const k of METRICS_KEYS) {
      const v = delta[k];
      if (typeof v === 'number' && Number.isFinite(v) && v > 0) cur[k] = (cur[k] ?? 0) + Math.round(v);
    }
    this.pending.set(day, cur);
    if (this.timer === undefined) {
      this.timer = this.clock.setTimeout(() => {
        this.timer = undefined;
        void this.flush();
      }, this.flushIntervalMs);
    }
  }

  /** Flush now (call on visibilitychange → hidden and before unload). */
  flush(): Promise<void> {
    if (this.flushing) return this.flushing;
    this.flushing = this.doFlush().finally(() => {
      this.flushing = null;
    });
    return this.flushing;
  }

  private async doFlush(): Promise<void> {
    const uid = this.getUid();
    if (!uid) return;
    const batch = this.pending;
    this.pending = new Map();
    const outbox = (await this.store?.all<{ day: string; delta: MetricsDelta }>(OUTBOX).catch(() => [])) ?? [];
    if (this.store && outbox.length) await this.store.clear(OUTBOX).catch(() => undefined);

    const work: Array<{ day: string; delta: MetricsDelta }> = [...outbox, ...[...batch].map(([day, delta]) => ({ day, delta }))];
    for (const item of work) {
      try {
        await this.repo.increment(uid, item.day, item.delta);
      } catch {
        if (this.store) await this.store.set(OUTBOX, `${item.day}-${this.clock.now()}-${Math.random()}`, item).catch(() => undefined);
        else this.merge(item.day, item.delta);
      }
    }
  }

  private merge(day: string, delta: MetricsDelta): void {
    const cur = this.pending.get(day) ?? {};
    for (const k of METRICS_KEYS) if (delta[k]) cur[k] = (cur[k] ?? 0) + (delta[k] ?? 0);
    this.pending.set(day, cur);
  }
}
