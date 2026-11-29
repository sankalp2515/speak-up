/** Domain types. Pure data; no framework or Firebase types leak in here. */

export type Role = 'caregiver' | 'slp';
/** pointer: touch/mouse/eye tracker clicks · switch: one-switch scanning · dwell: hover to select (eye trackers, head mice) · head: webcam head pointer with dwell. */
export type AccessMethod = 'pointer' | 'switch' | 'dwell' | 'head';

/** What the speaker means; the model only finds the words (agency first). */
export type Intent = 'yes' | 'no' | 'later' | 'askBack' | 'joke' | 'feeling';
/** One-tap rewrites of a chosen reply, instead of costly editing. */
export type RefineMode = 'shorter' | 'warmer' | 'funnier' | 'detail';
/** A turn kept in memory for coherent replies. Never persisted, never synced. */
export interface ConversationTurn { who: 'partner' | 'me'; text: string; at: number }

/** Where an answer came from. `device` and `cloud` are AI; `phrasebank` and `cache` are deterministic. */
export type InferenceSource = 'device' | 'cloud' | 'phrasebank' | 'cache';
/** Routes the orchestrator can attempt, in ladder order. */
export type Route = 'device' | 'cloud' | 'phrasebank';

export type Task = 'suggestReplies' | 'expandInitials' | 'refineReply' | 'buildProfile' | 'buildTopicPack' | 'caregiverAgent';

export interface Settings {
  suggestionsEnabled: boolean;
  /** Speaker permits cloud fallback for conversation tasks. */
  allowCloud: boolean;
  /** Hard privacy mode: conversation tasks never leave the device, regardless of allowCloud. */
  strictLocal: boolean;
  replyCount: number; // 2..6
  voiceURI: string;
  rate: number; // 0.5..2
  accessMethod: AccessMethod;
  scanIntervalMs: number; // 500..5000
}

export interface Person {
  name: string;
  relation: string;
}

/** Compact, consented description of the speaker, distilled in the cloud and used on-device. */
export interface StyleProfile {
  version: number;
  summary: string; // ≤ 600 chars (token budget for on-device prefill)
  people: Person[];
  interests: string[];
  signaturePhrases: string[];
  tone: string;
  updatedBy?: string;
  updatedAt?: Date;
}

export type PhraseSource = 'manual' | 'topicPack' | 'learned';

export interface Phrase {
  id: string;
  text: string;
  category: string;
  pinned: boolean;
  source: PhraseSource;
  updatedAt?: Date;
}

export interface Suggestion {
  text: string;
  source: InferenceSource;
  /** True when the reply matches something the speaker has actually said before (on-device memory). */
  ownWords?: boolean;
}

export interface SuggestionResult {
  suggestions: Suggestion[];
  source: InferenceSource;
  latencyMs: number;
  /** Routes attempted before success, with why they were skipped/failed. Content-free. */
  attempts: Array<{ route: Route; outcome: 'ok' | 'skipped' | 'failed'; reason?: string; latencyMs?: number }>;
  promptVersion: string;
  key: string;
}

export type UtteranceOrigin = 'typed' | 'edited' | 'suggested' | 'phrase';

/** One spoken line. LOCAL ONLY: there is intentionally no remote repository for this type. */
export interface Utterance {
  id: string;
  at: number; // epoch ms
  text: string;
  origin: UtteranceOrigin;
  source?: InferenceSource;
  suggestionLatencyMs?: number;
  partnerTurn?: string;
}

export interface Invite {
  code: string;
  speakerUid: string;
  speakerDisplayName: string;
  role: Role;
  expiresAt: Date;
}

export interface Member {
  uid: string;
  role: Role;
  displayName: string;
  addedAt?: Date;
}

/** Content-free counters. Only integers; the day key is the only string. */
export interface MetricsDelta {
  turns?: number;
  shown?: number;
  accepted?: number;
  edited?: number;
  typed?: number;
  selections?: number;
  deviceCount?: number;
  cloudCount?: number;
  phrasebankCount?: number;
  cacheCount?: number;
  deviceLatencyMsSum?: number;
  cloudLatencyMsSum?: number;
  fallbackCount?: number;
}
export type MetricsKey = keyof MetricsDelta;
export const METRICS_KEYS: readonly MetricsKey[] = [
  'turns', 'shown', 'accepted', 'edited', 'typed', 'selections', 'deviceCount', 'cloudCount',
  'phrasebankCount', 'cacheCount', 'deviceLatencyMsSum', 'cloudLatencyMsSum', 'fallbackCount',
] as const;

/** Runtime configuration (Remote Config backed, with in-code defaults). */
export interface RuntimeConfig {
  suggestionsEnabled: boolean;
  cloudFallbackEnabled: boolean;
  promptVersion: string;
  replyCount: number;
  deviceTimeoutMs: number;
  cloudTimeoutMs: number;
  speculativePauseMs: number;
  cloudModel: string;
  cloudProfileModel: string;
  cloudBudgetPerMinute: number;
  cloudBudgetPerDay: number;
}

export type DeviceAvailability = 'available' | 'downloadable' | 'downloading' | 'unavailable';
