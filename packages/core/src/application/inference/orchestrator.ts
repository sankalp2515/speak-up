/**
 * HybridInferenceOrchestrator: the heart of Speak Up (docs/ARCHITECTURE.md §3).
 *
 * Owns every decision about *where* and *how* a generation runs:
 *   normalize → cache → schedule (latest-wins, single-flight) → policy ladder →
 *   per-route guards (breaker, network, consent, budget) → timeout → validate → telemetry → fallback.
 *
 * It never returns an empty result for conversation tasks: the phrase bank is the deterministic last rung.
 */
import { DEFAULT_PHRASES } from '../../domain/defaults.js';
import { SpeakUpError } from '../../domain/errors.js';
import { hashKey, normalize } from '../../domain/text.js';
import type {
  InferenceSource, Phrase, Route, RuntimeConfig, Settings, StyleProfile, SuggestionResult, Task,
} from '../../domain/types.js';
import type {
  Clock, ConfigPort, InferenceEvent, InferencePort, JsonSchema, LocalStore, NetworkStatusPort, TelemetryPort,
} from '../../ports/index.js';
import { reorderByInitials, rankPhrases } from '../phrases/phraseRanker.js';
import { getPrompts, type BuiltPrompt } from '../prompts/promptLibrary.js';
import { CircuitBreaker } from './circuitBreaker.js';
import { CloudBudget } from './cloudBudget.js';
import { LruTtlCache } from './lruCache.js';
import { parseJsonObject, parseSuggestionList, suggestionsSchema } from './outputParser.js';
import { routeLadder } from './policy.js';
import { LatestWinsScheduler, withTimeout } from './scheduler.js';

export interface SuggestRequest {
  task: 'suggestReplies' | 'expandInitials';
  partnerTurn: string;
  initials?: string[];
  profile: StyleProfile;
  settings: Settings;
  phrases?: readonly Phrase[];
  usage?: ReadonlyMap<string, number>;
  reason: 'speculative' | 'final' | 'initials';
  /** Streaming: called with the suggestions completed so far (device/cloud only). */
  onPartial?: (texts: string[], route: Route) => void;
}

export interface CloudTaskRequest {
  task: 'buildProfile' | 'buildTopicPack';
  prompt: BuiltPrompt;
  schema: JsonSchema;
  signal?: AbortSignal;
}

export interface OrchestratorDeps {
  inference: InferencePort;
  config: ConfigPort;
  network: NetworkStatusPort;
  telemetry: TelemetryPort;
  clock: Clock;
  store?: LocalStore;
}

export interface OrchestratorDiagnostics {
  breakers: Record<'device' | 'cloud', string>;
  cache: ReturnType<LruTtlCache<unknown>['stats']>;
  budget: { minute: number; day: number };
  recent: InferenceEvent[];
}

const CACHE_STORE = 'suggestionCache';
const CACHE_KEY = 'entries';
const CONVERSATION_CHANNEL = 'conversation';

type CachedValue = { texts: string[]; source: 'device' | 'cloud' };

export class HybridInferenceOrchestrator {
  private readonly breakers: Record<'device' | 'cloud', CircuitBreaker>;
  private readonly budget: CloudBudget;
  private readonly cache: LruTtlCache<CachedValue>;
  private readonly scheduler = new LatestWinsScheduler();
  private readonly recent: InferenceEvent[] = [];
  private persistTimer: unknown;

  constructor(private readonly deps: OrchestratorDeps) {
    const cfg = deps.config.get();
    this.breakers = { device: new CircuitBreaker(deps.clock), cloud: new CircuitBreaker(deps.clock) };
    this.budget = new CloudBudget(deps.clock, cfg.cloudBudgetPerMinute, cfg.cloudBudgetPerDay);
    this.cache = new LruTtlCache<CachedValue>(200, 30 * 60_000, deps.clock);
    deps.config.subscribe((c) => this.budget.reconfigure(c.cloudBudgetPerMinute, c.cloudBudgetPerDay));
  }

  /** Restores the persisted suggestion cache (instant, offline answers to repeated questions). */
  async init(): Promise<void> {
    if (!this.deps.store) return;
    try {
      const entries = await this.deps.store.get<Array<[string, CachedValue, number]>>(CACHE_STORE, CACHE_KEY);
      if (entries) this.cache.load(entries);
    } catch {
      /* corrupted/blocked storage must never break the conversation loop */
    }
  }

  /** Cache key: everything that changes the answer, nothing that doesn't. */
  keyFor(req: Pick<SuggestRequest, 'task' | 'partnerTurn' | 'initials' | 'profile' | 'settings'>, cfg: RuntimeConfig): string {
    return hashKey([
      req.task, normalize(req.partnerTurn), (req.initials ?? []).join(''), req.profile.version,
      cfg.promptVersion, req.settings.replyCount,
    ]);
  }

  /** Conversation suggestions. Latest-wins on the conversation channel; never rejects except on abort. */
  suggest(req: SuggestRequest): Promise<SuggestionResult> {
    const cfg = this.deps.config.get();
    const key = this.keyFor(req, cfg);
    return this.scheduler.run(CONVERSATION_CHANNEL, key, (signal) => this.runLadder(req, cfg, key, signal));
  }

  /** Cancels any in-flight conversation suggestion (e.g. the speaker started typing freely). */
  cancelSuggestions(): void {
    this.scheduler.cancel(CONVERSATION_CHANNEL);
  }

  /** Caregiver cloud tasks (profile, topic pack). Separate channel: never blocks the conversation. */
  async runCloudTask<T = Record<string, unknown>>(req: CloudTaskRequest): Promise<T> {
    const cfg = this.deps.config.get();
    const started = this.deps.clock.now();
    const route = 'cloud' as const;
    if (!this.deps.network.online()) throw new SpeakUpError('OFFLINE', 'You are offline; this needs the cloud', { route, retryable: true });
    if (!this.breakers.cloud.allow()) throw new SpeakUpError('BREAKER_OPEN', 'Cloud temporarily unavailable', { route, retryable: true });
    const parent = req.signal ?? new AbortController().signal;
    try {
      const res = await withTimeout(
        (signal) => this.deps.inference.generate({
          route, model: cfg.cloudProfileModel, system: req.prompt.system, prompt: req.prompt.prompt, schema: req.schema, signal,
        }),
        Math.max(cfg.cloudTimeoutMs * 4, 20_000), // long-context task: generous budget
        parent,
        () => new SpeakUpError('CLOUD_TIMEOUT', 'Cloud request timed out', { route, retryable: true }),
      );
      const parsed = parseJsonObjectOrArray(res.text) as T;
      this.breakers.cloud.success();
      this.emit({ task: req.task, route, outcome: 'ok', latencyMs: this.deps.clock.now() - started, at: started });
      return parsed;
    } catch (e) {
      const err = SpeakUpError.from(e, 'UNKNOWN', route);
      if (err.code === 'ABORTED') this.breakers.cloud.release();
      else this.breakers.cloud.failure();
      this.emit({ task: req.task, route, outcome: 'failed', reason: err.code, latencyMs: this.deps.clock.now() - started, at: started });
      throw err;
    }
  }

  diagnostics(): OrchestratorDiagnostics {
    return {
      breakers: { device: this.breakers.device.current(), cloud: this.breakers.cloud.current() },
      cache: this.cache.stats(),
      budget: this.budget.remaining(),
      recent: [...this.recent],
    };
  }

  // ------------------------------------------------------------------------------------------------

  private async runLadder(req: SuggestRequest, cfg: RuntimeConfig, key: string, signal: AbortSignal): Promise<SuggestionResult> {
    const started = this.deps.clock.now();
    const attempts: SuggestionResult['attempts'] = [];
    const n = req.settings.replyCount;
    const { version, t } = getPrompts(cfg.promptVersion);

    const finish = (texts: string[], source: InferenceSource): SuggestionResult => ({
      suggestions: texts.map((text) => ({ text, source })),
      source,
      latencyMs: this.deps.clock.now() - started,
      attempts,
      promptVersion: version,
      key,
    });

    // 1) Cache
    const cached = this.cache.get(key);
    if (cached) {
      this.emit({ task: req.task, route: cached.source, outcome: 'cache', latencyMs: 0, promptVersion: version, at: started });
      return finish(cached.texts, 'cache');
    }

    const ladder = routeLadder(req.task, req.settings, cfg);
    const built = req.task === 'expandInitials' && req.initials?.length
      ? t.expand({ partnerTurn: req.partnerTurn, profile: req.profile, replyCount: n, initials: req.initials })
      : t.suggest({ partnerTurn: req.partnerTurn, profile: req.profile, replyCount: n });
    const expected = req.task === 'expandInitials' ? Math.min(3, n) : n;

    for (const route of ladder) {
      if (signal.aborted) throw SpeakUpError.from(signal.reason ?? new Error('aborted'), 'ABORTED');

      if (route === 'phrasebank') {
        const texts = this.phrasebank(req, n);
        attempts.push({ route, outcome: 'ok', latencyMs: 0 });
        this.emit({ task: req.task, route, outcome: 'ok', latencyMs: this.deps.clock.now() - started, promptVersion: version, at: started });
        return finish(texts, 'phrasebank');
      }

      const skip = this.guard(route);
      if (skip) {
        attempts.push({ route, outcome: 'skipped', reason: skip });
        this.emit({ task: req.task, route, outcome: 'skipped', reason: skip, promptVersion: version, at: started });
        continue;
      }

      const t0 = this.deps.clock.now();
      try {
        const texts = await this.attempt(route, req, built, expected, cfg, signal);
        const latencyMs = this.deps.clock.now() - t0;
        this.breakers[route].success();
        attempts.push({ route, outcome: 'ok', latencyMs });
        this.emit({ task: req.task, route, outcome: 'ok', latencyMs, promptVersion: version, at: t0 });
        const ordered = reorderByInitials(texts, req.initials ?? []);
        this.cache.set(key, { texts: ordered, source: route });
        this.schedulePersist();
        return finish(ordered, route);
      } catch (e) {
        const err = SpeakUpError.from(e, 'UNKNOWN', route);
        const latencyMs = this.deps.clock.now() - t0;
        if (err.code === 'ABORTED' && signal.aborted) {
          // Superseded by a newer turn: not the route's fault; propagate the abort.
          this.breakers[route].release();
          if (route === 'cloud') this.budget.refund();
          throw err;
        }
        this.breakers[route].failure();
        attempts.push({ route, outcome: 'failed', reason: err.code, latencyMs });
        this.emit({ task: req.task, route, outcome: 'failed', reason: err.code, latencyMs, promptVersion: version, at: t0 });
        this.deps.telemetry.error(err.code, { route, task: req.task });
      }
    }
    // Unreachable for conversation tasks (phrasebank is always last), kept for type-safety.
    return finish(this.phrasebank(req, n), 'phrasebank');
  }

  /** Returns a skip reason, or null when the route may be attempted. */
  private guard(route: 'device' | 'cloud'): string | null {
    if (!this.breakers[route].allow()) return 'BREAKER_OPEN';
    if (route === 'cloud') {
      if (!this.deps.network.online()) {
        this.breakers.cloud.release();
        return 'OFFLINE';
      }
      if (!this.budget.take()) {
        this.breakers.cloud.release();
        return 'CLOUD_BUDGET_EXCEEDED';
      }
    }
    return null;
  }

  private async attempt(
    route: 'device' | 'cloud', req: SuggestRequest, built: BuiltPrompt, expected: number, cfg: RuntimeConfig, signal: AbortSignal,
  ): Promise<string[]> {
    const timeoutMs = route === 'device' ? cfg.deviceTimeoutMs : cfg.cloudTimeoutMs;
    let buffer = '';
    let lastEmitted = 0;
    const res = await withTimeout(
      (s) => this.deps.inference.generate({
        route,
        model: cfg.cloudModel,
        system: built.system,
        prompt: built.prompt,
        schema: suggestionsSchema(expected),
        signal: s,
        onToken: req.onPartial
          ? (chunk) => {
              buffer += chunk;
              const partial = extractCompletedStrings(buffer);
              if (partial.length > lastEmitted) {
                lastEmitted = partial.length;
                req.onPartial?.(partial.slice(0, expected), route);
              }
            }
          : undefined,
      }),
      timeoutMs,
      signal,
      () => new SpeakUpError(route === 'device' ? 'DEVICE_TIMEOUT' : 'CLOUD_TIMEOUT', `${route} timed out after ${timeoutMs} ms`, { route, retryable: true }),
    );
    // Privacy invariant: a device attempt must have been served on-device.
    if (route === 'device' && res.source !== 'device') {
      throw new SpeakUpError('DEVICE_UNAVAILABLE', 'Device route was not served on-device', { route });
    }
    const min = req.task === 'expandInitials' ? 1 : Math.min(2, expected);
    return parseSuggestionList(res.text, { min, max: expected });
  }

  private phrasebank(req: SuggestRequest, n: number): string[] {
    const pool = [...(req.phrases ?? []), ...DEFAULT_PHRASES];
    return rankPhrases({ partnerTurn: req.partnerTurn, phrases: pool, initials: req.initials, usage: req.usage, limit: n }).map((p) => p.text);
  }

  private emit(e: InferenceEvent): void {
    this.recent.push(e);
    if (this.recent.length > 20) this.recent.shift();
    try {
      this.deps.telemetry.inference(e);
    } catch {
      /* telemetry must never break inference */
    }
  }

  private schedulePersist(): void {
    if (!this.deps.store) return;
    if (this.persistTimer) this.deps.clock.clearTimeout(this.persistTimer);
    this.persistTimer = this.deps.clock.setTimeout(() => {
      this.persistTimer = undefined;
      this.deps.store?.set(CACHE_STORE, CACHE_KEY, this.cache.entries()).catch(() => undefined);
    }, 2000);
  }
}

/** Extracts fully-closed JSON string literals from a partial JSON array stream. */
export function extractCompletedStrings(partial: string): string[] {
  const out: string[] = [];
  const re = /"((?:[^"\\]|\\.)*)"/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(partial)) !== null) {
    try {
      const s = (JSON.parse(`"${m[1]}"`) as string).trim();
      if (s) out.push(s);
    } catch {
      /* incomplete escape; ignore */
    }
  }
  return out;
}

function parseJsonObjectOrArray(raw: string): unknown {
  const trimmed = raw.trim();
  if (trimmed.startsWith('[')) {
    try {
      return JSON.parse(trimmed);
    } catch {
      /* fall through */
    }
    return parseSuggestionList(trimmed, { min: 1, max: 50 });
  }
  return parseJsonObject(trimmed);
}

export type { Task };
