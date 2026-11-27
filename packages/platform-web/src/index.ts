// @speakup/platform-web — infrastructure adapters + composition root for the browser.
export { createSpeakUp, type SpeakUpApp, type SpeakUpAppConfig } from './composition.js';
export { initFirebase, type FirebaseServices, type SpeakUpFirebaseConfig } from './firebase/app.js';
export { AiLogicInference } from './firebase/aiLogicInference.js';
export { AuthService, type AuthUser } from './firebase/auth.js';
export { RemoteConfigAdapter } from './firebase/remoteConfig.js';
export {
  FirestoreAccountDataRepository, FirestoreMembershipRepository, FirestoreMetricsRepository, FirestorePhraseRepository, FirestoreProfileRepository,
  FirestoreSettingsRepository,
} from './firebase/repositories.js';
export { WebSpeechInput, WebSpeechOutput } from './speech/webSpeech.js';
export { IndexedDbStore, MemoryStore, createLocalStore } from './storage/indexedDbStore.js';
export { BrowserNetwork, CryptoIds, RingTelemetry } from './browser.js';
