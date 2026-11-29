/**
 * PrepareController: get ready for a conversation that matters, in your own words.
 *
 * The rule that makes Prepare different from AI tutors and interview copilots: the AI never writes the answer first.
 * The partner asks (and follows up), the speaker answers by typing or voice, one-tap edits improve THEIR answer
 * (rewrites that drift from their words are dropped), and saved answers go to an on-device story bank. Practice
 * then fades the help (cue 3 → 0). Saved answers surface in Talk when someone asks a similar question.
 *
 * Feedback is fluency-neutral: answer length against a comfortable range and whether the chosen point landed.
 * Nothing about disfluency ("um", repetitions) is ever counted.
 */
import { SpeakUpError } from '../../domain/errors.js';
import { PREP_SCENARIOS } from '../../domain/defaults.js';
import { keywords, normalize } from '../../domain/text.js';
import type { InferenceSource, PrepScenario, RefineMode, Settings, StoryLine, StyleProfile } from '../../domain/types.js';
import type { Clock, IdGenerator } from '../../ports/index.js';
import type { HybridInferenceOrchestrator } from '../inference/orchestrator.js';
import type { MetricsAggregator } from '../metrics/metricsAggregator.js';
import { Store } from '../store.js';
import { cueFor, recalled, type StoryBank } from './storyBank.js';

export interface AnswerFeedback {
  words: number;
  length: 'short' | 'good' | 'long';
  /** null when no point was set. */
  landed: boolean | null;
}

export interface PracticeItem {
  line: StoryLine;
  cue: string | null;
  attempt: string;
  result: 'recalled' | 'again' | null;
}

export interface PrepState {
  scenario: PrepScenario | null;
  index: number;
  question: string;
  isFollowUp: boolean;
  message: string;
  answer: string;
  /** Editing the saved line with this id (re-saving replaces it). */
  editingId: string | null;
  asking: boolean;
  tightening: RefineMode | null;
  alternatives: string[];
  alternativesSource: InferenceSource | null;
  feedback: AnswerFeedback | null;
  bank: StoryLine[];
  dueCount: number;
  practice: PracticeItem | null;
  error: { code: string; message: string } | null;
}

export interface PrepDeps {
  orchestrator: HybridInferenceOrchestrator;
  bank: StoryBank;
  metrics: MetricsAggregator;
  clock: Clock;
  ids: IdGenerator;
  profile: () => StyleProfile;
  settings: () => Settings;
  /** Called whenever the story bank changes (Talk uses prepared answers). */
  onBankChange?: (lines: readonly StoryLine[]) => void;
}

const INITIAL: PrepState = {
  scenario: null, index: 0, question: '', isFollowUp: false, message: '', answer: '', editingId: null, asking: false,
  tightening: null, alternatives: [], alternativesSource: null, feedback: null, bank: [], dueCount: 0, practice: null, error: null,
};

/** Fluency-neutral feedback: length against a comfortable range, and whether the chosen point is in the answer. */
export function feedbackFor(answer: string, message: string, target: [number, number]): AnswerFeedback {
  const words = answer.trim() ? answer.trim().split(/\s+/).length : 0;
  const length = words < target[0] ? 'short' : words > target[1] ? 'long' : 'good';
  const point = [...new Set(keywords(message))];
  if (!point.length) return { words, length, landed: null };
  const said = new Set(keywords(answer));
  return { words, length, landed: point.filter((w) => said.has(w)).length / point.length >= 0.5 };
}

export class PrepController {
  readonly store = new Store<PrepState>(INITIAL);
  readonly scenarios: readonly PrepScenario[] = PREP_SCENARIOS;
  private custom: PrepScenario[] = [];

  constructor(private readonly d: PrepDeps) {}

  async init(): Promise<void> {
    await this.refreshBank();
  }

  allScenarios(): readonly PrepScenario[] { return [...this.custom, ...this.scenarios]; }

  private async refreshBank(lines?: StoryLine[]): Promise<void> {
    const bank = lines ?? (await this.d.bank.list());
    const now = this.d.clock.now();
    this.store.set({ bank, dueCount: bank.filter((l) => l.due <= now).length });
    this.d.onBankChange?.(bank);
  }

  /** Your own situation: a few universal questions; the partner's follow-ups make it specific. */
  addCustom(title: string, context: string): PrepScenario {
    const s: PrepScenario = {
      id: `custom-${this.d.ids.id()}`, title: title.trim().slice(0, 60) || 'My situation', who: 'The other person',
      context: context.trim().slice(0, 300), targetWords: [5, 80],
      questions: ['What do you most want them to know?', 'What might they ask you first?', 'What is the hardest part to say?', 'How would you like it to end?'],
    };
    this.custom = [s, ...this.custom].slice(0, 10);
    this.choose(s.id);
    return s;
  }

  choose(scenarioId: string): void {
    const scenario = this.allScenarios().find((s) => s.id === scenarioId) ?? null;
    this.store.set({ ...INITIAL, bank: this.store.getSnapshot().bank, dueCount: this.store.getSnapshot().dueCount, scenario, question: scenario?.questions[0] ?? '' });
    this.loadExisting();
  }

  /** If this question already has a saved answer, open it for editing. */
  private loadExisting(): void {
    const st = this.store.getSnapshot();
    const existing = st.bank.find((l) => l.scenarioId === st.scenario?.id && normalize(l.question) === normalize(st.question));
    this.store.set(existing
      ? { answer: existing.answer, message: existing.message ?? '', editingId: existing.id, feedback: null }
      : { answer: '', message: '', editingId: null, feedback: null });
  }

  next(): void {
    const st = this.store.getSnapshot();
    if (!st.scenario) return;
    const index = (st.isFollowUp ? st.index : st.index + 1) % st.scenario.questions.length;
    this.store.set({ index, question: st.scenario.questions[index]!, isFollowUp: false, alternatives: [], error: null });
    this.loadExisting();
  }

  setMessage(message: string): void { this.store.set({ message: message.slice(0, 160) }); this.updateFeedback(); }
  setAnswer(answer: string): void { this.store.set({ answer: answer.slice(0, 2000), alternatives: [] }); this.updateFeedback(); }

  private updateFeedback(): void {
    const st = this.store.getSnapshot();
    this.store.set({ feedback: st.answer.trim() && st.scenario ? feedbackFor(st.answer, st.message, st.scenario.targetWords) : null });
  }

  /** One-tap improvement of the speaker's own answer. */
  async tighten(mode: RefineMode): Promise<void> {
    const st = this.store.getSnapshot();
    if (!st.answer.trim()) return;
    this.store.set({ tightening: mode, alternatives: [], error: null });
    try {
      const r = await this.d.orchestrator.refine({ text: st.answer, mode, partnerTurn: st.question, profile: this.d.profile(), settings: this.d.settings() });
      if (this.store.getSnapshot().answer !== st.answer) return;
      this.store.set({
        alternatives: r.alternatives, alternativesSource: r.source, tightening: null,
        error: r.alternatives.length ? null : { code: 'NO_ALTERNATIVE', message: 'No change kept your own words. Your answer stays as it is.' },
      });
    } catch (e) {
      this.store.set({ tightening: null });
      if (!SpeakUpError.is(e, 'ABORTED')) this.fail(e);
    }
  }

  useAlternative(i: number): void {
    const alt = this.store.getSnapshot().alternatives[i];
    if (!alt) return;
    this.store.set({ answer: alt, alternatives: [] });
    this.updateFeedback();
  }

  /** The partner asks a follow-up about the answer (like a real interviewer or doctor would). */
  async askFollowUp(): Promise<void> {
    const st = this.store.getSnapshot();
    if (!st.scenario || !st.answer.trim()) return;
    this.store.set({ asking: true, error: null });
    try {
      const q = await this.d.orchestrator.followUp({ who: st.scenario.who, context: st.scenario.context, question: st.question, answer: st.answer, settings: this.d.settings() });
      if (!q) {
        this.store.set({ asking: false, error: { code: 'NO_FOLLOW_UP', message: 'No follow-up right now. Try the next question.' } });
        return;
      }
      this.store.set({ asking: false, question: q, isFollowUp: true, answer: '', message: '', editingId: null, feedback: null, alternatives: [] });
    } catch (e) {
      this.store.set({ asking: false });
      if (!SpeakUpError.is(e, 'ABORTED')) this.fail(e);
    }
  }

  /** Saves the answer to the story bank (on device). New answers start with full help in practice. */
  async save(): Promise<StoryLine | null> {
    const st = this.store.getSnapshot();
    if (!st.scenario || !st.answer.trim()) return null;
    const now = this.d.clock.now();
    const prev = st.editingId ? st.bank.find((l) => l.id === st.editingId) : undefined;
    const line: StoryLine = {
      id: prev?.id ?? this.d.ids.id(), scenarioId: st.scenario.id, question: st.question, answer: st.answer.trim(),
      ...(st.message.trim() ? { message: st.message.trim() } : {}),
      cue: prev && normalize(prev.answer) === normalize(st.answer) ? prev.cue : 3,
      due: now, recalls: prev?.recalls ?? 0, updatedAt: now,
    };
    const lines = await this.d.bank.save(line);
    if (!prev) this.d.metrics.record({ prepAnswers: 1 });
    this.store.set({ editingId: line.id });
    await this.refreshBank(lines);
    return line;
  }

  async remove(id: string): Promise<void> {
    await this.refreshBank(await this.d.bank.remove(id));
    if (this.store.getSnapshot().editingId === id) this.store.set({ editingId: null });
  }

  // ---- practice (fading cues) ----
  async startPractice(scenarioId?: string): Promise<boolean> {
    const due = await this.d.bank.due(this.d.clock.now(), scenarioId);
    const line = due[0] ?? null;
    this.store.set({ practice: line ? { line, cue: cueFor(line), attempt: '', result: null } : null });
    return !!line;
  }

  setAttempt(attempt: string): void {
    const p = this.store.getSnapshot().practice;
    if (p) this.store.set({ practice: { ...p, attempt: attempt.slice(0, 2000) } });
  }

  async submitAttempt(): Promise<void> {
    const p = this.store.getSnapshot().practice;
    if (!p || !p.attempt.trim()) return;
    const ok = recalled(p.line.answer, p.attempt);
    const updated = await this.d.bank.recordRecall(p.line.id, ok, this.d.clock.now());
    if (ok && p.line.cue < 3) this.d.metrics.record({ prepRecalls: 1 });
    this.store.set({ practice: { ...p, line: updated ?? p.line, result: ok ? 'recalled' : 'again' } });
    await this.refreshBank();
  }

  async nextPractice(): Promise<boolean> {
    const scenarioId = this.store.getSnapshot().practice?.line.scenarioId;
    return this.startPractice(scenarioId);
  }

  endPractice(): void { this.store.set({ practice: null }); }

  private fail(e: unknown): void {
    const err = SpeakUpError.from(e);
    this.store.set({ error: { code: err.code, message: err.message } });
  }
}
