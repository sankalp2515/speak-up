/**
 * Micro-benchmarks for the code that runs on every conversation turn (`npm run bench`).
 * Budgets for these paths are asserted in test/perf-budget.test.ts, so regressions fail CI.
 */
import { bench, describe } from 'vitest';
import {
  LatestWinsScheduler, LruTtlCache, deriveLearnedPhrases, hashKey, parseSuggestionList, rankPhrases,
} from '../src/index.js';
import { log5000, modelOutput, phrases300, usage } from './fixtures.js';

describe('turn hot path', () => {
  bench('rankPhrases (300 custom + defaults, usage, initials)', () => {
    rankPhrases({ partnerTurn: 'Do you want some tea or are you in pain?', phrases: phrases300, initials: ['t', 'p'], usage, limit: 4 });
  });
  bench('parseSuggestionList (fenced JSON)', () => {
    parseSuggestionList(modelOutput, { min: 2, max: 4 });
  });
  bench('hashKey (cache key)', () => {
    hashKey(['how are you doing today', 't b g', 7, 'v2', 4]);
  });
  const cache = new LruTtlCache<string[]>(200, 3_600_000, { now: () => 0 });
  for (let i = 0; i < 200; i++) cache.set(`k${i}`, ['a']);
  bench('LruTtlCache get (hit, full cache)', () => {
    cache.get('k137');
  });
  const scheduler = new LatestWinsScheduler();
  bench('LatestWinsScheduler supersede', async () => {
    const a = scheduler.run('s', 'a', (signal) => new Promise((_, rej) => signal.addEventListener('abort', () => rej(signal.reason), { once: true })));
    const b = scheduler.run('s', 'b', async () => 1);
    await Promise.allSettled([a, b]);
  });
});

describe('background', () => {
  bench('deriveLearnedPhrases (5,000-line log)', () => {
    deriveLearnedPhrases(log5000);
  });
});
