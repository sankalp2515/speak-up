/** Prepare: story bank, fading cues, voice-preserving edits, fluency-neutral feedback, and the bridge into Talk. */
import { describe, expect, it, vi } from 'vitest';
import {
  ConversationController, HybridInferenceOrchestrator, MetricsAggregator, PREP_SCENARIOS, PrepController, StoryBank, UtteranceLog,
  cueFor, feedbackFor, keepsVoice, matchPrepared, recalled, type SpeechInputPort, type StoryLine,
} from '../src/index.js';
import { FakeClock, FakeConfig, FakeInference, FakeMetricsRepo, FakeNetwork, FakeTelemetry, MemoryStore, SeqIds, profile, settings } from './fakes.js';

const line = (o: Partial<StoryLine> = {}): StoryLine => ({
  id: 'l1', scenarioId: 'clinic', question: 'How is your breathing, especially at night?', answer: 'Worse lying flat. I wake up twice most nights.',
  cue: 3, due: 0, recalls: 0, updatedAt: 1, ...o,
});

function setup() {
  const clock = new FakeClock();
  const inference = new FakeInference();
  const store = new MemoryStore();
  const orchestrator = new HybridInferenceOrchestrator({ inference, config: new FakeConfig(), network: new FakeNetwork(), telemetry: new FakeTelemetry(), clock });
  const metricsRepo = new FakeMetricsRepo();
  const metrics = new MetricsAggregator(metricsRepo, clock, () => 'u1');
  const bank = new StoryBank(store);
  const changes: number[] = [];
  const recorded: Array<Record<string, number>> = [];
  const origRecord = metrics.record.bind(metrics);
  metrics.record = (d) => { recorded.push(d as Record<string, number>); origRecord(d); };
  const prep = new PrepController({
    orchestrator, bank, metrics, clock, ids: new SeqIds(), profile: () => profile(), settings: () => settings(),
    onBankChange: (lines) => changes.push(lines.length),
  });
  return { clock, inference, store, orchestrator, bank, prep, changes, recorded, metrics };
}

describe('story bank and the cue ladder', () => {
  it('shows less help as recall succeeds, and more again after a miss', async () => {
    const t = setup();
    await t.bank.save(line());
    expect(cueFor(line())).toBe('Worse lying flat. I wake up twice most nights.');
    expect(cueFor(line({ cue: 2 }))).toBe('Worse lying flat. I…');
    expect(cueFor(line({ cue: 1, message: 'Breathing is worse at night' }))).toBe('Breathing is worse at night');
    expect(cueFor(line({ cue: 1 }))).toMatch(/^About: /);
    expect(cueFor(line({ cue: 0 }))).toBeNull();

    let l = (await t.bank.recordRecall('l1', true, 1000))!;
    expect(l).toMatchObject({ cue: 2, recalls: 1 });
    expect(l.due).toBe(1000 + 86_400_000);
    l = (await t.bank.recordRecall('l1', false, 2000))!;
    expect(l.cue).toBe(3);
    expect(await t.bank.due(2000)).toHaveLength(0);
    expect(await t.bank.due(2000 + 5 * 60_000)).toHaveLength(1);
    expect(await t.bank.recordRecall('missing', true, 0)).toBeNull();
  });

  it('a recall counts when most key words come back, in any wording', () => {
    expect(recalled('Worse lying flat. I wake up twice most nights.', 'it is worse when lying flat, I wake twice at night')).toBe(true);
    expect(recalled('Worse lying flat. I wake up twice most nights.', 'fine thanks')).toBe(false);
  });
});

describe('voice-preserving edits and fluency-neutral feedback', () => {
  it('keeps rewrites made of the speaker\'s own words, drops replacements', () => {
    const mine = 'I fixed the outage by rolling back the deploy and then writing a postmortem with the team.';
    expect(keepsVoice(mine, 'I rolled back the deploy to fix the outage, then wrote a postmortem with the team.')).toBe(true);
    expect(keepsVoice(mine, 'Leveraging cross-functional synergies, I spearheaded incident remediation.')).toBe(false);
    expect(keepsVoice(mine, '')).toBe(false);
  });

  it('feedback is about length and the point, never about disfluency', () => {
    expect(feedbackFor('um, I, I want the, the feeding tube talk today', 'feeding tube', [5, 40])).toEqual({ words: 10, length: 'good', landed: true });
    expect(feedbackFor('I rebuilt the timetable and kept everyone calm.', 'I fix problems calmly', [5, 40]).landed).toBe(false); // 1 of 3 ideas
    expect(feedbackFor('I fixed the problem and stayed calm.', 'I fix problems calmly', [5, 40]).landed).toBe(true); // word forms match
    expect(feedbackFor('Fine.', '', [5, 40])).toEqual({ words: 1, length: 'short', landed: null });
    expect(feedbackFor('word '.repeat(50), 'tube', [5, 40])).toMatchObject({ length: 'long', landed: false });
  });
});

describe('PrepController', () => {
  it('the AI never writes first: you answer, edits improve your answer, saving fills the story bank', async () => {
    const t = setup();
    await t.prep.init();
    t.prep.choose('clinic');
    const s = t.prep.store.getSnapshot();
    expect(s.question).toBe(PREP_SCENARIOS[0]!.questions[0]);
    expect(s.answer).toBe('');
    expect(t.inference.calls).toHaveLength(0); // nothing generated before the speaker answers

    t.prep.setMessage('breathing worse at night');
    t.prep.setAnswer('My breathing is worse at night, I wake up twice and need the mask.');
    expect(t.prep.store.getSnapshot().feedback).toMatchObject({ landed: true, length: 'good' });

    t.inference.device = async () => ({ text: JSON.stringify(['At night my breathing is worse; I wake up twice and need the mask.', 'Respiratory function has declined considerably overall.']), source: 'device' });
    await t.prep.tighten('clearer');
    expect(t.prep.store.getSnapshot().alternatives).toEqual(['At night my breathing is worse; I wake up twice and need the mask.']);
    t.prep.useAlternative(0);

    const saved = (await t.prep.save())!;
    expect(saved).toMatchObject({ scenarioId: 'clinic', cue: 3, message: 'breathing worse at night' });
    expect(t.recorded).toContainEqual({ prepAnswers: 1 });
    expect(t.changes.at(-1)).toBe(1);

    // Re-opening the question loads the saved answer for editing; re-saving does not count a new answer.
    t.prep.next(); t.prep.choose('clinic');
    expect(t.prep.store.getSnapshot().answer).toBe(saved.answer);
    await t.prep.save();
    expect(t.recorded.filter((r) => r.prepAnswers)).toHaveLength(1);
  });

  it('tells the speaker when no edit kept their words', async () => {
    const t = setup();
    t.prep.choose('interview');
    t.prep.setAnswer('I like building things people use every day.');
    t.inference.device = async () => ({ text: '["Synergistic paradigm leader.","Visionary strategic executive."]', source: 'device' });
    await t.prep.tighten('lead');
    expect(t.prep.store.getSnapshot()).toMatchObject({ alternatives: [], error: { code: 'NO_ALTERNATIVE' } });
  });

  it('the partner asks a follow-up about the answer', async () => {
    const t = setup();
    t.prep.choose('interview');
    t.prep.setAnswer('I led the migration to the new billing system.');
    t.inference.device = async (req) => {
      expect(req.system).toMatch(/Interviewer/);
      return { text: '["What was the hardest part of that migration"]', source: 'device' };
    };
    await t.prep.askFollowUp();
    expect(t.prep.store.getSnapshot()).toMatchObject({ question: 'What was the hardest part of that migration?', isFollowUp: true, answer: '' });
    t.prep.next();
    expect(t.prep.store.getSnapshot().question).toBe(PREP_SCENARIOS.find((s) => s.id === 'interview')!.questions[0]);
  });

  it('practice fades the cue on a good recall and counts it (content-free)', async () => {
    const t = setup();
    await t.bank.save(line({ cue: 2 }));
    await t.prep.init();
    expect(await t.prep.startPractice()).toBe(true);
    expect(t.prep.store.getSnapshot().practice?.cue).toBe('Worse lying flat. I…');
    t.prep.setAttempt('worse when lying flat, wake up twice most nights');
    await t.prep.submitAttempt();
    expect(t.prep.store.getSnapshot().practice).toMatchObject({ result: 'recalled', line: { cue: 1 } });
    expect(t.recorded).toContainEqual({ prepRecalls: 1 });
    expect(await t.prep.nextPractice()).toBe(false); // nothing else due
  });

  it('your own situation gets universal questions; removing a line updates Talk', async () => {
    const t = setup();
    const s = t.prep.addCustom('Asking my landlord for a ramp', 'The landlord visits on Friday.');
    expect(t.prep.allScenarios()[0]).toBe(s);
    t.prep.setAnswer('I need a ramp at the front door.');
    const l = (await t.prep.save())!;
    await t.prep.remove(l.id);
    expect(t.changes.at(-1)).toBe(0);
  });
});

describe('Prepare → Talk', () => {
  it('matches a prepared answer to a similar question, not to unrelated ones', () => {
    const lines = [line(), line({ id: 'l2', question: 'How are you sleeping?', answer: 'Badly, five hours.' })];
    expect(matchPrepared(lines, 'And your breathing at night, how is it?')?.id).toBe('l1');
    expect(matchPrepared(lines, 'Do you want tea?')).toBeNull();
  });

  it('shows the prepared answer first, instantly, tagged as prepared', async () => {
    const clock = new FakeClock();
    const inference = new FakeInference();
    const orchestrator = new HybridInferenceOrchestrator({ inference, config: new FakeConfig(), network: new FakeNetwork(), telemetry: new FakeTelemetry(), clock });
    const speechIn: SpeechInputPort = { listening: false, mode: async () => 'none', start: () => undefined, stop: () => undefined };
    const c = new ConversationController({
      orchestrator, inference, speechIn, speechOut: { speak: async () => undefined, cancel: () => undefined, voices: () => [] },
      log: new UtteranceLog(new MemoryStore(), new SeqIds()), metrics: new MetricsAggregator(new FakeMetricsRepo(), clock, () => 'u'), config: new FakeConfig(), clock,
    });
    c.setPreparedLines([line({ answer: 'Worse lying flat.' })]);
    expect(c.preparedCount()).toBe(1);
    c.setPartnerTurn('How is your breathing at night?');
    await vi.waitFor(() => expect(c.store.getSnapshot().suggestions.length).toBeGreaterThan(1));
    expect(c.store.getSnapshot().suggestions[0]).toMatchObject({ text: 'Worse lying flat.', prepared: true, ownWords: true });
    expect(inference.calls.at(-1)!.prompt).toMatch(/Things I have said before.*Worse lying flat/s);
  });
});
