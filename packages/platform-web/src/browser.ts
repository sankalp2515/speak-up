/** Small browser adapters: network status, crypto IDs, content-free telemetry. */
import type { IdGenerator, InferenceEvent, NetworkStatusPort, TelemetryPort, Unsubscribe } from '@speakup/core';

export class BrowserNetwork implements NetworkStatusPort {
  online(): boolean {
    return typeof navigator === 'undefined' ? true : navigator.onLine;
  }
  subscribe(cb: (online: boolean) => void): Unsubscribe {
    const on = () => cb(true);
    const off = () => cb(false);
    addEventListener('online', on);
    addEventListener('offline', off);
    return () => {
      removeEventListener('online', on);
      removeEventListener('offline', off);
    };
  }
}

export class CryptoIds implements IdGenerator {
  id(): string {
    return crypto.randomUUID();
  }
  /** Uniform random string via rejection sampling (no modulo bias). */
  random(length: number, alphabet: string): string {
    const n = alphabet.length;
    const max = 256 - (256 % n);
    const out: string[] = [];
    const buf = new Uint8Array(length * 2);
    while (out.length < length) {
      crypto.getRandomValues(buf);
      for (const b of buf) {
        if (b < max) out.push(alphabet[b % n]!);
        if (out.length === length) break;
      }
    }
    return out.join('');
  }
}

/**
 * Ring-buffer telemetry for the debug overlay. Content-free by construction: the port only accepts
 * enumerated fields (task, route, outcome, reason code, latency).
 */
export class RingTelemetry implements TelemetryPort {
  readonly events: InferenceEvent[] = [];
  readonly errors: Array<{ code: string; at: number }> = [];
  private readonly listeners = new Set<() => void>();

  constructor(private readonly max = 100, private readonly debug = false) {}

  inference(e: InferenceEvent): void {
    this.events.push(e);
    if (this.events.length > this.max) this.events.shift();
    // eslint-disable-next-line no-console -- opt-in ?debug=1 diagnostics; events are content-free
    if (this.debug) console.debug('[speakup:inference]', e.task, e.route, e.outcome, e.reason ?? '', e.latencyMs ?? '');
    this.listeners.forEach((l) => l());
  }

  error(code: string): void {
    this.errors.push({ code, at: Date.now() });
    if (this.errors.length > this.max) this.errors.shift();
    this.listeners.forEach((l) => l());
  }

  subscribe(cb: () => void): Unsubscribe {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  }

  /** p50/p95 latency per route from recent successful events. */
  latencyStats(): Record<string, { p50: number; p95: number; n: number }> {
    const by: Record<string, number[]> = {};
    for (const e of this.events) if (e.outcome === 'ok' && e.latencyMs !== undefined) (by[e.route] ??= []).push(e.latencyMs);
    const pct = (a: number[], p: number) => a[Math.min(a.length - 1, Math.floor((p / 100) * a.length))] ?? 0;
    return Object.fromEntries(Object.entries(by).map(([r, a]) => {
      const s = [...a].sort((x, y) => x - y);
      return [r, { p50: pct(s, 50), p95: pct(s, 95), n: s.length }];
    }));
  }
}
