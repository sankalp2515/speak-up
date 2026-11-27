import { describe, expect, it, vi } from 'vitest';
import {
  ConversationController, HybridInferenceOrchestrator, InviteService, MAX_UTTERANCES, MetricsAggregator, PauseDetector,
  SpeakUpError, UtteranceLog, type Invite, type MembershipRepository, type SpeechInputPort, type SpeechOutputPort,
  type TranscriptEvent,
} from '../src/index.js';
import {
  FakeClock, FakeConfig, FakeInference, FakeMetricsRepo, FakeNetwork, FakeTelemetry, MemoryStore, SeqIds,
} from './fakes.js';

describe('PauseDetector', () => {
  it('fires once after the pause, not for unchanged or 1-word text', () => {
    const clock = new FakeClock();
    const fired: string[] = [];
    const p = new PauseDetector(clock, 600, (t) => fired.push(t));
    p.interim('Do');
    clock.advance(700);
    p.interim('Do you want');
    clock.advance(300);
    p.interim('Do you want tea');
    clock.advance(600);
    p.interim('do you want tea'); // same normalized → ignored
    clock.advance(1000);
    expect(fired).toEqual(['Do you want tea']);
    expect(p.alreadyFiredFor('Do you want tea?')).toBe(true);
  });
});

describe('UtteranceLog (local-only authorship log)', () => {
  it('appends chronologically without duplicates, computes usage, exports JSON, caps size', async () => {
    const store = new MemoryStore();
    const log = new UtteranceLog(store, new SeqIds());
    await log.append({ at: 1, text: 'Coffee, please.', origin: 'suggested', source: 'device' });
    await log.append({ at: 2, text: 'coffee please', origin: 'typed' });
    expect(await log.list()).toHaveLength(2);
    expect((await log.usage()).get('coffee please')).toBe(2);
    expect(JSON.parse(await log.exportJson()).utterances).toHaveLength(2);
    expect(MAX_UTTERANCES).toBe(5000);
    // reload from storage → same 2 entries (regression: no double read-back)
    expect(await new UtteranceLog(store, new SeqIds()).list()).toHaveLength(2);
  });
});

describe('MetricsAggregator', () => {
  it('batches deltas per day, ignores negatives/NaN, flushes on timer', async () => {
    const clock = new FakeClock();
    const repo = new FakeMetricsRepo();
    const m = new MetricsAggregator(repo, clock, () => 'u1', undefined, 30_000);
    m.record({ turns: 1, shown: 4 });
    m.record({ turns: 1, accepted: -5, typed: Number.NaN });
    clock.advance(30_000);
    await vi.waitFor(() => expect(repo.rows.size).toBe(1));
    expect([...repo.rows.values()][0]).toEqual({ turns: 2, shown: 4 });
  });
  it('failed flushes go to the outbox and are retried', async () => {
    const clock = new FakeClock();
    const repo = new FakeMetricsRepo();
    const store = new MemoryStore();
    const m = new MetricsAggregator(repo, clock, () => 'u1', store);
    repo.failNext = 1;
    m.record({ turns: 3 });
    await m.flush();
    expect(repo.rows.size).toBe(0);
    await m.flush();
    expect([...repo.rows.values()][0]).toEqual({ turns: 3 });
  });
  it('does nothing without a signed-in user', async () => {
    const repo = new FakeMetricsRepo();
    const m = new MetricsAggregator(repo, new FakeClock(), () => null);
    m.record({ turns: 1 });
    await m.flush();
    expect(repo.rows.size).toBe(0);
  });
});

class FakeMembership implements MembershipRepository {
  invites = new Map<string, Invite>();
  redeemed: string[] = [];
  createInvite = async (i: Invite) => void this.invites.set(i.code, i);
  getInvite = async (c: string) => this.invites.get(c) ?? null;
  redeemInvite = async (i: Invite, m: string) => { this.invites.delete(i.code); this.redeemed.push(m); };
  cancelInvite = async (c: string) => void this.invites.delete(c);
  listMembers = async () => [];
  removeMember = async () => undefined;
  listSpeakers = async () => [];
}

describe('InviteService', () => {
  it('creates a valid 10-char code that expires within 24h and redeems once', async () => {
    const clock = new FakeClock();
    const repo = new FakeMembership();
    const svc = new InviteService(repo, new SeqIds(), clock);
    const inv = await svc.create('speaker', 'Sam');
    expect(inv.code).toMatch(/^[0-9A-HJKMNP-TV-Z]{10}$/);
    expect(inv.expiresAt.getTime() - clock.now()).toBeLessThanOrEqual(24 * 3600_000);
    await svc.redeem(InviteService.format(inv.code).toLowerCase(), 'cg1', 'Priya');
    expect(repo.redeemed).toEqual(['cg1']);
    await expect(svc.redeem(inv.code, 'cg2', 'X')).rejects.toSatisfy((e: unknown) => SpeakUpError.is(e, 'INVITE_INVALID'));
  });
  it('rejects expired codes and self-redemption', async () => {
    const clock = new FakeClock();
    const repo = new FakeMembership();
    const svc = new InviteService(repo, new SeqIds(), clock);
    const inv = await svc.create('speaker', 'Sam');
    await expect(svc.redeem(inv.code, 'speaker', 'Sam')).rejects.toSatisfy((e: unknown) => SpeakUpError.is(e, 'INVITE_INVALID'));
    clock.advance(25 * 3600_000);
    await expect(svc.redeem(inv.code, 'cg', 'P')).rejects.toSatisfy((e: unknown) => SpeakUpError.is(e, 'INVITE_EXPIRED'));
  });
});

class FakeSpeechIn implements SpeechInputPort {
  listening = false;
  private cb: ((e: TranscriptEvent) => void) | null = null;
  mode = async () => 'local' as const;
  start(onEvent: (e: TranscriptEvent) => void) { this.listening = true; this.cb = onEvent; }
  stop() { this.listening = false; }
  emit(text: string, isFinal: boolean) { this.cb?.({ text, isFinal }); }
}
class FakeSpeechOut implements SpeechOutputPort {
  spoken: string[] = [];
  speak = async (t: string) => void this.spoken.push(t);
  cancel = () => undefined;
  voices = () => [];
}

function controller() {
  const clock = new FakeClock();
  const inference = new FakeInference();
  const config = new FakeConfig();
  const store = new MemoryStore();
  const orchestrator = new HybridInferenceOrchestrator({ inference, config, network: new FakeNetwork(), telemetry: new FakeTelemetry(), clock });
  const speechIn = new FakeSpeechIn();
  const speechOut = new FakeSpeechOut();
  const log = new UtteranceLog(store, new SeqIds());
  const metricsRepo = new FakeMetricsRepo();
  const metrics = new MetricsAggregator(metricsRepo, clock, () => 'u1');
  const c = new ConversationController({ orchestrator, inference, speechIn, speechOut, log, metrics, config, clock });
  return { c, clock, inference, speechIn, speechOut, log, metrics, metricsRepo };
}

describe('ConversationController (core loop)', () => {
  it('speculative request on pause; final transcript reuses it (one inference call)', async () => {
    const t = controller();
    await t.c.init();
    t.c.startListening();
    t.speechIn.emit('Do you want tea or coffee', false);
    t.clock.advance(650);
    t.speechIn.emit('Do you want tea or coffee?', true);
    await vi.waitFor(() => expect(t.c.store.getSnapshot().suggestions).toHaveLength(4));
    expect(t.inference.calls).toHaveLength(1);
    expect(t.c.store.getSnapshot().suggestionSource).toBe('device');
  });

  it('PRINCIPLE 1: nothing is spoken without an explicit speak()', async () => {
    const t = controller();
    t.c.setPartnerTurn('How are you?');
    await vi.waitFor(() => expect(t.c.store.getSnapshot().suggestions.length).toBeGreaterThan(0));
    t.c.selectSuggestion(0);
    expect(t.speechOut.spoken).toEqual([]);
    await t.c.speak();
    expect(t.speechOut.spoken).toEqual(['Coffee, please.']);
  });

  it('authorship: suggested vs edited vs typed are logged correctly', async () => {
    const t = controller();
    t.c.setPartnerTurn('Tea or coffee?');
    await vi.waitFor(() => expect(t.c.store.getSnapshot().suggestions.length).toBeGreaterThan(0));
    t.c.selectSuggestion(0);
    await t.c.speak();
    t.c.selectSuggestion(1);
    t.c.editDraft('Tea today, with honey.');
    await t.c.speak();
    t.c.editDraft('I love you.');
    await t.c.speak();
    expect((await t.log.list()).map((u) => u.origin)).toEqual(['suggested', 'edited', 'typed']);
    await t.metrics.flush();
    expect([...t.metricsRepo.rows.values()][0]).toMatchObject({ accepted: 1, edited: 1, typed: 1, turns: 1, deviceCount: 1 });
  });

  it('initials steer suggestions via expandInitials (debounced)', async () => {
    const t = controller();
    t.inference.device = async () => ({ text: '["Tired but good."]', source: 'device' });
    t.c.setPartnerTurn('How are you?');
    await vi.waitFor(() => expect(t.inference.calls.length).toBe(1));
    t.c.setInitials('t');
    t.c.setInitials('t b g');
    t.clock.advance(400);
    await vi.waitFor(() => expect(t.inference.calls.length).toBe(2));
    expect(t.inference.calls[1]!.prompt).toContain('Initials: t b g');
  });

  it('BE-21: lines the speaker types often become learned phrases', async () => {
    const t = controller();
    await t.c.init();
    for (let i = 0; i < 3; i++) {
      t.c.editDraft('Please open the window.');
      await t.c.speak();
    }
    await vi.waitFor(() => expect(t.c.learnedPhrases().map((p) => p.text)).toEqual(['Please open the window.']));
  });

  it('speech errors surface as typed errors, not crashes', async () => {
    const t = controller();
    t.speechIn.start = (_e, onError) => onError(new Error('not-allowed'));
    t.c.startListening();
    expect(t.c.store.getSnapshot().error?.code).toBe('SPEECH_UNAVAILABLE');
    expect(t.c.store.getSnapshot().listening).toBe(false);
  });
});
