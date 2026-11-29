/**
 * Ports: the only way the application layer talks to the outside world.
 * Infrastructure (packages/platform-web) implements these; tests use in-memory fakes.
 */
import type {
  DeviceAvailability, Invite, Member, MetricsDelta, Phrase, Role, RuntimeConfig, Settings, StyleProfile,
} from '../domain/types.js';

/** Minimal JSON Schema subset used for structured output on both device and cloud. */
export type JsonSchema = Record<string, unknown>;

export interface GenerateRequest {
  route: 'device' | 'cloud';
  /** Cloud model name; ignored on-device. */
  model?: string;
  system: string;
  prompt: string;
  schema?: JsonSchema;
  signal: AbortSignal;
  onToken?: (chunk: string) => void;
}

export interface GenerateResponse {
  text: string;
  /** What actually served the request, as reported by the SDK (inferenceSource). */
  source: 'device' | 'cloud';
}

export interface InferencePort {
  generate(req: GenerateRequest): Promise<GenerateResponse>;
  deviceAvailability(): Promise<DeviceAvailability>;
  /** Must be called from a user gesture the first time (Chrome requirement for model download). */
  warmUp(onProgress?: (fraction: number) => void): Promise<void>;
  /**
   * False while the on-device model is not loaded yet. A cold Gemini Nano takes ~20 s to load, far beyond the
   * per-reply device timeout, so the router skips the device until it is warm instead of timing out (and tripping
   * the breaker). Optional: adapters that cannot tell omit it and are treated as warm.
   */
  isWarm?(): boolean;
}

export interface TranscriptEvent {
  text: string;
  isFinal: boolean;
}

export interface SpeechInputPort {
  /** 'local' = on-device recognition, 'remote' = browser cloud recognition, 'none' = unsupported. */
  mode(): Promise<'local' | 'remote' | 'none'>;
  /** Starts listening; events stream until stop() or the returned controller aborts. */
  start(onEvent: (e: TranscriptEvent) => void, onError: (e: Error) => void): void;
  stop(): void;
  readonly listening: boolean;
}

export interface VoiceInfo {
  uri: string;
  name: string;
  lang: string;
  local: boolean;
}

export interface SpeechOutputPort {
  speak(text: string, opts: { voiceURI?: string; rate?: number }): Promise<void>;
  cancel(): void;
  voices(): VoiceInfo[];
}

export type Unsubscribe = () => void;

export interface SettingsRepository {
  get(uid: string): Promise<{ displayName: string; settings: Settings } | null>;
  save(uid: string, displayName: string, settings: Settings): Promise<void>;
  subscribe(uid: string, cb: (v: { displayName: string; settings: Settings } | null) => void): Unsubscribe;
}

export interface ProfileRepository {
  get(speakerUid: string): Promise<StyleProfile | null>;
  /** Writes `profile` with version = expectedVersion + 1; throws VERSION_CONFLICT on mismatch. */
  save(speakerUid: string, profile: Omit<StyleProfile, 'version'>, expectedVersion: number, actorUid: string): Promise<StyleProfile>;
  subscribe(speakerUid: string, cb: (p: StyleProfile | null) => void): Unsubscribe;
  addIntake(speakerUid: string, text: string, actorUid: string): Promise<void>;
}

export interface PhraseRepository {
  list(speakerUid: string): Promise<Phrase[]>;
  upsert(speakerUid: string, phrase: Phrase): Promise<void>;
  remove(speakerUid: string, id: string): Promise<void>;
  subscribe(speakerUid: string, cb: (phrases: Phrase[]) => void): Unsubscribe;
  addTopicPack(speakerUid: string, pack: { title: string; context: string; phrases: string[] }, actorUid: string): Promise<void>;
}

export interface MembershipRepository {
  createInvite(invite: Invite): Promise<void>;
  getInvite(code: string): Promise<Invite | null>;
  /** Atomic: create member + caregiver mirror + delete invite. */
  redeemInvite(invite: Invite, memberUid: string, memberDisplayName: string): Promise<void>;
  cancelInvite(code: string): Promise<void>;
  listMembers(speakerUid: string): Promise<Member[]>;
  removeMember(speakerUid: string, memberUid: string): Promise<void>;
  listSpeakers(caregiverUid: string): Promise<Array<{ speakerUid: string; speakerDisplayName: string; role: Role }>>;
}

/**
 * Data-subject rights (BE-22, GDPR Art. 15/17/20, India DPDP §11–12): everything the server holds about a speaker.
 * The server never holds conversation content, so the remote export is profile, phrases, packs, members and counters.
 */
export interface AccountDataRepository {
  /** Every remote document under the speaker's tree, as plain JSON (timestamps → ISO strings). */
  exportAll(speakerUid: string): Promise<Record<string, unknown>>;
  /** Deletes every remote document the speaker owns (batched, ≤ 500 writes per commit). Idempotent. */
  deleteAll(speakerUid: string): Promise<{ deleted: number }>;
}

/**
 * Safety and presence signals for the circle of care. Content-free by construction: an alert is a kind and a
 * time; presence is a boolean and a time. Never a word of the conversation.
 */
export interface CareAlert { id: string; kind: 'help'; at: number }
export interface Presence { composing: boolean; at: number }
export interface CareSignalsRepository {
  raiseAlert(speakerUid: string, kind: CareAlert['kind']): Promise<void>;
  /** Most recent alerts, newest first. */
  subscribeAlerts(speakerUid: string, cb: (alerts: CareAlert[]) => void): Unsubscribe;
  setPresence(speakerUid: string, composing: boolean): Promise<void>;
  subscribePresence(speakerUid: string, cb: (p: Presence | null) => void): Unsubscribe;
}

export interface MetricsRepository {
  /** Commutative increments (idempotent under retry ordering). */
  increment(speakerUid: string, day: string, delta: MetricsDelta): Promise<void>;
  range(speakerUid: string, fromDay: string, toDay: string): Promise<Array<{ day: string } & MetricsDelta>>;
}

/** Local, on-device key/value + append-log storage (IndexedDB in the browser). */
export interface LocalStore {
  get<T>(store: string, key: string): Promise<T | undefined>;
  set<T>(store: string, key: string, value: T): Promise<void>;
  delete(store: string, key: string): Promise<void>;
  /** Returns all values in insertion/key order. */
  all<T>(store: string): Promise<T[]>;
  clear(store: string): Promise<void>;
}

export interface ConfigPort {
  get(): RuntimeConfig;
  /** Fetch + activate; resolves even when offline (keeps cached/default values). */
  refresh(): Promise<RuntimeConfig>;
  subscribe(cb: (c: RuntimeConfig) => void): Unsubscribe;
}

export interface NetworkStatusPort {
  online(): boolean;
  subscribe(cb: (online: boolean) => void): Unsubscribe;
}

export interface Clock {
  now(): number;
  setTimeout(fn: () => void, ms: number): unknown;
  clearTimeout(handle: unknown): void;
}

export interface IdGenerator {
  id(): string;
  /** Cryptographically random string over `alphabet`. */
  random(length: number, alphabet: string): string;
}

/** Content-free telemetry. Implementations MUST NOT accept free text fields. */
export interface InferenceEvent {
  task: string;
  route: string;
  outcome: 'ok' | 'skipped' | 'failed' | 'cache';
  reason?: string;
  latencyMs?: number;
  promptVersion?: string;
  at: number;
}

export interface TelemetryPort {
  inference(e: InferenceEvent): void;
  error(code: string, context?: Record<string, string | number | boolean>): void;
}

export const systemClock: Clock = {
  now: () => Date.now(),
  setTimeout: (fn, ms) => setTimeout(fn, ms),
  clearTimeout: (h) => clearTimeout(h as ReturnType<typeof setTimeout>),
};
