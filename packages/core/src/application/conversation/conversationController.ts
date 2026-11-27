/**
 * ConversationController: the core-loop use case and the single state source for the conversation UI.
 *
 * listen → (interim) PauseDetector → speculative suggest → (final) reuse or restart →
 * select / edit / type → speak → authorship log (local) → content-free metrics.
 *
 * Invariant (Principle 1): nothing is ever spoken without an explicit call to speak()/speakPhrase().
 */
import { DEFAULT_SETTINGS, EMPTY_PROFILE } from '../../domain/defaults.js';
import { SpeakUpError } from '../../domain/errors.js';
import { normalize, parseInitials } from '../../domain/text.js';
import type {
  DeviceAvailability, InferenceSource, Phrase, Settings, StyleProfile, Suggestion, UtteranceOrigin,
} from '../../domain/types.js';
import type { Clock, ConfigPort, InferencePort, SpeechInputPort, SpeechOutputPort } from '../../ports/index.js';
import type { HybridInferenceOrchestrator } from '../inference/orchestrator.js';
import type { UtteranceLog } from '../log/utteranceLog.js';
import type { MetricsAggregator } from '../metrics/metricsAggregator.js';
import { Store } from '../store.js';
import { PauseDetector } from './pauseDetector.js';
import { deriveLearnedPhrases } from '../phrases/learnedPhrases.js';

export type ConversationStatus = 'idle' | 'listening' | 'thinking' | 'ready' | 'speaking';

export interface ConversationState {
  status: ConversationStatus;
  listening: boolean;
  speechMode: 'local' | 'remote' | 'none' | 'unknown';
  partnerTurn: string;
  partnerTurnFinal: boolean;
  initials: string;
  suggestions: Suggestion[];
  suggestionSource: InferenceSource | null;
  suggestionLatencyMs: number | null;
  /** Editable text that will be spoken. */
  draft: string;
  draftOrigin: UtteranceOrigin;
  draftSource: InferenceSource | null;
  deviceAvailability: DeviceAvailability | 'unknown';
  modelDownloadProgress: number | null;
  error: { code: string; message: string } | null;
  settings: Settings;
  profile: StyleProfile;
  phrases: Phrase[];
}

export interface ConversationDeps {
  orchestrator: HybridInferenceOrchestrator;
  inference: InferencePort;
  speechIn: SpeechInputPort;
  speechOut: SpeechOutputPort;
  log: UtteranceLog;
  metrics: MetricsAggregator;
  config: ConfigPort;
  clock: Clock;
}

const INITIAL: ConversationState = {
  status: 'idle', listening: false, speechMode: 'unknown', partnerTurn: '', partnerTurnFinal: false, initials: '',
  suggestions: [], suggestionSource: null, suggestionLatencyMs: null, draft: '', draftOrigin: 'typed', draftSource: null,
  deviceAvailability: 'unknown', modelDownloadProgress: null, error: null,
  settings: { ...DEFAULT_SETTINGS }, profile: { ...EMPTY_PROFILE }, phrases: [],
};

export class ConversationController {
  readonly store = new Store<ConversationState>(INITIAL);
  private readonly pause: PauseDetector;
  private usage: Map<string, number> = new Map();
  /** BE-21: frequently spoken lines, derived locally from the authorship log (never synced). */
  private learned: Phrase[] = [];
  private turnCounted = '';
  private initialsTimer: unknown;

  constructor(private readonly d: ConversationDeps) {
    this.pause = new PauseDetector(d.clock, d.config.get().speculativePauseMs, (text) => void this.requestSuggestions(text, 'speculative'));
    d.config.subscribe((c) => this.pause.setPauseMs(c.speculativePauseMs));
  }

  /** Learned phrases currently feeding the phrase bank (for the UI's phrase screen). */
  learnedPhrases(): readonly Phrase[] { return this.learned; }

  private async refreshLearned(): Promise<void> {
    this.learned = deriveLearnedPhrases(await this.d.log.list().catch(() => []));
  }

  /** Call once at startup (no user gesture needed). */
  async init(): Promise<void> {
    const [mode, availability] = await Promise.all([
      this.d.speechIn.mode().catch(() => 'none' as const),
      this.d.inference.deviceAvailability().catch(() => 'unavailable' as const),
    ]);
    this.usage = await this.d.log.usage().catch(() => new Map());
    await this.refreshLearned();
    this.store.set({ speechMode: mode, deviceAvailability: availability });
  }

  /** Must run from a user gesture the first time (Chrome downloads/loads Gemini Nano). */
  async warmUp(): Promise<void> {
    try {
      this.store.set({ modelDownloadProgress: 0 });
      await this.d.inference.warmUp((p) => this.store.set({ modelDownloadProgress: p }));
      this.store.set({ deviceAvailability: await this.d.inference.deviceAvailability(), modelDownloadProgress: null });
    } catch (e) {
      this.store.set({ modelDownloadProgress: null });
      this.fail(e);
    }
  }

  // ---- context updates (from repositories / settings) ----
  setSettings(settings: Settings): void { this.store.set({ settings }); }
  setProfile(profile: StyleProfile): void { this.store.set({ profile }); }
  setPhrases(phrases: Phrase[]): void { this.store.set({ phrases }); }

  // ---- listening ----
  startListening(): void {
    if (this.d.speechIn.listening) return;
    this.pause.reset();
    this.store.set({ listening: true, status: 'listening', partnerTurn: '', partnerTurnFinal: false, error: null });
    this.d.speechIn.start(
      (e) => {
        this.store.set({ partnerTurn: e.text, partnerTurnFinal: e.isFinal });
        if (e.isFinal) void this.onFinalTurn(e.text);
        else this.pause.interim(e.text);
      },
      (err) => {
        this.store.set({ listening: false, status: 'idle' });
        this.fail(new SpeakUpError('SPEECH_UNAVAILABLE', err.message, { cause: err }));
      },
    );
  }

  stopListening(): void {
    this.d.speechIn.stop();
    this.store.set({ listening: false, status: this.store.getSnapshot().suggestions.length ? 'ready' : 'idle' });
    const turn = this.store.getSnapshot().partnerTurn;
    if (turn && !this.pause.alreadyFiredFor(turn)) void this.onFinalTurn(turn);
  }

  /** Manually typed partner turn (e.g. noisy room, no mic). */
  setPartnerTurn(text: string): void {
    this.store.set({ partnerTurn: text, partnerTurnFinal: true });
    void this.onFinalTurn(text);
  }

  // ---- initials steering (debounced) ----
  setInitials(text: string): void {
    this.store.set({ initials: text });
    if (this.initialsTimer !== undefined) this.d.clock.clearTimeout(this.initialsTimer);
    this.initialsTimer = this.d.clock.setTimeout(() => {
      this.initialsTimer = undefined;
      void this.requestSuggestions(this.store.getSnapshot().partnerTurn, 'initials');
    }, 350);
  }

  // ---- selection & drafting ----
  selectSuggestion(index: number): void {
    const s = this.store.getSnapshot().suggestions[index];
    if (!s) return;
    this.store.set({ draft: s.text, draftOrigin: 'suggested', draftSource: s.source });
    this.d.metrics.record({ selections: 1 });
  }

  /** Free typing or editing a selected suggestion. */
  editDraft(text: string): void {
    const st = this.store.getSnapshot();
    const origin: UtteranceOrigin = st.draftOrigin === 'suggested' || st.draftOrigin === 'edited' || st.draftOrigin === 'phrase'
      ? (text === st.draft ? st.draftOrigin : 'edited')
      : 'typed';
    this.store.set({ draft: text, draftOrigin: text ? origin : 'typed', draftSource: text ? st.draftSource : null });
  }

  /** Counts one access action (tap / switch press) for the effort metric. */
  countSelection(n = 1): void {
    this.d.metrics.record({ selections: n });
  }

  // ---- speaking ----
  async speak(): Promise<void> {
    const st = this.store.getSnapshot();
    const text = st.draft.trim();
    if (!text) return;
    await this.say(text, st.draftOrigin, st.draftSource);
    this.store.set({ draft: '', draftOrigin: 'typed', draftSource: null, initials: '' });
  }

  /** One-tap phrase from the phrase bank. */
  async speakPhrase(text: string): Promise<void> {
    await this.say(text, 'phrase', 'phrasebank');
  }

  stopSpeaking(): void {
    this.d.speechOut.cancel();
    this.store.set({ status: 'ready' });
  }

  dispose(): void {
    this.d.speechIn.stop();
    this.d.orchestrator.cancelSuggestions();
    this.pause.reset();
    void this.d.metrics.flush();
  }

  // ------------------------------------------------------------------------------------------

  private async onFinalTurn(text: string): Promise<void> {
    if (!text.trim()) return;
    if (normalize(text) !== this.turnCounted) {
      this.turnCounted = normalize(text);
      this.d.metrics.record({ turns: 1 });
    }
    // Same text as the speculative request → the scheduler's single-flight/caching returns the same work.
    await this.requestSuggestions(text, 'final');
  }

  private async requestSuggestions(partnerTurn: string, reason: 'speculative' | 'final' | 'initials'): Promise<void> {
    const st = this.store.getSnapshot();
    const initials = parseInitials(st.initials);
    if (!partnerTurn.trim() && !initials.length) return;
    this.store.set({ status: 'thinking', error: null });
    try {
      const result = await this.d.orchestrator.suggest({
        task: initials.length ? 'expandInitials' : 'suggestReplies',
        partnerTurn,
        initials,
        profile: st.profile,
        settings: st.settings,
        phrases: this.learned.length ? [...st.phrases, ...this.learned] : st.phrases,
        usage: this.usage,
        reason,
        onPartial: (texts, route) => this.store.set({
          suggestions: texts.map((text) => ({ text, source: route })),
          suggestionSource: route,
        }),
      });
      this.store.set({
        suggestions: result.suggestions,
        suggestionSource: result.source,
        suggestionLatencyMs: result.latencyMs,
        status: this.store.getSnapshot().listening ? 'listening' : 'ready',
      });
      const fallback = result.attempts.some((a) => a.outcome === 'failed' || a.outcome === 'skipped');
      this.d.metrics.record({
        shown: result.suggestions.length,
        deviceCount: result.source === 'device' ? 1 : 0,
        cloudCount: result.source === 'cloud' ? 1 : 0,
        phrasebankCount: result.source === 'phrasebank' ? 1 : 0,
        cacheCount: result.source === 'cache' ? 1 : 0,
        deviceLatencyMsSum: result.source === 'device' ? result.latencyMs : 0,
        cloudLatencyMsSum: result.source === 'cloud' ? result.latencyMs : 0,
        fallbackCount: fallback ? 1 : 0,
      });
    } catch (e) {
      if (SpeakUpError.is(e, 'ABORTED')) return; // superseded by a newer turn: expected
      this.fail(e);
    }
  }

  private async say(text: string, origin: UtteranceOrigin, source: InferenceSource | null): Promise<void> {
    const st = this.store.getSnapshot();
    this.store.set({ status: 'speaking' });
    try {
      await this.d.speechOut.speak(text, { voiceURI: st.settings.voiceURI || undefined, rate: st.settings.rate });
    } catch (e) {
      this.fail(e);
    } finally {
      this.store.set({ status: st.listening ? 'listening' : 'ready' });
    }
    await this.d.log.append({
      at: this.d.clock.now(), text, origin, source: source ?? undefined,
      suggestionLatencyMs: origin === 'suggested' || origin === 'edited' ? st.suggestionLatencyMs ?? undefined : undefined,
      partnerTurn: st.partnerTurn || undefined,
    }).catch(() => undefined);
    const k = normalize(text);
    this.usage.set(k, (this.usage.get(k) ?? 0) + 1);
    void this.refreshLearned();
    this.d.metrics.record({
      accepted: origin === 'suggested' ? 1 : 0,
      edited: origin === 'edited' ? 1 : 0,
      typed: origin === 'typed' ? 1 : 0,
    });
  }

  private fail(e: unknown): void {
    const err = SpeakUpError.from(e);
    this.store.set({ error: { code: err.code, message: err.message }, status: this.store.getSnapshot().listening ? 'listening' : 'idle' });
  }
}
