import type { Clock } from '../../ports/index.js';

interface Entry<V> {
  value: V;
  expiresAt: number;
}

/**
 * LRU cache with per-entry TTL. O(1) get/set using Map insertion order.
 * Used for suggestion results: repeated questions ("How are you?") answer instantly and offline.
 */
export class LruTtlCache<V> {
  private readonly map = new Map<string, Entry<V>>();
  private hits = 0;
  private misses = 0;

  constructor(
    private readonly capacity: number,
    private readonly ttlMs: number,
    private readonly clock: Pick<Clock, 'now'>,
  ) {
    if (capacity < 1) throw new RangeError('capacity must be ≥ 1');
  }

  get(key: string): V | undefined {
    const e = this.map.get(key);
    if (!e) {
      this.misses++;
      return undefined;
    }
    if (e.expiresAt <= this.clock.now()) {
      this.map.delete(key);
      this.misses++;
      return undefined;
    }
    // refresh recency
    this.map.delete(key);
    this.map.set(key, e);
    this.hits++;
    return e.value;
  }

  set(key: string, value: V): void {
    if (this.map.has(key)) this.map.delete(key);
    this.map.set(key, { value, expiresAt: this.clock.now() + this.ttlMs });
    while (this.map.size > this.capacity) {
      const oldest = this.map.keys().next().value as string;
      this.map.delete(oldest);
    }
  }

  /** Snapshot of live entries (oldest → newest) for persistence. */
  entries(): Array<[string, V, number]> {
    const now = this.clock.now();
    return [...this.map.entries()].filter(([, e]) => e.expiresAt > now).map(([k, e]) => [k, e.value, e.expiresAt]);
  }

  /** Restore from persistence, skipping expired entries. */
  load(entries: Array<[string, V, number]>): void {
    const now = this.clock.now();
    for (const [k, v, exp] of entries) {
      if (exp > now) this.map.set(k, { value: v, expiresAt: exp });
    }
    while (this.map.size > this.capacity) this.map.delete(this.map.keys().next().value as string);
  }

  get size(): number {
    return this.map.size;
  }

  stats(): { hits: number; misses: number; hitRate: number; size: number } {
    const total = this.hits + this.misses;
    return { hits: this.hits, misses: this.misses, hitRate: total ? this.hits / total : 0, size: this.map.size };
  }

  clear(): void {
    this.map.clear();
  }
}
