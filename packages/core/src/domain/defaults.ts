import type { Intent, Phrase, PrepScenario, RuntimeConfig, Settings, StyleProfile } from './types.js';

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

/**
 * Offline answers for each intent: when no model can draft, a chosen intent still gets replies that carry it
 * (the speaker's meaning is never lost to a fallback).
 */
export const INTENT_PHRASES: Readonly<Record<Intent, readonly string[]>> = Object.freeze({
  yes: ['Yes.', 'Yes, please.', 'Definitely.', 'Go on then.', 'Sounds good.', 'Of course.'],
  no: ['No.', 'No, thank you.', 'Not for me.', "I'd rather not.", 'Not today.', 'No way.'],
  later: ['Not now, later.', 'Maybe later.', 'Give me a minute.', 'Can we do it tomorrow?', 'After this.', 'Ask me again soon.'],
  askBack: ['What about you?', 'How was your day?', 'What do you think?', 'Why do you ask?', 'And you?', 'Tell me more.'],
  joke: ['Very funny.', 'You wish.', "I'll think about it. No.", 'Only if you sing.', 'Nice try.', 'Is that a promise?'],
  feeling: ["I'm fine, thanks.", "I'm tired.", "I'm happy.", "I'm a bit low today.", "I'm worried.", "I'm in pain."],
});

/**
 * Built-in Prepare situations. The first ones are the speaker's own hardest moments (where typing speed hurts most);
 * the rest serve anyone getting ready for a conversation that matters. Prepared answers then surface in Talk.
 */
export const PREP_SCENARIOS: readonly PrepScenario[] = Object.freeze([
  {
    id: 'clinic', title: 'Clinic appointment', who: 'Doctor', builtIn: true, targetWords: [5, 40],
    context: 'A check-up with the neurologist or ALS clinic team.',
    questions: ['How have you been since your last visit?', 'How is your breathing, especially at night?', 'Any trouble swallowing or choking on drinks?', 'How are you sleeping?', 'What would you like to ask us today?'],
  },
  {
    id: 'family', title: 'Family visit', who: 'Family', builtIn: true, targetWords: [3, 30],
    context: 'Family or friends coming round for the afternoon.',
    questions: ['How are you feeling today?', 'What have you been up to this week?', 'Do you need anything while we are here?', 'What shall we do this afternoon?', 'Anything you want to tell us?'],
  },
  {
    id: 'new-person', title: 'Meeting someone new', who: 'Someone new', builtIn: true, targetWords: [5, 40],
    context: 'Getting to know a new carer, neighbour or colleague.',
    questions: ['Tell me a bit about yourself.', 'What do you like to do in your free time?', 'How would you like me to talk with you?', 'What should I know to help you best?'],
  },
  {
    id: 'standup', title: 'Team meeting update', who: 'Colleague', builtIn: true, targetWords: [20, 70],
    context: 'A short update in a team meeting.',
    questions: ['What did you work on since last time?', 'What are you working on next?', 'Is anything blocking you?', 'Is there anything you need from the team?'],
  },
  {
    id: 'interview', title: 'Job interview', who: 'Interviewer', builtIn: true, targetWords: [40, 140],
    context: 'A job interview with behavioural questions.',
    questions: ['Tell me about yourself.', 'Tell me about a time you solved a difficult problem.', 'Tell me about a time you disagreed with someone at work.', 'Why do you want this role?', 'What questions do you have for us?'],
  },
  {
    id: 'hard-talk', title: 'A difficult conversation', who: 'Someone close', builtIn: true, targetWords: [10, 80],
    context: 'Saying something important that is hard to say.',
    questions: ['What is on your mind?', 'How does that make you feel?', 'What would you like to happen?', 'What do you need from me?'],
  },
]);
