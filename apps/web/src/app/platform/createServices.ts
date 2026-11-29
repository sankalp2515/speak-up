/**
 * The app's composition root. One AppServices shape, two backends:
 *  - firebase: createSpeakUp() (AI Logic hybrid inference, Firestore, Auth, App Check, Remote Config) when
 *    VITE_FIREBASE_* is set; loaded lazily so demo mode never downloads the Firebase SDK;
 *  - demo: the same core services on local adapters (IndexedDB repositories, recorded on-device replies,
 *    phrase bank, browser speech). Every screen and flow is identical; the UI shows a Demo badge.
 */
import {
  AccountService, ConversationController, DEFAULT_CONFIG, HybridInferenceOrchestrator, InviteService, MetricsAggregator,
  PhraseService, PrepController, ProfileService, StoryBank, UtteranceLog, systemClock,
  type AccountDataRepository, type AgentModelPort, type CareSignalsRepository, type ConfigPort, type MembershipRepository, type MetricsRepository, type RuntimeConfig,
  type Settings, type SpeechOutputPort, type Unsubscribe,
} from '@speakup/core';
import { BrowserNetwork, CryptoIds, RingTelemetry } from '@speakup/platform-web/browser';
import { WebSpeechInput, WebSpeechOutput } from '@speakup/platform-web/speech';
import { createLocalStore } from '@speakup/platform-web/storage';
import { DemoInference } from './local/demoInference';
import { DemoAgentModel } from './local/demoAgent';
import {
  LocalAccountDataRepository, LocalMembershipRepository, LocalMetricsRepository, LocalPhraseRepository,
  LocalProfileRepository, LocalSettingsRepository, LocalCareSignalsRepository,
} from './local/localRepos';

export type BackendMode = 'firebase' | 'demo';

export interface AccountUser { uid: string; isAnonymous: boolean; displayName: string; email: string }
export interface AccountPort {
  user(): AccountUser | null;
  onChange(cb: (u: AccountUser | null) => void): Unsubscribe;
  /** Caregiver sign-in (their own device or a private window): replaces this browser's session. */
  signInWithGoogle(): Promise<AccountUser>;
  /** Speaker: keep the same account and data, add a Google identity for other devices. */
  linkGoogle(): Promise<AccountUser>;
}

export interface AppServices {
  mode: BackendMode;
  speakerUid: string;
  /** Who is signed in on this browser right now (the speaker, or a caregiver after Google sign-in). */
  identity: AccountPort;
  /** Identity used for caregiver actions on this device (Google account in firebase mode). */
  caregiverUid: () => Promise<string>;
  displayName: string;
  conversation: ConversationController;
  /** Prepare: get ready for a conversation in your own words; prepared answers feed Talk. */
  prep: PrepController;
  phrases: PhraseService;
  profiles: ProfileService;
  invites: InviteService;
  account: AccountService;
  log: UtteranceLog;
  members: MembershipRepository;
  metricsRepo: MetricsRepository;
  /** Help alerts and "is answering" presence for the circle of care (content-free). */
  care: CareSignalsRepository;
  /** Caregiver agent model: cloud Gemini with function calling (firebase), or a fixed demo plan (demo). */
  agentModel: AgentModelPort;
  /** Web push for Help alerts on this device (FCM). Demo mode: unsupported (alerts reach open consoles only). */
  push: { supported(): Promise<boolean>; enable(caregiverUid: string): Promise<'enabled' | 'denied' | 'unsupported' | 'failed'> };
  speechOut: SpeechOutputPort;
  saveSettings: (settings: Settings, displayName?: string) => Promise<void>;
  deleteIdentity: () => Promise<void>;
  diagnostics: () => Record<string, unknown>;
  stop: Unsubscribe;
}

class StaticConfig implements ConfigPort {
  constructor(private readonly cfg: RuntimeConfig) {}
  get() { return this.cfg; }
  async refresh() { return this.cfg; }
  subscribe(): Unsubscribe { return () => undefined; }
}

const env = import.meta.env;

export async function createServices(defaultName = 'Sam'): Promise<AppServices> {
  if (env.VITE_FIREBASE_API_KEY && env.VITE_FIREBASE_PROJECT_ID && env.VITE_FIREBASE_APP_ID) {
    return createFirebaseServices(defaultName);
  }
  return createDemoServices(defaultName);
}

async function createFirebaseServices(defaultName: string): Promise<AppServices> {
  const { createSpeakUp } = await import('@speakup/platform-web');
  const app = await createSpeakUp({
    firebase: {
      apiKey: env.VITE_FIREBASE_API_KEY, authDomain: env.VITE_FIREBASE_AUTH_DOMAIN, projectId: env.VITE_FIREBASE_PROJECT_ID,
      appId: env.VITE_FIREBASE_APP_ID, storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET, messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID,
    },
    recaptchaSiteKey: env.VITE_RECAPTCHA_SITE_KEY,
    recaptchaEnterpriseSiteKey: env.VITE_RECAPTCHA_ENTERPRISE_SITE_KEY,
    aiBackend: env.VITE_AI_BACKEND === 'vertex' ? 'vertex' : 'google',
    aiLocation: env.VITE_AI_LOCATION || undefined,
    appCheckDebugToken: env.VITE_APPCHECK_DEBUG_TOKEN === 'true' ? true : env.VITE_APPCHECK_DEBUG_TOKEN || undefined,
    useEmulators: env.VITE_USE_EMULATORS === 'true',
    fcmVapidKey: env.VITE_FCM_VAPID_KEY || undefined,
    debug: location.search.includes('debug'),
  });
  const { uid, stop } = await app.startSpeakerSession(defaultName);
  return {
    mode: 'firebase',
    speakerUid: uid,
    identity: {
      user: () => app.auth.current(),
      onChange: (cb) => app.auth.onChange(cb),
      signInWithGoogle: () => app.auth.signInWithGoogle(),
      linkGoogle: () => app.auth.upgradeAnonymousToGoogle(),
    },
    caregiverUid: async () => app.auth.current()?.uid ?? uid,
    displayName: defaultName,
    conversation: app.conversation,
    prep: app.prep,
    phrases: app.phrases,
    profiles: app.profiles,
    invites: app.invites,
    account: app.account,
    log: app.log,
    members: app.members,
    metricsRepo: app.metricsRepo,
    care: app.care,
    agentModel: app.agentModel,
    push: app.push,
    speechOut: app.speechOut,
    saveSettings: (s, name) => app.saveSettings(uid, name ?? defaultName, s),
    deleteIdentity: () => app.auth.deleteAccount(),
    diagnostics: () => app.diagnostics() as Record<string, unknown>,
    stop,
  };
}

async function createDemoServices(defaultName: string): Promise<AppServices> {
  const clock = systemClock;
  const ids = new CryptoIds();
  const store = await createLocalStore();
  const network = new BrowserNetwork();
  const telemetry = new RingTelemetry(100, location.search.includes('debug'));
  const config = new StaticConfig({ ...DEFAULT_CONFIG });
  const inference = new DemoInference();
  const orchestrator = new HybridInferenceOrchestrator({ inference, config, network, telemetry, clock, store });

  const repos = {
    settings: new LocalSettingsRepository(store),
    profiles: new LocalProfileRepository(store),
    phrases: new LocalPhraseRepository(store),
    members: new LocalMembershipRepository(store),
    metrics: new LocalMetricsRepository(store),
    account: new LocalAccountDataRepository(store) as AccountDataRepository,
    care: new LocalCareSignalsRepository(),
  };

  let speakerUid = await store.get<string>('kv', 'deviceSpeakerUid');
  if (!speakerUid) { speakerUid = `local-${ids.id()}`; await store.set('kv', 'deviceSpeakerUid', speakerUid); }
  const uid = speakerUid;

  const promptVersion = () => config.get().promptVersion;
  const log = new UtteranceLog(store, ids);
  const metrics = new MetricsAggregator(repos.metrics, clock, () => uid, store);
  const speechIn = new WebSpeechInput(navigator.language || 'en-US');
  const speechOut = new WebSpeechOutput();
  const conversation = new ConversationController({ orchestrator, inference, speechIn, speechOut, log, metrics, config, clock });
  const profiles = new ProfileService(repos.profiles, orchestrator, promptVersion);
  const phrases = new PhraseService(repos.phrases, ids, orchestrator, promptVersion);
  const invites = new InviteService(repos.members, ids, clock);
  const account = new AccountService(repos.account, log, store, clock);
  const prep = new PrepController({
    orchestrator, bank: new StoryBank(store), metrics, clock, ids,
    profile: () => conversation.store.getSnapshot().profile,
    settings: () => conversation.store.getSnapshot().settings,
    onBankChange: (lines) => conversation.setPreparedLines(lines),
  });

  await Promise.all([orchestrator.init(), conversation.init(), prep.init()]);

  const existing = await repos.settings.get(uid);
  if (!existing) await repos.settings.save(uid, defaultName, conversation.store.getSnapshot().settings);
  const displayName = existing?.displayName || defaultName;
  const subs: Unsubscribe[] = [
    repos.settings.subscribe(uid, (v) => v && conversation.setSettings(v.settings)),
    profiles.subscribe(uid, (p) => conversation.setProfile(p)),
    phrases.subscribe(uid, (p) => conversation.setPhrases(p)),
  ];
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') void metrics.flush(); });

  let demoUser: { uid: string; isAnonymous: boolean; displayName: string; email: string } = { uid, isAnonymous: true, displayName, email: '' };
  const demoListeners = new Set<(u: typeof demoUser | null) => void>();
  const demoCaregiver = async () => {
    let cg = await store.get<string>('kv', 'deviceCaregiverUid');
    if (!cg) { cg = `local-cg-${ids.id()}`; await store.set('kv', 'deviceCaregiverUid', cg); }
    return cg;
  };
  return {
    mode: 'demo',
    speakerUid: uid,
    identity: {
      user: () => demoUser,
      onChange: (cb) => { demoListeners.add(cb); return () => demoListeners.delete(cb); },
      signInWithGoogle: async () => { demoUser = { uid: await demoCaregiver(), isAnonymous: false, displayName: 'Caregiver (demo)', email: '' }; demoListeners.forEach((l) => l(demoUser)); return demoUser; },
      linkGoogle: async () => { demoUser = { ...demoUser, isAnonymous: false, email: '' }; demoListeners.forEach((l) => l(demoUser)); return demoUser; },
    },
    caregiverUid: async () => demoUser.uid,
    displayName,
    conversation,
    prep,
    phrases,
    profiles,
    invites,
    account,
    log,
    members: repos.members,
    metricsRepo: repos.metrics,
    care: repos.care,
    agentModel: new DemoAgentModel(),
    push: { supported: async () => false, enable: async () => 'unsupported' as const },
    speechOut,
    saveSettings: async (s, name) => { conversation.setSettings(s); await repos.settings.save(uid, name ?? displayName, s); },
    deleteIdentity: async () => { await store.delete('kv', 'deviceSpeakerUid'); await store.delete('kv', 'deviceCaregiverUid'); },
    diagnostics: () => ({ ...orchestrator.diagnostics(), latency: telemetry.latencyStats(), mode: 'demo' }),
    stop: () => subs.forEach((u) => u()),
  };
}
