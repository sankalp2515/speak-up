/**
 * "Try it as Sam" (JR-05): a sample speaker so a first-time visitor or judge sees replies in a real person's
 * voice at once. It is the same profile the speed test used (hack/SPEED-TEST.md), saved through the normal,
 * versioned profile path, so it can be edited or replaced from the caregiver console like any other.
 */
import type { StyleProfile } from '@speakup/core';

export const SAMPLE_PROFILE: Omit<StyleProfile, 'version'> = {
  summary: 'Sam, 58, retired history teacher living with ALS. Married to Priya; daughter Maya visits on Sundays. Loves cricket (Lancashire) and black coffee. Dry humour; short, warm replies.',
  people: [{ name: 'Priya', relation: 'wife' }, { name: 'Maya', relation: 'daughter' }],
  interests: ['cricket', 'Lancashire', 'black coffee', 'history'],
  signaturePhrases: ['Righto.', 'Cracking.', 'Not bad, considering.'],
  tone: 'dry humour, short and warm',
};

export const SAMPLE_PHRASES: Array<{ text: string; category: string }> = [
  { text: 'Righto.', category: 'social' },
  { text: 'Can you open the window, please?', category: 'needs' },
  { text: 'Give me a minute, love.', category: 'social' },
];

/** Questions with real recorded on-device answers (also good live prompts). */
export const SAMPLE_QUESTIONS = [
  'Do you want tea or coffee?',
  'Should we watch the cricket tonight?',
  'Maya called, she wants to visit Sunday.',
  'What would you like for dinner?',
];
