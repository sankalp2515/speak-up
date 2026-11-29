import { describe, expect, it, vi } from 'vitest';
import { ConversationController, FatigueTracker, HybridInferenceOrchestrator, MetricsAggregator, UtteranceLog, type SpeechInputPort } from '../src/index.js';
import { FakeClock, FakeConfig, FakeInference, FakeMetricsRepo, FakeNetwork, FakeTelemetry, MemoryStore, SeqIds } from './fakes.js';

describe('FatigueTracker', () => {
  it('flags a slowdown against the speaker\'s own baseline, not an absolute speed', () => {
    const t = new FatigueTracker();
    [4000, 5000, 4500, 5200, 4800, 5100].forEach((ms) => t.record(ms)); // baseline ~5 s
    [6000, 6500, 7000].forEach((ms) => t.record(ms));
    expect(t.tired()).toBe(false);
    t.record(9000); t.record(10000); t.record(11000);
    expect(t.tired()).toBe(true);
    t.reset();
    expect(t.tired()).toBe(false);
  });
  it('a naturally slow speaker is not flagged; with no baseline only a very slow pace counts; outliers ignored', () => {
    const slow = new FatigueTracker();
    Array.from({ length: 10 }, () => 20000).forEach((ms) => slow.record(ms));
    expect(slow.tired()).toBe(false);
    const fresh = new FatigueTracker();
    [31000, 32000, 33000, 34000].forEach((ms) => fresh.record(ms));
    expect(fresh.tired()).toBe(true);
    const away = new FatigueTracker();
    [600000, -1, 0].forEach((ms) => away.record(ms));
    expect(away.tired()).toBe(false);
  });
});

describe('ConversationController fatigue hint', () => {
  it('offers Low energy when replies slow down; Not now silences it; choosing Low energy clears it', async () => {
    const clock = new FakeClock();
    const inference = new FakeInference();
    const config = new FakeConfig();
    const orchestrator = new HybridInferenceOrchestrator({ inference, config, network: new FakeNetwork(), telemetry: new FakeTelemetry(), clock });
    const speechIn: SpeechInputPort = { listening: false, mode: async () => 'none', start: () => undefined, stop: () => undefined };
    const c = new ConversationController({
      orchestrator, inference, speechIn, speechOut: { speak: async () => undefined, cancel: () => undefined, voices: () => [] },
      log: new UtteranceLog(new MemoryStore(), new SeqIds()), metrics: new MetricsAggregator(new FakeMetricsRepo(), clock, () => 'u'), config, clock,
    });
    const turn = async (i: number, ms: number) => {
      c.setPartnerTurn(`Question ${i}?`);
      await vi.waitFor(() => expect(c.store.getSnapshot().status).toBe('ready'));
      clock.advance(ms);
      c.selectSuggestion(0);
      await c.speak();
    };
    for (let i = 0; i < 4; i++) await turn(i, 35000);
    expect(c.store.getSnapshot().fatigueHint).toBe(true);
    c.dismissFatigueHint();
    expect(c.store.getSnapshot().fatigueHint).toBe(false);
    for (let i = 10; i < 14; i++) await turn(i, 35000);
    expect(c.store.getSnapshot().fatigueHint).toBe(false); // asked again no sooner than 30 min
    clock.advance(31 * 60_000);
    for (let i = 20; i < 24; i++) await turn(i, 35000);
    expect(c.store.getSnapshot().fatigueHint).toBe(true);
    c.setBrief(true);
    expect(c.store.getSnapshot()).toMatchObject({ fatigueHint: false, brief: true });
  });
});
