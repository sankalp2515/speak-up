/**
 * Composition root: the only place that knows about every concrete adapter.
 * The frontend calls `createSpeakUp(config)` once and binds UI to the returned services.
 */
import {
  AccountService, ConversationController, HybridInferenceOrchestrator, InviteService, MetricsAggregator, PhraseService, ProfileService,
  UtteranceLog, systemClock, type Settings, type Unsubscribe,
  PrepController, StoryBank,
} from '@speakup/core';
import { CryptoIds, BrowserNetwork, RingTelemetry } from './browser.js';
import { initFirebase, type SpeakUpFirebaseConfig } from './firebase/app.js';
import { AiLogicInference } from './firebase/aiLogicInference.js';
import { AiLogicAgentModel } from './firebase/agentModel.js';
import { PushRegistration } from './firebase/push.js';
import { AuthService } from './firebase/auth.js';
import { RemoteConfigAdapter } from './firebase/remoteConfig.js';
import {
  FirestoreAccountDataRepository, FirestoreMembershipRepository, FirestoreMetricsRepository, FirestorePhraseRepository, FirestoreProfileRepository,
  FirestoreSettingsRepository, FirestoreCareSignalsRepository,
} from './firebase/repositories.js';
import { WebSpeechInput, WebSpeechOutput } from './speech/webSpeech.js';
import { createLocalStore } from './storage/indexedDbStore.js';

export interface SpeakUpAppConfig extends SpeakUpFirebaseConfig {
  /** Remote Config fetch interval (ms). Use 0 in development. */
  remoteConfigFetchIntervalMs?: number;
  debug?: boolean;
  lang?: string;
  /** Own FCM web-push key (optional: the SDK's default key is used otherwise). */
  fcmVapidKey?: string;
}

export type SpeakUpApp = Awaited<ReturnType<typeof createSpeakUp>>;

export async function createSpeakUp(cfg: SpeakUpAppConfig) {
  const fb = initFirebase(cfg);
  const clock = systemClock;
  const ids = new CryptoIds();
  const network = new BrowserNetwork();
  const telemetry = new RingTelemetry(100, cfg.debug ?? false);
  const store = await createLocalStore();

  const config = new RemoteConfigAdapter(fb.remoteConfig, { minimumFetchIntervalMillis: cfg.remoteConfigFetchIntervalMs });
  const inference = new AiLogicInference(fb.ai, () => config.get().cloudModel);
  const orchestrator = new HybridInferenceOrchestrator({ inference, config, network, telemetry, clock, store });

  const auth = new AuthService(fb.auth);
  const repos = {
    settings: new FirestoreSettingsRepository(fb.db),
    profiles: new FirestoreProfileRepository(fb.db),
    phrases: new FirestorePhraseRepository(fb.db),
    members: new FirestoreMembershipRepository(fb.db),
    metrics: new FirestoreMetricsRepository(fb.db),
    account: new FirestoreAccountDataRepository(fb.db),
    care: new FirestoreCareSignalsRepository(fb.db),
  };

  const promptVersion = () => config.get().promptVersion;
  const log = new UtteranceLog(store, ids);
  const metrics = new MetricsAggregator(repos.metrics, clock, () => auth.current()?.uid ?? null, store);
  const speechIn = new WebSpeechInput(cfg.lang ?? 'en-US');
  const speechOut = new WebSpeechOutput();

  const conversation = new ConversationController({ orchestrator, inference, speechIn, speechOut, log, metrics, config, clock });
  const profiles = new ProfileService(repos.profiles, orchestrator, promptVersion);
  const phrases = new PhraseService(repos.phrases, ids, orchestrator, promptVersion);
  const invites = new InviteService(repos.members, ids, clock);
  const account = new AccountService(repos.account, log, store, clock);
  // Prepare: story bank on this device; prepared answers flow into Talk.
  const prep = new PrepController({
    orchestrator, bank: new StoryBank(store), metrics, clock, ids,
    profile: () => conversation.store.getSnapshot().profile,
    settings: () => conversation.store.getSnapshot().settings,
    onBankChange: (lines) => conversation.setPreparedLines(lines),
  });

  // Startup work that needs no user gesture. Config refresh resolves even offline.
  // Remote Config refreshes in the background: defaults apply until it lands (startup never waits on the network).
  void config.refresh().catch(() => undefined);
  await Promise.all([orchestrator.init(), conversation.init(), prep.init()]);

  // Flush content-free metrics when the tab is hidden or closed.
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') void metrics.flush();
    });
  }

  /**
   * Speaker session: anonymous auth, then live-binds settings, profile and phrases into the controller.
   * Returns an unsubscribe for all listeners.
   */
  async function startSpeakerSession(defaultDisplayName = ''): Promise<{ uid: string; stop: Unsubscribe }> {
    const user = await auth.ensureSpeaker();
    const existing = await repos.settings.get(user.uid).catch(() => null);
    if (!existing) await repos.settings.save(user.uid, defaultDisplayName, conversation.store.getSnapshot().settings).catch(() => undefined);
    const subs: Unsubscribe[] = [
      repos.settings.subscribe(user.uid, (v) => v && conversation.setSettings(v.settings)),
      profiles.subscribe(user.uid, (p) => conversation.setProfile(p)),
      phrases.subscribe(user.uid, (p) => conversation.setPhrases(p)),
    ];
    return { uid: user.uid, stop: () => subs.forEach((u) => u()) };
  }

  async function saveSettings(uid: string, displayName: string, settings: Settings): Promise<void> {
    conversation.setSettings(settings); // optimistic; Firestore persists offline and syncs later
    await repos.settings.save(uid, displayName, settings);
  }

  return {
    firebase: fb,
    auth,
    config,
    orchestrator,
    conversation,
    prep,
    profiles,
    phrases,
    invites,
    account,
    members: repos.members,
    metricsRepo: repos.metrics,
    care: repos.care,
    agentModel: new AiLogicAgentModel(fb.ai, () => config.get().cloudProfileModel),
    push: new PushRegistration(fb.app, fb.db, cfg.fcmVapidKey),
    log,
    telemetry,
    speechIn,
    speechOut,
    network,
    startSpeakerSession,
    saveSettings,
    diagnostics: () => ({ ...orchestrator.diagnostics(), latency: telemetry.latencyStats(), config: config.get() }),
  };
}
