/**
 * ConfigPort over Firebase Remote Config: kill switches and live tuning without a deploy.
 * Values are clamped so a bad console edit can't break the app (e.g. a 0 ms timeout).
 */
import { activate, fetchAndActivate, getValue, onConfigUpdate, type RemoteConfig } from 'firebase/remote-config';
import { DEFAULT_CONFIG, PROMPT_VERSIONS, type ConfigPort, type RuntimeConfig, type Unsubscribe } from '@speakup/core';

const clamp = (n: number, lo: number, hi: number, d: number) => (Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d);

export class RemoteConfigAdapter implements ConfigPort {
  private current: RuntimeConfig = { ...DEFAULT_CONFIG };
  private readonly listeners = new Set<(c: RuntimeConfig) => void>();
  private realtime: Unsubscribe | null = null;

  constructor(private readonly rc: RemoteConfig, opts: { minimumFetchIntervalMillis?: number } = {}) {
    rc.settings.minimumFetchIntervalMillis = opts.minimumFetchIntervalMillis ?? 60 * 60 * 1000;
    rc.settings.fetchTimeoutMillis = 8000;
    rc.defaultConfig = {
      suggestions_enabled: DEFAULT_CONFIG.suggestionsEnabled,
      cloud_fallback_enabled: DEFAULT_CONFIG.cloudFallbackEnabled,
      prompt_version: DEFAULT_CONFIG.promptVersion,
      reply_count: DEFAULT_CONFIG.replyCount,
      device_timeout_ms: DEFAULT_CONFIG.deviceTimeoutMs,
      cloud_timeout_ms: DEFAULT_CONFIG.cloudTimeoutMs,
      speculative_pause_ms: DEFAULT_CONFIG.speculativePauseMs,
      cloud_model: DEFAULT_CONFIG.cloudModel,
      cloud_profile_model: DEFAULT_CONFIG.cloudProfileModel,
      cloud_budget_per_minute: DEFAULT_CONFIG.cloudBudgetPerMinute,
      cloud_budget_per_day: DEFAULT_CONFIG.cloudBudgetPerDay,
    };
  }

  get(): RuntimeConfig {
    return this.current;
  }

  async refresh(): Promise<RuntimeConfig> {
    try {
      await fetchAndActivate(this.rc);
    } catch {
      /* offline or throttled: keep cached/default values */
    }
    this.apply();
    this.startRealtime();
    return this.current;
  }

  subscribe(cb: (c: RuntimeConfig) => void): Unsubscribe {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  }

  private startRealtime(): void {
    if (this.realtime) return;
    try {
      this.realtime = onConfigUpdate(this.rc, {
        next: () => void activate(this.rc).then(() => this.apply()),
        error: () => undefined,
        complete: () => undefined,
      });
    } catch {
      /* realtime unsupported (e.g. offline): polling via refresh() still works */
    }
  }

  private apply(): void {
    const b = (k: string) => getValue(this.rc, k).asBoolean();
    const n = (k: string) => getValue(this.rc, k).asNumber();
    const s = (k: string) => getValue(this.rc, k).asString();
    const promptVersion = s('prompt_version');
    this.current = {
      suggestionsEnabled: b('suggestions_enabled'),
      cloudFallbackEnabled: b('cloud_fallback_enabled'),
      promptVersion: PROMPT_VERSIONS.includes(promptVersion) ? promptVersion : DEFAULT_CONFIG.promptVersion,
      replyCount: clamp(n('reply_count'), 2, 6, DEFAULT_CONFIG.replyCount),
      deviceTimeoutMs: clamp(n('device_timeout_ms'), 1000, 20_000, DEFAULT_CONFIG.deviceTimeoutMs),
      cloudTimeoutMs: clamp(n('cloud_timeout_ms'), 1000, 30_000, DEFAULT_CONFIG.cloudTimeoutMs),
      speculativePauseMs: clamp(n('speculative_pause_ms'), 150, 3000, DEFAULT_CONFIG.speculativePauseMs),
      cloudModel: s('cloud_model') || DEFAULT_CONFIG.cloudModel,
      cloudProfileModel: s('cloud_profile_model') || DEFAULT_CONFIG.cloudProfileModel,
      cloudBudgetPerMinute: clamp(n('cloud_budget_per_minute'), 0, 120, DEFAULT_CONFIG.cloudBudgetPerMinute),
      cloudBudgetPerDay: clamp(n('cloud_budget_per_day'), 0, 5000, DEFAULT_CONFIG.cloudBudgetPerDay),
    };
    for (const l of this.listeners) l(this.current);
  }
}
