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
  ConversationTurn, DeviceAvailability, InferenceSource, Intent, Person, Phrase, RefineMode, Settings, StoryLine, StyleProfile,
  Suggestion, Utterance, UtteranceOrigin,
} from '../../domain/types.js';
import type { Clock, ConfigPort, InferencePort, SpeechInputPort, SpeechOutputPort } from '../../ports/index.js';
import type { HybridInferenceOrchestrator } from '../inference/orchestrator.js';
import type { UtteranceLog } from '../log/utteranceLog.js';
import type { MetricsAggregator } from '../metrics/metricsAggregator.js';
import { Store } from '../store.js';
import { PauseDetector } from './pauseDetector.js';
import { deriveLearnedPhrases } from '../phrases/learnedPhrases.js';
import { retrieveOwnLines } from '../memory/ownWords.js';
import { FatigueTracker } from './fatigue.js';
import { matchPrepared } from '../prep/storyBank.js';

/** Conversation memory is forgotten after this much silence (a new conversation has started). */
export const HISTORY_IDLE_MS = 10 * 60_000;
const HISTORY_MAX = 8;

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
  /** True once Gemini Nano is loaded; until then replies come from the cloud (if allowed) or the phrase bank. */
  deviceReady: boolean;
  modelDownloadProgress: number | null;
  /** The meaning the speaker chose for the next reply (null = let the replies vary). */
  intent: Intent | null;
  /** Who the speaker is talking with (register). */
  partner: Person | null;
  /** Recent turns of this conversation; memory only, never stored or synced. */
  history: ConversationTurn[];
  /** Fatigue-aware: fewer, shorter replies. */
  brief: boolean;
  /** One-tap refine in progress, and the alternatives it produced for the current draft. */
  refining: RefineMode | null;
  alternatives: string[];
  alternativesSource: InferenceSource | null;
  /** The last line spoken aloud (for the large-type partner view on this device). */
  lastSpoken: { text: string; at: number } | null;
  /** Replies are taking much longer than usual: offer Low energy (never switched on automatically). */
  fatigueHint: boolean;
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
  deviceAvailability: 'unknown', deviceReady: false, modelDownloadProgress: null, error: null,
  intent: null, partner: null, history: [], brief: false, refining: null, alternatives: [], alternativesSource: null, lastSpoken: null, fatigueHint: false,
  settings: { ...DEFAULT_SETTINGS }, profile: { ...EMPTY_PROFILE }, phrases: [],
};

/** How long startup waits for slow platform probes (speech mode, on-device model availability). */
export const STARTUP_PROBE_MS = 3000;
function withTimeout<T>(p: Promise<T>, ms: number, fallback: T): Promise<T> {
  return new Promise((resolve) => {
    const t = setTimeout(() => resolve(fallback), ms);
    p.then((v) => { clearTimeout(t); resolve(v); }, () => { clearTimeout(t); resolve(fallback); });
  });
}

export class ConversationController {
  readonly store = new Store<ConversationState>(INITIAL);
  private readonly pause: PauseDetector;
  private usage: Map<string, number> = new Map();
  /** BE-21: frequently spoken lines, derived locally from the authorship log (never synced). */
  private learned: Phrase[] = [];
  /** Local authorship log snapshot for "your words" retrieval (on device only). */
  private logSnapshot: Utterance[] = [];
  private readonly fatigue = new FatigueTracker();
  /** Answers prepared in Prepare (on device). */
  private prepared: readonly StoryLine[] = [];
  /** When the current replies appeared (for pace). */
  private shownAt: number | null = null;
  /** The partner turn the visible replies answer (replies to an older question must never stay tappable). */
  private suggestionsTurn = '';
  private fatigueDismissedAt = 0;
  private turnCounted = '';
  private initialsTimer: unknown;

  constructor(private readonly d: ConversationDeps) {
    this.pause = new PauseDetector(d.clock, d.config.get().speculativePauseMs, (text) => void this.requestSuggestions(text, 'speculative'));
    d.config.subscribe((c) => this.pause.setPauseMs(c.speculativePauseMs));
  }

  /** Learned phrases currently feeding the phrase bank (for the UI's phrase screen). */
  learnedPhrases(): readonly Phrase[] { return this.learned; }

  private async refreshLearned(): Promise<void> {
    this.logSnapshot = await this.d.log.list().catch(() => []);
    this.learned = deriveLearnedPhrases(this.logSnapshot);
  }

  /** Call once at startup (no user gesture needed). */
  async init(): Promise<void> {
    // Chrome's availability check can hang (for example while its component updater is stuck), so startup
    // never waits on it for more than STARTUP_PROBE_MS; a late answer still updates the state when it arrives.
    const late = this.d.inference.deviceAvailability().catch(() => 'unavailable' as const);
    const [mode, availability] = await Promise.all([
      withTimeout(this.d.speechIn.mode().catch(() => 'none' as const), STARTUP_PROBE_MS, 'none' as const),
      withTimeout(late, STARTUP_PROBE_MS, 'unavailable' as const),
    ]);
    void late.then((a) => {
      if (a === this.store.getSnapshot().deviceAvailability) return;
      this.store.set({ deviceAvailability: a, deviceReady: this.d.inference.isWarm?.() ?? a === 'available' });
      if (a === 'available' && this.d.inference.isWarm?.() === false) void this.warmUp();
    });
    this.usage = await this.d.log.usage().catch(() => new Map());
    await this.refreshLearned();
    this.store.set({ speechMode: mode, deviceAvailability: availability, deviceReady: this.d.inference.isWarm?.() ?? availability === 'available' });
    // Already downloaded: load it now, without waiting for a click, so the first replies can be on-device.
    if (availability === 'available' && this.d.inference.isWarm?.() === false) void this.warmUp();
  }

  /** Must run from a user gesture the first time (Chrome downloads/loads Gemini Nano). */
  async warmUp(): Promise<void> {
    try {
      this.store.set({ modelDownloadProgress: 0 });
      await this.d.inference.warmUp((p) => this.store.set({ modelDownloadProgress: p }));
      const availability = await this.d.inference.deviceAvailability();
      this.store.set({ deviceAvailability: availability, deviceReady: this.d.inference.isWarm?.() ?? availability === 'available', modelDownloadProgress: null });
    } catch (e) {
      this.store.set({ modelDownloadProgress: null, deviceReady: false });
      this.fail(e);
    }
  }

  // ---- context updates (from repositories / settings) ----
  setSettings(settings: Settings): void { this.store.set({ settings }); }
  setProfile(profile: StyleProfile): void { this.store.set({ profile }); }
  setPhrases(phrases: Phrase[]): void { this.store.set({ phrases }); }
  /** Prepare → Talk: prepared answers ground drafts and appear instantly when a matching question is asked. */
  setPreparedLines(lines: readonly StoryLine[]): void { this.prepared = lines; }
  preparedCount(): number { return this.prepared.length; }

  // ---- agency & context ----
  /** The speaker decides the meaning (Yes, No, Not now...); the replies are re-drafted to carry it. Tap again to clear. */
  setIntent(intent: Intent | null): void {
    const next = this.store.getSnapshot().intent === intent ? null : intent;
    this.store.set({ intent: next });
    this.redraft('intent');
  }

  /** Who is here: replies to a doctor are clear and factual, to family warm and familiar. */
  setConversationPartner(partner: Person | null): void {
    const cur = this.store.getSnapshot().partner;
    this.store.set({ partner: cur && partner && cur.name === partner.name ? null : partner });
    this.redraft('context');
  }

  /** Low-energy mode: fewer, shorter replies (fatigue-aware pacing). */
  setBrief(brief: boolean): void {
    this.store.set({ brief, fatigueHint: false });
    if (!brief) this.fatigue.reset();
    this.redraft('context');
  }

  /** "Not now" on the Low energy suggestion: ask again no sooner than in 30 minutes. */
  dismissFatigueHint(): void {
    this.fatigueDismissedAt = this.d.clock.now();
    this.fatigue.reset();
    this.store.set({ fatigueHint: false });
  }

  /** Forget this conversation (memory only; nothing was stored). */
  newConversation(): void {
    this.d.orchestrator.cancelSuggestions();
    this.store.set({ history: [], partnerTurn: '', partnerTurnFinal: false, suggestions: [], suggestionSource: null, intent: null, draft: '', alternatives: [], initials: '' });
  }

  private redraft(reason: 'intent' | 'context'): void {
    const st = this.store.getSnapshot();
    if (st.partnerTurn.trim() || st.initials.trim()) void this.requestSuggestions(st.partnerTurn, reason);
  }

  /** One-tap refine of the draft: Shorter, Warmer, Funnier, More detail. Costs one selection instead of editing. */
  async refineDraft(mode: RefineMode): Promise<void> {
    const st = this.store.getSnapshot();
    const text = st.draft.trim();
    if (!text) return;
    this.store.set({ refining: mode, alternatives: [], alternativesSource: null, error: null });
    this.d.metrics.record({ selections: 1 });
    try {
      const r = await this.d.orchestrator.refine({ text, mode, partnerTurn: st.partnerTurn, profile: st.profile, settings: st.settings });
      if (this.store.getSnapshot().draft.trim() !== text) return; // the speaker moved on
      this.store.set({ alternatives: r.alternatives, alternativesSource: r.source, refining: null });
    } catch (e) {
      this.store.set({ refining: null });
      if (!SpeakUpError.is(e, 'ABORTED')) this.fail(e);
    }
  }

  /** Puts a refined alternative into the draft (still nothing is spoken until Speak). */
  useAlternative(index: number): void {
    const st = this.store.getSnapshot();
    const alt = st.alternatives[index];
    if (!alt) return;
    this.store.set({
      draft: alt,
      draftOrigin: st.draftOrigin === 'typed' ? 'edited' : st.draftOrigin === 'phrase' ? 'edited' : st.draftOrigin,
      draftSource: st.alternativesSource ?? st.draftSource,
      alternatives: [],
    });
    this.d.metrics.record({ selections: 1 });
  }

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
    this.store.set({ draft: s.text, draftOrigin: 'suggested', draftSource: s.source, alternatives: [] });
    this.d.metrics.record({ selections: 1 });
  }

  /** Free typing or editing a selected suggestion. */
  editDraft(text: string): void {
    const st = this.store.getSnapshot();
    const origin: UtteranceOrigin = st.draftOrigin === 'suggested' || st.draftOrigin === 'edited' || st.draftOrigin === 'phrase'
      ? (text === st.draft ? st.draftOrigin : 'edited')
      : 'typed';
    this.store.set({ draft: text, draftOrigin: text ? origin : 'typed', draftSource: text ? st.draftSource : null, alternatives: text === st.draft ? st.alternatives : [] });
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
    // The intent was for this reply; the next one starts open again.
    this.store.set({ draft: '', draftOrigin: 'typed', draftSource: null, initials: '', intent: null, alternatives: [] });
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
      this.remember('partner', text);
    }
    // Same text as the speculative request → the scheduler's single-flight/caching returns the same work.
    await this.requestSuggestions(text, 'final');
  }

  /** Appends a turn to the in-memory conversation (forgotten after HISTORY_IDLE_MS of silence). */
  private remember(who: ConversationTurn['who'], text: string): void {
    const now = this.d.clock.now();
    const prev = this.store.getSnapshot().history;
    const fresh = prev.length && now - prev[prev.length - 1]!.at > HISTORY_IDLE_MS ? [] : prev;
    this.store.set({ history: [...fresh, { who, text, at: now }].slice(-HISTORY_MAX) });
  }

  private async requestSuggestions(partnerTurn: string, reason: 'speculative' | 'final' | 'initials' | 'intent' | 'context'): Promise<void> {
    const st = this.store.getSnapshot();
    const initials = parseInitials(st.initials);
    if (!partnerTurn.trim() && !initials.length) return;
    // A different question: clear the old replies at once, so nobody taps an answer to the previous one.
    const turnKey = normalize(partnerTurn);
    if (turnKey !== this.suggestionsTurn) {
      this.suggestionsTurn = turnKey;
      this.shownAt = null;
      this.store.set({ status: 'thinking', error: null, suggestions: [], suggestionSource: null, suggestionLatencyMs: null, alternatives: [] });
    } else {
      this.store.set({ status: 'thinking', error: null });
    }
    // History = exchanges the speaker took part in: everything up to their last line. Questions they let pass (and
    // the turn being answered, sent as partnerTurn) are left out, so the model never answers an earlier question.
    const lastMe = st.history.map((t) => t.who).lastIndexOf('me');
    const history = st.history.slice(0, lastMe + 1);
    const settings = st.brief ? { ...st.settings, replyCount: Math.min(st.settings.replyCount, 3) } : st.settings;
    try {
      const result = await this.d.orchestrator.suggest({
        task: initials.length ? 'expandInitials' : 'suggestReplies',
        partnerTurn,
        initials,
        profile: st.profile,
        settings,
        intent: st.intent,
        partner: st.partner,
        history,
        ownLines: retrieveOwnLines([
          ...this.logSnapshot,
          ...this.prepared.map((l) => ({ text: l.answer, partnerTurn: l.question, origin: 'typed' as const, at: l.updatedAt })),
        ], partnerTurn),
        brief: st.brief,
        phrases: this.learned.length ? [...st.phrases, ...this.learned] : st.phrases,
        usage: this.usage,
        reason,
        onPartial: (texts, route) => this.store.set({
          suggestions: texts.map((text) => ({ text, source: route })),
          suggestionSource: route,
        }),
      });
      this.shownAt = this.d.clock.now();
      // A prepared answer for this question comes first: the speaker's own words, already written, zero wait.
      const ready = initials.length ? null : matchPrepared(this.prepared, partnerTurn);
      const suggestions: Suggestion[] = ready
        ? [{ text: ready.answer, source: 'phrasebank' as const, ownWords: true, prepared: true },
          ...result.suggestions.filter((s) => normalize(s.text) !== normalize(ready.answer))].slice(0, Math.max(settings.replyCount, 2))
        : result.suggestions;
      this.store.set({
        suggestions,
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
    this.store.set({ status: 'speaking', lastSpoken: { text, at: this.d.clock.now() } });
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
    this.remember('me', text);
    if ((origin === 'suggested' || origin === 'edited') && this.shownAt !== null) {
      this.fatigue.record(this.d.clock.now() - this.shownAt);
      this.shownAt = null;
      const s = this.store.getSnapshot();
      if (!s.brief && !s.fatigueHint && this.d.clock.now() - this.fatigueDismissedAt > 30 * 60_000 && this.fatigue.tired()) {
        this.store.set({ fatigueHint: true });
      }
    }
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
