import type { Phrase, RuntimeConfig, Settings, StyleProfile } from './types.js';

export const DEFAULT_SETTINGS: Readonly<Settings> = Object.freeze({
  suggestionsEnabled: true,
  allowCloud: true,
  strictLocal: false,
  replyCount: 4,
  voiceURI: '',
  rate: 1,
  accessMethod: 'pointer',
  scanIntervalMs: 1200,
});

/** Mirrors firebase/remoteconfig.template.json (a test asserts they stay in sync). */
export const DEFAULT_CONFIG: Readonly<RuntimeConfig> = Object.freeze({
  suggestionsEnabled: true,
  cloudFallbackEnabled: true,
  promptVersion: 'v1',
  replyCount: 4,
  deviceTimeoutMs: 4500,
  cloudTimeoutMs: 6000,
  speculativePauseMs: 600,
  cloudModel: 'gemini-3.5-flash-lite',
  cloudProfileModel: 'gemini-3.8-flash',
  cloudBudgetPerMinute: 10,
  cloudBudgetPerDay: 200,
});

export const EMPTY_PROFILE: Readonly<StyleProfile> = Object.freeze({
  version: 0,
  summary: '',
  people: [],
  interests: [],
  signaturePhrases: [],
  tone: '',
});

/** Built-in phrase bank so the deterministic fallback works with zero user data. */
export const DEFAULT_PHRASES: readonly Phrase[] = Object.freeze(
  (
    [
      ['Yes.', 'answer'], ['No.', 'answer'], ['Maybe.', 'answer'], ["I don't know.", 'answer'],
      ['Yes, please.', 'answer'], ['No, thank you.', 'answer'],
      ['Thank you.', 'social'], ['I love you.', 'social'], ['Give me a moment, please.', 'social'],
      ['Please wait, I am typing.', 'social'], ['That is funny.', 'social'],
      ["I'm fine, thanks.", 'feelings'], ["I'm tired.", 'feelings'], ["I'm in pain.", 'feelings'],
      ["I'm happy.", 'feelings'], ["I'm worried.", 'feelings'],
      ['I need help.', 'needs'], ['I need the bathroom.', 'needs'], ["I'm thirsty.", 'needs'],
      ["I'm hungry.", 'needs'], ["I'm cold.", 'needs'], ["I'm hot.", 'needs'],
      ['Please call the nurse.', 'needs'], ['Can you repeat that?', 'repair'],
      ['Please speak slowly.', 'repair'], ['That is not what I meant.', 'repair'],
    ] as const
  ).map(([text, category], i) => ({ id: `default-${i}`, text, category, pinned: false, source: 'manual' as const })),
);
