/**
 * Firebase bootstrap. Order matters: App Check must be initialized before any service that sends
 * requests (AI Logic requires it; Firestore enforcement is enabled in the console).
 */
import { initializeApp, type FirebaseApp, type FirebaseOptions } from 'firebase/app';
import { initializeAppCheck, ReCaptchaEnterpriseProvider, ReCaptchaV3Provider, type AppCheck } from 'firebase/app-check';
import { connectAuthEmulator, getAuth, type Auth } from 'firebase/auth';
import {
  connectFirestoreEmulator, initializeFirestore, memoryLocalCache, persistentLocalCache, persistentMultipleTabManager,
  type Firestore,
} from 'firebase/firestore';
import { getAI, GoogleAIBackend, AgentPlatformBackend, type AI } from 'firebase/ai';
import { getRemoteConfig, type RemoteConfig } from 'firebase/remote-config';

export interface SpeakUpFirebaseConfig {
  firebase: FirebaseOptions;
  /** reCAPTCHA v3 site key for App Check (production). */
  recaptchaSiteKey?: string;
  /** reCAPTCHA Enterprise site key for App Check (preferred over v3 when set). */
  recaptchaEnterpriseSiteKey?: string;
  /**
   * App Check debug token for local dev and judges: `true` to auto-generate (printed in the console,
   * then registered in Firebase console), or a pre-registered token string. Never commit real tokens.
   */
  appCheckDebugToken?: string | boolean;
  /**
   * Cloud Gemini provider behind Firebase AI Logic: 'google' = Gemini Developer API (AI Studio billing),
   * 'vertex' = Vertex AI Gemini API (Cloud Billing, so Google Cloud credits apply). Default 'google'.
   */
  aiBackend?: 'google' | 'vertex';
  /** Vertex AI location, e.g. 'global' or 'us-central1'. */
  aiLocation?: string;
  /** Connect Auth + Firestore to local emulators (development / tests). */
  useEmulators?: boolean;
}

export interface FirebaseServices {
  app: FirebaseApp;
  appCheck: AppCheck | null;
  auth: Auth;
  db: Firestore;
  ai: AI;
  remoteConfig: RemoteConfig;
}

export function initFirebase(cfg: SpeakUpFirebaseConfig): FirebaseServices {
  if (!cfg.firebase.projectId || !cfg.firebase.apiKey) {
    throw new Error('Missing Firebase config (apiKey/projectId). See .env.example.');
  }
  const app = initializeApp(cfg.firebase);

  let appCheck: AppCheck | null = null;
  if (cfg.appCheckDebugToken) {
    (globalThis as unknown as { FIREBASE_APPCHECK_DEBUG_TOKEN?: string | boolean }).FIREBASE_APPCHECK_DEBUG_TOKEN = cfg.appCheckDebugToken;
  }
  if (cfg.recaptchaEnterpriseSiteKey || cfg.recaptchaSiteKey || cfg.appCheckDebugToken) {
    appCheck = initializeAppCheck(app, {
      provider: cfg.recaptchaEnterpriseSiteKey
        ? new ReCaptchaEnterpriseProvider(cfg.recaptchaEnterpriseSiteKey)
        : new ReCaptchaV3Provider(cfg.recaptchaSiteKey ?? 'debug-only'),
      isTokenAutoRefreshEnabled: true,
    });
  }

  let db: Firestore;
  try {
    // Offline-first: IndexedDB-backed cache shared across tabs.
    db = initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) });
  } catch {
    // Private browsing / blocked storage: degrade to memory cache rather than failing the app.
    db = initializeFirestore(app, { localCache: memoryLocalCache() });
  }
  const auth = getAuth(app);
  // Limited-use App Check tokens give replay protection on the (rare, costly) cloud AI calls.
  const backend = cfg.aiBackend === 'vertex' ? new AgentPlatformBackend(cfg.aiLocation ?? 'global') : new GoogleAIBackend();
  const ai = getAI(app, { backend, useLimitedUseAppCheckTokens: true });
  const remoteConfig = getRemoteConfig(app);

  if (cfg.useEmulators) {
    connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
    connectFirestoreEmulator(db, '127.0.0.1', 8080);
  }
  return { app, appCheck, auth, db, ai, remoteConfig };
}
