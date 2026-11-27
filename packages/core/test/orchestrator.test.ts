import { describe, expect, it, beforeEach } from 'vitest';
import { HybridInferenceOrchestrator, SpeakUpError } from '../src/index.js';
import { FakeClock, FakeConfig, FakeInference, FakeNetwork, FakeTelemetry, MemoryStore, hang, profile, settings } from './fakes.js';

function setup() {
  const clock = new FakeClock();
  const inference = new FakeInference();
  const config = new FakeConfig();
  const network = new FakeNetwork();
  const telemetry = new FakeTelemetry();
  const store = new MemoryStore();
  const orch = new HybridInferenceOrchestrator({ inference, config, network, telemetry, clock, store });
  return { clock, inference, config, network, telemetry, store, orch };
}

const req = (o: Partial<Parameters<HybridInferenceOrchestrator['suggest']>[0]> = {}) => ({
  task: 'suggestReplies' as const,
  partnerTurn: 'Do you want tea or coffee?',
  profile: profile(),
  settings: settings(),
  reason: 'final' as const,
  ...o,
});

describe('HybridInferenceOrchestrator', () => {
  let t: ReturnType<typeof setup>;
  beforeEach(() => {
    t = setup();
  });

  it('serves suggestions on-device first, with the requested count and source', async () => {
    const r = await t.orch.suggest(req());
    expect(r.source).toBe('device');
    expect(r.suggestions).toHaveLength(4);
    expect(r.suggestions.every((s) => s.source === 'device')).toBe(true);
    expect(t.inference.callsTo('cloud')).toBe(0);
  });

  it('falls back to cloud when the device fails, then to the phrase bank when both fail', async () => {
    t.inference.device = async () => { throw new Error('gpu lost'); };
    expect((await t.orch.suggest(req({ partnerTurn: 'a b c?' }))).source).toBe('cloud');
    t.inference.cloud = async () => { throw new Error('quota'); };
    const r = await t.orch.suggest(req({ partnerTurn: 'How are you feeling today?' }));
    expect(r.source).toBe('phrasebank');
    expect(r.suggestions.length).toBeGreaterThan(0);
    expect(r.attempts.map((a) => `${a.route}:${a.outcome}`)).toEqual(['device:failed', 'cloud:failed', 'phrasebank:ok']);
  });

  it('PRIVACY: strict-local never calls the cloud, even when the device fails', async () => {
    t.inference.device = async () => { throw new Error('gpu lost'); };
    const r = await t.orch.suggest(req({ settings: settings({ strictLocal: true, allowCloud: true }) }));
    expect(r.source).toBe('phrasebank');
    expect(t.inference.callsTo('cloud')).toBe(0);
  });

  it('PRIVACY: allowCloud=false never calls the cloud', async () => {
    t.inference.device = async () => { throw new Error('x'); };
    await t.orch.suggest(req({ settings: settings({ allowCloud: false }) }));
    expect(t.inference.callsTo('cloud')).toBe(0);
  });

  it('PRIVACY: rejects a "device" response that was actually served by the cloud', async () => {
    t.inference.device = async () => ({ text: '["a","b","c","d"]', source: 'cloud' });
    const r = await t.orch.suggest(req({ settings: settings({ strictLocal: true }) }));
    expect(r.source).toBe('phrasebank');
    expect(r.attempts[0]).toMatchObject({ route: 'device', outcome: 'failed', reason: 'DEVICE_UNAVAILABLE' });
  });

  it('Remote Config kill switch disables AI suggestions but still answers from the phrase bank', async () => {
    t.config.update({ suggestionsEnabled: false });
    const r = await t.orch.suggest(req());
    expect(r.source).toBe('phrasebank');
    expect(t.inference.calls).toHaveLength(0);
  });

  it('caches by normalized turn: punctuation/case changes hit the cache', async () => {
    await t.orch.suggest(req({ partnerTurn: 'Do you want tea or coffee?' }));
    const r = await t.orch.suggest(req({ partnerTurn: 'do you want TEA or coffee' }));
    expect(r.source).toBe('cache');
    expect(t.inference.calls).toHaveLength(1);
  });

  it('cache key includes profile version and reply count', async () => {
    await t.orch.suggest(req());
    await t.orch.suggest(req({ profile: profile({ version: 4 }) }));
    await t.orch.suggest(req({ settings: settings({ replyCount: 3 }) }));
    expect(t.inference.calls).toHaveLength(3);
  });

  it('persists the cache to local storage and restores it on init (offline repeats)', async () => {
    await t.orch.suggest(req());
    t.clock.advance(2500); // debounce flush
    await Promise.resolve();
    const fresh = new HybridInferenceOrchestrator({ ...t, inference: t.inference, store: t.store });
    await fresh.init();
    expect((await fresh.suggest(req())).source).toBe('cache');
  });

  it('latest-wins: a new turn aborts the in-flight one; single-flight shares identical keys', async () => {
    let first = true;
    t.inference.device = async (r) => {
      if (first) { first = false; return hang(r.signal); }
      return { text: '["x","y","z","w"]', source: 'device' };
    };
    const p1 = t.orch.suggest(req({ partnerTurn: 'first question here' }));
    const p1b = t.orch.suggest(req({ partnerTurn: 'first question here' }));
    expect(p1b).toBe(p1); // single-flight
    const p2 = t.orch.suggest(req({ partnerTurn: 'second question here' }));
    await expect(p1).rejects.toSatisfy((e: unknown) => SpeakUpError.is(e, 'ABORTED'));
    expect((await p2).source).toBe('device');
  });

  it('aborts are not counted as route failures (breaker stays closed)', async () => {
    t.inference.device = async (r) => hang(r.signal);
    for (let i = 0; i < 5; i++) {
      const p = t.orch.suggest(req({ partnerTurn: `turn number ${i}` }));
      t.orch.cancelSuggestions();
      await p.catch(() => undefined);
    }
    expect(t.orch.diagnostics().breakers.device).toBe('closed');
  });

  it('circuit breaker opens after 3 device failures and skips the device route', async () => {
    t.inference.device = async () => { throw new Error('crash'); };
    for (let i = 0; i < 3; i++) await t.orch.suggest(req({ partnerTurn: `q ${i} ok` }));
    expect(t.orch.diagnostics().breakers.device).toBe('open');
    const r = await t.orch.suggest(req({ partnerTurn: 'another question' }));
    expect(r.attempts[0]).toMatchObject({ route: 'device', outcome: 'skipped', reason: 'BREAKER_OPEN' });
    t.clock.advance(61_000);
    expect(t.orch.diagnostics().breakers.device).toBe('half-open');
  });

  it('offline: skips cloud with reason OFFLINE', async () => {
    t.inference.device = async () => { throw new Error('x'); };
    t.network.isOnline = false;
    const r = await t.orch.suggest(req());
    expect(r.attempts.find((a) => a.route === 'cloud')).toMatchObject({ outcome: 'skipped', reason: 'OFFLINE' });
  });

  it('cloud budget caps calls per minute', async () => {
    t.config.update({ cloudBudgetPerMinute: 2 });
    const o = new HybridInferenceOrchestrator({ ...t });
    t.inference.device = async () => { throw new Error('x'); };
    const sources = [];
    for (let i = 0; i < 3; i++) sources.push((await o.suggest(req({ partnerTurn: `budget ${i} q` }))).source);
    expect(sources).toEqual(['cloud', 'cloud', 'phrasebank']);
  });

  it('times out a slow device and falls back', async () => {
    t.config.update({ deviceTimeoutMs: 20 });
    t.inference.device = async (r) => hang(r.signal);
    const r = await t.orch.suggest(req());
    expect(r.attempts[0]).toMatchObject({ route: 'device', outcome: 'failed', reason: 'DEVICE_TIMEOUT' });
    expect(r.source).toBe('cloud');
  });

  it('invalid model output is a route failure, not a crash', async () => {
    t.inference.device = async () => ({ text: 'I am sorry, I cannot help.', source: 'device' });
    const r = await t.orch.suggest(req({ settings: settings({ strictLocal: true }) }));
    expect(r.attempts[0]).toMatchObject({ outcome: 'failed', reason: 'INVALID_OUTPUT' });
    expect(r.source).toBe('phrasebank');
  });

  it('streams partial suggestions as JSON strings complete', async () => {
    t.inference.device = async (r) => {
      for (const c of ['["Cof', 'fee."', ',"Tea', '."', ',"No."', ',"Yes."]']) r.onToken?.(c);
      return { text: '["Coffee.","Tea.","No.","Yes."]', source: 'device' };
    };
    const partials: string[][] = [];
    await t.orch.suggest(req({ onPartial: (p) => partials.push(p) }));
    expect(partials[0]).toEqual(['Coffee.']);
    expect(partials.at(-1)).toEqual(['Coffee.', 'Tea.', 'No.', 'Yes.']);
  });

  it('expandInitials uses the expansion prompt and orders by initials match', async () => {
    t.inference.device = async () => ({ text: '["Not great today.","Tired but good."]', source: 'device' });
    const r = await t.orch.suggest(req({ task: 'expandInitials', initials: ['t', 'b', 'g'] }));
    expect(t.inference.calls[0]!.prompt).toContain('Initials: t b g');
    expect(r.suggestions[0]!.text).toBe('Tired but good.');
  });

  it('telemetry is content-free (no partner text in events)', async () => {
    await t.orch.suggest(req({ partnerTurn: 'secret medical question' }));
    expect(JSON.stringify(t.telemetry.events)).not.toContain('secret');
  });

  it('runCloudTask: offline is a typed, retryable error', async () => {
    t.network.isOnline = false;
    await expect(t.orch.runCloudTask({ task: 'buildProfile', prompt: { system: 's', prompt: 'p' }, schema: {} }))
      .rejects.toSatisfy((e: unknown) => SpeakUpError.is(e, 'OFFLINE') && (e as SpeakUpError).retryable);
  });
});
