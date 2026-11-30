/** ConversationController: intent, partner, memory, refine, low energy, auto warm-up (docs/PRODUCT-DEPTH.md). */
import { describe, expect, it, vi } from 'vitest';
import {
  ConversationController, HISTORY_IDLE_MS, STARTUP_PROBE_MS, HybridInferenceOrchestrator, MetricsAggregator, UtteranceLog,
  type SpeechInputPort, type SpeechOutputPort,
} from '../src/index.js';
import { FakeClock, FakeConfig, FakeInference, FakeMetricsRepo, FakeNetwork, FakeTelemetry, MemoryStore, SeqIds } from './fakes.js';

const speechIn: SpeechInputPort = { listening: false, mode: async () => 'none', start: () => undefined, stop: () => undefined };
function make(opts: { warm?: boolean; availability?: 'available' | 'unavailable' } = {}) {
  const clock = new FakeClock();
  const inference = new FakeInference() as FakeInference & { isWarm?: () => boolean; warmed?: number };
  if (opts.availability) inference.availability = opts.availability;
  if (opts.warm !== undefined) {
    let warm = opts.warm;
    inference.warmed = 0;
    inference.isWarm = () => warm;
    inference.warmUp = async () => { inference.warmed!++; warm = true; };
  }
  const config = new FakeConfig();
  const orchestrator = new HybridInferenceOrchestrator({ inference, config, network: new FakeNetwork(), telemetry: new FakeTelemetry(), clock });
  const spoken: string[] = [];
  const speechOut: SpeechOutputPort = { speak: async (t) => void spoken.push(t), cancel: () => undefined, voices: () => [] };
  const log = new UtteranceLog(new MemoryStore(), new SeqIds());
  const metrics = new MetricsAggregator(new FakeMetricsRepo(), clock, () => 'u1');
  const c = new ConversationController({ orchestrator, inference, speechIn, speechOut, log, metrics, config, clock });
  return { c, clock, inference, spoken, log };
}
const snap = (c: ConversationController) => c.store.getSnapshot();

describe('ConversationController depth', () => {
  it('auto-loads an already-downloaded Gemini Nano at startup and reports when it is ready', async () => {
    const t = make({ warm: false });
    await t.c.init();
    await vi.waitFor(() => expect(snap(t.c).deviceReady).toBe(true));
    expect(t.inference.warmed).toBe(1);
  });

  it('does not auto-load when there is no on-device model', async () => {
    const t = make({ warm: false, availability: 'unavailable' });
    await t.c.init();
    expect(t.inference.warmed).toBe(0);
    expect(snap(t.c).deviceReady).toBe(false);
  });

  it('intent and partner re-draft the current turn; tapping again clears; speaking resets the intent', async () => {
    const t = make();
    t.c.setIntent('yes'); // no turn yet: nothing to draft
    expect(t.inference.calls).toHaveLength(0);
    t.c.setIntent('yes'); // toggled off
    expect(snap(t.c).intent).toBeNull();
    t.c.setPartnerTurn('Tea?');
    await vi.waitFor(() => expect(snap(t.c).suggestions.length).toBeGreaterThan(0));
    t.c.setIntent('no');
    await vi.waitFor(() => expect(t.inference.calls.at(-1)!.prompt).toMatch(/means NO/));
    t.c.setConversationPartner({ name: 'Dr Shah', relation: 'neurologist' });
    await vi.waitFor(() => expect(t.inference.calls.at(-1)!.prompt).toMatch(/Talking with: Dr Shah/));
    t.c.setConversationPartner({ name: 'Dr Shah', relation: 'neurologist' });
    expect(snap(t.c).partner).toBeNull();
    t.c.selectSuggestion(0);
    await t.c.speak();
    expect(snap(t.c).intent).toBeNull();
    expect(snap(t.c).lastSpoken?.text).toBe(t.spoken.at(-1));
  });

  it('keeps the conversation in memory (partner and me), forgets it after silence or on New conversation', async () => {
    const t = make();
    t.c.setPartnerTurn('Match tonight?');
    await vi.waitFor(() => expect(snap(t.c).suggestions.length).toBeGreaterThan(0));
    t.c.editDraft('Only if Arsenal win.');
    await t.c.speak();
    expect(snap(t.c).history.map((h) => h.who)).toEqual(['partner', 'me']);
    t.c.setPartnerTurn('Who are they playing?');
    await vi.waitFor(() => expect(t.inference.calls.at(-1)!.prompt).toMatch(/Me: Only if Arsenal win\./));
    expect(t.inference.calls.at(-1)!.prompt).not.toMatch(/Partner: Who are they playing/); // the turn itself is not history
    // A question the speaker lets pass is not context for the next one (the model must not answer it).
    t.c.setPartnerTurn('Did you sleep well?');
    await vi.waitFor(() => expect(t.inference.calls.at(-1)!.prompt).toMatch(/Did you sleep well/));
    t.c.setPartnerTurn('Fancy a walk?');
    await vi.waitFor(() => expect(t.inference.calls.at(-1)!.prompt).toMatch(/Fancy a walk/));
    expect(t.inference.calls.at(-1)!.prompt).not.toMatch(/Partner: Did you sleep well|Partner: Who are they playing/);
    expect(t.inference.calls.at(-1)!.prompt).toMatch(/Me: Only if Arsenal win\./);
    t.clock.advance(HISTORY_IDLE_MS + 1);
    t.c.setPartnerTurn('Fancy a tea?');
    await vi.waitFor(() => expect(snap(t.c).history).toHaveLength(1));
    t.c.newConversation();
    expect(snap(t.c).history).toEqual([]);
  });

  it('replies to a previous question are cleared the moment a new question arrives', async () => {
    const t = make();
    t.c.setPartnerTurn('Tea or coffee?');
    await vi.waitFor(() => expect(snap(t.c).suggestions.length).toBeGreaterThan(0));
    let release!: () => void;
    t.inference.device = () => new Promise((res) => { release = () => res({ text: '["Cricket, yes.","Only if they win."]', source: 'device' }); });
    t.c.setPartnerTurn('Cricket tonight?');
    await vi.waitFor(() => expect(snap(t.c).status).toBe('thinking'));
    expect(snap(t.c).suggestions).toEqual([]); // nothing stale to tap while the new replies are drafted
    release();
    await vi.waitFor(() => expect(snap(t.c).suggestions[0]?.text).toBe('Cricket, yes.'));
    // Steering the same question keeps its replies visible while re-drafting.
    t.inference.device = () => new Promise(() => undefined);
    t.c.setIntent('no');
    await vi.waitFor(() => expect(snap(t.c).status).toBe('thinking'));
    expect(snap(t.c).suggestions.length).toBeGreaterThan(0);
  });

  it('low energy caps the reply count and asks for brevity', async () => {
    const t = make();
    t.c.setBrief(true);
    t.c.setPartnerTurn('How was the clinic?');
    await vi.waitFor(() => expect(t.inference.calls.length).toBeGreaterThan(0));
    expect(t.inference.calls.at(-1)!.prompt).toMatch(/under 5 words/);
    expect(t.inference.calls.at(-1)!.prompt).toMatch(/exactly 3/);
  });

  it('refines the draft in one tap, offers alternatives, and uses one without speaking', async () => {
    const t = make();
    t.c.setPartnerTurn('Tea?');
    await vi.waitFor(() => expect(snap(t.c).suggestions.length).toBeGreaterThan(0));
    t.c.selectSuggestion(0);
    t.inference.device = async () => ({ text: '["Coffee, love.","Coffee, obviously."]', source: 'device' });
    await t.c.refineDraft('warmer');
    expect(snap(t.c).alternatives).toEqual(['Coffee, love.', 'Coffee, obviously.']);
    t.c.useAlternative(1);
    expect(snap(t.c).draft).toBe('Coffee, obviously.');
    expect(snap(t.c).draftOrigin).toBe('suggested');
    expect(t.spoken).toEqual([]);
    t.c.useAlternative(5); // out of range: no-op
    await t.c.refineDraft('shorter'); // still fine with no model answer
    t.c.editDraft('');
    await t.c.refineDraft('shorter'); // empty draft: no-op
    expect(snap(t.c).refining).toBeNull();
  });
  it('never waits on a hanging on-device availability check at startup, and takes a late answer', async () => {
    vi.useFakeTimers();
    try {
      const t = make();
      let answer!: (a: 'available') => void;
      t.inference.deviceAvailability = () => new Promise((res) => { answer = res; });
      const done = t.c.init();
      await vi.advanceTimersByTimeAsync(STARTUP_PROBE_MS + 10);
      await done;
      expect(snap(t.c).deviceAvailability).toBe('unavailable');
      answer('available');
      await vi.advanceTimersByTimeAsync(0);
      expect(snap(t.c).deviceAvailability).toBe('available');
    } finally { vi.useRealTimers(); }
  });
});
