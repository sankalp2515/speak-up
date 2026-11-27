/**
 * Performance budgets (generous, CI-noise tolerant). The model takes ~2 s; everything we add
 * around it must stay in the noise. Detailed numbers: `npm run bench`.
 */
import { describe, expect, it } from 'vitest';
import { deriveLearnedPhrases, LruTtlCache, parseSuggestionList, rankPhrases } from '../src/index.js';
import { log5000, modelOutput, phrases300, usage } from '../bench/fixtures.js';

function msPerOp(fn: () => void, iterations: number): number {
  for (let i = 0; i < Math.min(50, iterations); i++) fn(); // warm the JIT
  const start = performance.now();
  for (let i = 0; i < iterations; i++) fn();
  return (performance.now() - start) / iterations;
}

describe('performance budgets', () => {
  it('phrase-bank fallback ranks the max phrase bank in < 2 ms', () => {
    const ms = msPerOp(() => rankPhrases({ partnerTurn: 'Do you want tea?', phrases: phrases300, initials: ['t'], usage, limit: 4 }), 200);
    expect(ms).toBeLessThan(2);
  });
  it('output validation parses a model reply in < 0.2 ms', () => {
    expect(msPerOp(() => parseSuggestionList(modelOutput, { min: 2, max: 4 }), 2000)).toBeLessThan(0.2);
  });
  it('cache hit costs < 0.05 ms', () => {
    const c = new LruTtlCache<string[]>(200, 60_000, { now: () => 0 });
    for (let i = 0; i < 200; i++) c.set(`k${i}`, ['x']);
    expect(msPerOp(() => c.get('k100'), 5000)).toBeLessThan(0.05);
  });
  it('learned phrases over a full 5,000-line log in < 25 ms', () => {
    expect(msPerOp(() => deriveLearnedPhrases(log5000), 20)).toBeLessThan(25);
  });
});
