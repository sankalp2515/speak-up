/** In-memory fakes for ports. Deterministic and synchronous where possible. */
import {
  DEFAULT_CONFIG, DEFAULT_SETTINGS, EMPTY_PROFILE,
  type Clock, type ConfigPort, type GenerateRequest, type GenerateResponse, type IdGenerator, type InferenceEvent,
  type InferencePort, type LocalStore, type MetricsDelta, type MetricsRepository, type NetworkStatusPort,
  type RuntimeConfig, type Settings, type StyleProfile, type TelemetryPort,
} from '../src/index.js';

export class FakeClock implements Clock {
  t = Date.UTC(2026, 10, 27, 12, 0, 0);
  private timers: Array<{ at: number; fn: () => void; id: number }> = [];
  private seq = 0;
  now = () => this.t;
  setTimeout = (fn: () => void, ms: number) => {
    const id = ++this.seq;
    this.timers.push({ at: this.t + ms, fn, id });
    return id;
  };
  clearTimeout = (h: unknown) => {
    this.timers = this.timers.filter((x) => x.id !== h);
  };
  advance(ms: number) {
    const target = this.t + ms;
    for (;;) {
      this.timers.sort((a, b) => a.at - b.at);
      const next = this.timers[0];
      if (!next || next.at > target) break;
      this.timers.shift();
      this.t = next.at;
      next.fn();
    }
    this.t = target;
  }
}

export type Behaviour = (req: GenerateRequest) => Promise<GenerateResponse>;

export class FakeInference implements InferencePort {
  calls: GenerateRequest[] = [];
  device: Behaviour = async () => ({ text: '["Coffee, please.","Tea today.","Neither, thanks.","Surprise me."]', source: 'device' });
  cloud: Behaviour = async () => ({ text: '["Cloud A.","Cloud B.","Cloud C.","Cloud D."]', source: 'cloud' });
  availability: 'available' | 'unavailable' = 'available';
  async generate(req: GenerateRequest) {
    this.calls.push(req);
    return req.route === 'device' ? this.device(req) : this.cloud(req);
  }
  callsTo(route: 'device' | 'cloud') {
    return this.calls.filter((c) => c.route === route).length;
  }
  async deviceAvailability() {
    return this.availability;
  }
  async warmUp() {}
}

export class FakeConfig implements ConfigPort {
  private listeners: Array<(c: RuntimeConfig) => void> = [];
  constructor(public cfg: RuntimeConfig = { ...DEFAULT_CONFIG }) {}
  get = () => this.cfg;
  refresh = async () => this.cfg;
  subscribe = (cb: (c: RuntimeConfig) => void) => {
    this.listeners.push(cb);
    return () => undefined;
  };
  update(p: Partial<RuntimeConfig>) {
    this.cfg = { ...this.cfg, ...p };
    this.listeners.forEach((l) => l(this.cfg));
  }
}

export class FakeNetwork implements NetworkStatusPort {
  isOnline = true;
  online = () => this.isOnline;
  subscribe = () => () => undefined;
}

export class FakeTelemetry implements TelemetryPort {
  events: InferenceEvent[] = [];
  errors: string[] = [];
  inference = (e: InferenceEvent) => void this.events.push(e);
  error = (code: string) => void this.errors.push(code);
}

export class MemoryStore implements LocalStore {
  data = new Map<string, Map<string, unknown>>();
  private s(name: string) {
    if (!this.data.has(name)) this.data.set(name, new Map());
    return this.data.get(name)!;
  }
  async get<T>(store: string, key: string) { return this.s(store).get(key) as T | undefined; }
  async set<T>(store: string, key: string, value: T) { this.s(store).set(key, structuredClone(value)); }
  async delete(store: string, key: string) { this.s(store).delete(key); }
  async all<T>(store: string) { return [...this.s(store).entries()].sort(([a], [b]) => (a < b ? -1 : 1)).map(([, v]) => v as T); }
  async clear(store: string) { this.s(store).clear(); }
}

export class SeqIds implements IdGenerator {
  n = 0;
  id = () => `id${++this.n}`;
  random = (len: number, alphabet: string) => Array.from({ length: len }, (_, i) => alphabet[(i * 7 + this.n++) % alphabet.length]).join('');
}

export class FakeMetricsRepo implements MetricsRepository {
  rows = new Map<string, MetricsDelta>();
  failNext = 0;
  async increment(uid: string, day: string, delta: MetricsDelta) {
    if (this.failNext > 0) {
      this.failNext--;
      throw new Error('network');
    }
    const k = `${uid}/${day}`;
    const cur = this.rows.get(k) ?? {};
    for (const [key, v] of Object.entries(delta)) (cur as Record<string, number>)[key] = ((cur as Record<string, number>)[key] ?? 0) + (v as number);
    this.rows.set(k, cur);
  }
  async range() { return []; }
}

export const settings = (p: Partial<Settings> = {}): Settings => ({ ...DEFAULT_SETTINGS, ...p });
export const profile = (p: Partial<StyleProfile> = {}): StyleProfile => ({
  ...EMPTY_PROFILE, version: 3, summary: 'Sam, retired teacher, dry humour.', ...p,
});

/** A promise that resolves when `signal` aborts (rejecting with AbortError) — models a slow device. */
export const hang = (signal: AbortSignal): Promise<never> =>
  new Promise((_, reject) => signal.addEventListener('abort', () => reject(Object.assign(new Error('aborted'), { name: 'AbortError' })), { once: true }));
