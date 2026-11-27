import { DEFAULT_PHRASES, type Phrase } from '../src/index.js';

/** Worst-case-ish inputs at the product's caps (LIMITS.maxPhrases = 300, MAX_UTTERANCES = 5,000). */
export const phrases300: Phrase[] = [
  ...DEFAULT_PHRASES,
  ...Array.from({ length: 300 }, (_, i) => ({
    id: `p${i}`, text: `Custom phrase number ${i} about ${['tea', 'cricket', 'pain', 'family', 'music'][i % 5]}`,
    category: ['answer', 'feelings', 'needs', 'social', ''][i % 5]!, pinned: i % 17 === 0, source: 'manual' as const,
  })),
];
export const usage = new Map(phrases300.slice(0, 120).map((p, i) => [p.text.toLowerCase(), i % 9]));
export const log5000 = Array.from({ length: 5000 }, (_, i) => ({ text: `Line ${i % 700} for the bench`, at: i }));
export const modelOutput = '```json\n["Coffee, please.", "Tea, thanks.", "Nothing for now.", "Surprise me!"]\n```';
