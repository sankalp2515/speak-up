/**
 * Product depth (docs/PRODUCT-DEPTH.md): on-device warm-up routing, intent-first replies, "your words" memory,
 * who's-here register, conversation memory, one-tap refine and fatigue-aware brevity.
 */
import { describe, expect, it } from 'vitest';
import {
  HybridInferenceOrchestrator, deterministicShorter, getPrompts, isFormalPartner, isOwnWords, renderContext, retrieveOwnLines,
} from '../src/index.js';
import { FakeClock, FakeConfig, FakeInference, FakeNetwork, FakeTelemetry, MemoryStore, profile, settings } from './fakes.js';

function setup() {
  const clock = new FakeClock();
  const inference = new FakeInference() as FakeInference & { isWarm?: () => boolean };
  const orch = new HybridInferenceOrchestrator({
    inference, config: new FakeConfig(), network: new FakeNetwork(), telemetry: new FakeTelemetry(), clock, store: new MemoryStore(),
  });
  return { inference, orch };
}

const base = { task: 'suggestReplies' as const, partnerTurn: 'Do you want tea or coffee?', profile: profile(), settings: settings(), reason: 'final' as const };

describe('on-device warm-up routing', () => {
  it('skips a cold device (no timeout, no breaker trip) and answers from the cloud meanwhile', async () => {
    const t = setup();
    let warm = false;
    t.inference.isWarm = () => warm;
    const r = await t.orch.suggest(base);
    expect(r.source).toBe('cloud');
    expect(r.attempts[0]).toMatchObject({ route: 'device', outcome: 'skipped', reason: 'DEVICE_WARMING' });
    expect(t.inference.callsTo('device')).toBe(0);
    // Once warm, the very next turn is on-device: the breaker was never tripped.
    warm = true;
    const r2 = await t.orch.suggest({ ...base, partnerTurn: 'Did you sleep well?' });
    expect(r2.source).toBe('device');
    expect(t.orch.diagnostics().breakers.device).toBe('closed');
  });

  it('treats adapters without isWarm as warm', async () => {
    const t = setup();
    expect((await t.orch.suggest(base)).source).toBe('device');
  });
});

describe('intent first, words second', () => {
  it('puts the chosen intent in the prompt and in the cache key', async () => {
    const t = setup();
    await t.orch.suggest({ ...base, intent: 'no' });
    expect(t.inference.calls.at(-1)!.prompt).toMatch(/The speaker means NO/);
    await t.orch.suggest({ ...base, intent: 'yes' });
    expect(t.inference.callsTo('device')).toBe(2); // different intent, different answer: not served from cache
  });

  it('keeps the intent when every model fails (intent-aware phrase bank)', async () => {
    const t = setup();
    t.inference.device = async () => { throw new Error('x'); };
    t.inference.cloud = async () => { throw new Error('y'); };
    const r = await t.orch.suggest({ ...base, intent: 'later' });
    expect(r.source).toBe('phrasebank');
    expect(r.suggestions[0]!.text).toMatch(/later|minute|tomorrow|after|soon/i);
  });
});

describe('your words memory', () => {
  const log = [
    { text: 'Cracking. Put the kettle on.', partnerTurn: 'Fancy a cup of tea?', origin: 'typed' as const, at: 1 },
    { text: 'Only if Arsenal win.', partnerTurn: 'Are you watching the match tonight?', origin: 'edited' as const, at: 2 },
    { text: 'Yes.', partnerTurn: 'Are you cold?', origin: 'phrase' as const, at: 3 },
  ];

  it('retrieves lines said to similar questions, strongest first', () => {
    expect(retrieveOwnLines(log, 'Do you want some tea?')[0]).toBe('Cracking. Put the kettle on.');
    expect(retrieveOwnLines(log, 'Who is playing in the match?')).toContain('Only if Arsenal win.');
    expect(retrieveOwnLines(log, '')).toEqual([]);
  });

  it('marks replies that reuse the speaker\'s own words', async () => {
    expect(isOwnWords('Cracking, put the kettle on!', ['Cracking. Put the kettle on.'])).toBe(true);
    expect(isOwnWords('Coffee, please.', ['Cracking. Put the kettle on.'])).toBe(false);
    const t = setup();
    t.inference.device = async () => ({ text: '["Cracking. Put the kettle on.","Coffee today.","No thanks."]', source: 'device' });
    const r = await t.orch.suggest({ ...base, ownLines: ['Cracking. Put the kettle on.'] });
    expect(r.suggestions[0]).toMatchObject({ ownWords: true });
    expect(r.suggestions[1]!.ownWords).toBeUndefined();
    expect(t.inference.calls.at(-1)!.prompt).toMatch(/Things I have said before/);
  });
});

describe('who is here and conversation memory', () => {
  it('sets the register from the partner and keeps the last turns, in memory only', () => {
    expect(isFormalPartner({ name: 'Dr Shah', relation: 'neurologist' })).toBe(true);
    expect(isFormalPartner({ name: 'Priya', relation: 'wife' })).toBe(false);
    const ctx = renderContext({
      partnerTurn: 'x', partner: { name: 'Priya', relation: 'wife' },
      history: [{ who: 'partner', text: 'Match tonight?', at: 1 }, { who: 'me', text: 'Only if Arsenal win.', at: 2 }],
      brief: true,
    });
    expect(ctx).toMatch(/Talking with: Priya \(wife\)\. Warm/);
    expect(ctx).toMatch(/Me: Only if Arsenal win\./);
    expect(ctx).toMatch(/under 5 words/);
    expect(getPrompts('v1').t.suggest({ partnerTurn: 'x', profile: profile(), replyCount: 3, brief: true }).system).toMatch(/max 5 words/);
  });
});

describe('one-tap refine', () => {
  it('rewrites on device and drops an unchanged echo', async () => {
    const t = setup();
    t.inference.device = async () => ({ text: '["I love you, kettle first.","Tea for two, love."]', source: 'device' });
    const r = await t.orch.refine({ text: 'Yes please, tea.', mode: 'warmer', partnerTurn: 'Tea?', profile: profile(), settings: settings() });
    expect(r.source).toBe('device');
    expect(r.alternatives).toHaveLength(2);
    expect(t.inference.calls.at(-1)!.system).toMatch(/warmer/);
  });

  it('PRIVACY: strict local never refines in the cloud; "shorter" still works offline', async () => {
    const t = setup();
    t.inference.device = async () => { throw new Error('no model'); };
    const r = await t.orch.refine({
      text: 'Yes please, a cup of tea would be lovely right now.', mode: 'shorter', partnerTurn: '', profile: profile(),
      settings: settings({ strictLocal: true }),
    });
    expect(t.inference.callsTo('cloud')).toBe(0);
    expect(r).toEqual({ alternatives: ['Yes please.'], source: 'phrasebank' });
  });

  it('deterministicShorter keeps the first clause, at most five words', () => {
    expect(deterministicShorter('I would really love to go to the park later')).toBe('I would really love to.');
    expect(deterministicShorter('No.')).toBe('No.');
  });
});

describe('caregiver agent', () => {
  it('runs tools on the client, records a trace, stages (never saves) a pack, and exposes no conversation content', async () => {
    const { runCaregiverAgent, caregiverTools } = await import('../src/index.js');
    let step = 0;
    const model = {
      step: async () => {
        step++;
        if (step === 1) return { calls: [{ name: 'getUsageSummary', args: { days: 99 } }, { name: 'getStyleProfile', args: {} }] };
        if (step === 2) return { calls: [{ name: 'proposePhrasePack', args: { title: 'Clinic', phrases: ['I sleep badly.', '', 'x'.repeat(200), 'Speak to me.'] } }] };
        return { text: 'Done. Two phrases staged.' };
      },
    };
    let metricsDays = 0;
    const data = {
      speakerName: 'Sam',
      profile: async () => profile({ version: 2, summary: 'Retired teacher' }),
      phrases: async () => [],
      metrics: async (d: number) => { metricsDays = d; return [{ day: '2026-11-28', turns: 10, accepted: 6, typed: 2, edited: 2, selections: 15, deviceCount: 8, cacheCount: 2 }]; },
    };
    const r = await runCaregiverAgent(model, data, 'How was this week?');
    expect(metricsDays).toBe(30); // clamped
    expect(r.trace.map((t) => t.tool)).toEqual(['getUsageSummary', 'getStyleProfile', 'proposePhrasePack']);
    expect(r.stagedPack).toEqual({ title: 'Clinic', phrases: ['I sleep badly.', 'Speak to me.'] });
    expect(r.text).toMatch(/Done/);
    // Privacy boundary: no tool can read utterances.
    const names = caregiverTools(data, () => undefined).map((t) => t.name);
    expect(names.some((n) => /utter|log|transcript|said/i.test(n))).toBe(false);
  });
});

describe('streamed replies survive a late stream close', () => {
  it('keeps replies that already streamed in when the route times out before closing', async () => {
    const t = setup();
    t.inference.device = async (req) => {
      req.onToken?.('["Cracking.", "Righto.", "Sunday roast');
      return new Promise((_, reject) => req.signal.addEventListener('abort', () => reject(new Error('aborted'))));
    };
    const shown: string[][] = [];
    const r = await t.orch.suggest({ ...base, onPartial: (texts) => shown.push(texts) });
    expect(r.source).toBe('device');
    expect(r.suggestions.map((s) => s.text)).toEqual(['Cracking.', 'Righto.']);
    expect(shown.at(-1)).toEqual(['Cracking.', 'Righto.']);
  });
});

describe('caregiver agent edge cases', () => {
  const data = {
    speakerName: 'Sam',
    profile: async () => null,
    phrases: async () => [{ id: 'p', text: 'Righto.', category: 'social', pinned: false, source: 'manual' as const }],
    metrics: async () => [],
  };
  it('reports unknown tools and tool errors in the trace, and handles empty data', async () => {
    const { runCaregiverAgent, summarizeUsage } = await import('../src/index.js');
    let step = 0;
    const model = {
      step: async () => (++step === 1
        ? { calls: [{ name: 'getStyleProfile', args: {} }, { name: 'listPhrases', args: {} }, { name: 'deleteEverything', args: {} }, { name: 'getUsageSummary', args: { days: 'abc' } }] }
        : { text: 'ok' }),
    };
    const r = await runCaregiverAgent(model, { ...data, metrics: async () => { throw new Error('offline'); } }, 'week?');
    expect(r.trace.map((t) => t.summary)).toEqual(['no profile yet', '1 phrases read', 'failed: Unknown tool deleteEverything', 'failed: offline']);
    expect(r.stagedPack).toBeNull();
    expect(summarizeUsage([])).toMatchObject({ conversationTurns: 0, repliesSpoken: 0, acceptedAsSuggestedPct: null, selectionsPerReply: null, avgOnDeviceSeconds: null });
  });
  it('fails clearly on an empty answer or a loop that never ends', async () => {
    const { runCaregiverAgent } = await import('../src/index.js');
    await expect(runCaregiverAgent({ step: async () => ({ text: '  ' }) }, data, 'x')).rejects.toThrow(/no answer/);
    await expect(runCaregiverAgent({ step: async () => ({ calls: [{ name: 'listPhrases', args: {} }] }) }, data, 'x', { maxSteps: 2 })).rejects.toThrow(/did not finish/);
  });
});
