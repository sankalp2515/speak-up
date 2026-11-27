import { hashKey, normalize } from '../../domain/text.js';
import type { Phrase } from '../../domain/types.js';

export interface LearnOptions {
  /** Times a line must be spoken before it is learned. */
  minCount: number;
  /** Max learned phrases fed to the ranker. */
  limit: number;
  /** Longer lines are one-offs, not reusable phrases. */
  maxLength: number;
}

export const DEFAULT_LEARN_OPTIONS: LearnOptions = { minCount: 3, limit: 40, maxLength: 80 };

/**
 * BE-21: lines the speaker says often become phrase-bank candidates automatically.
 * Pure and local: derived from the on-device authorship log, never synced (ADR-2).
 * The most recent spelling of a line wins (so a corrected typo replaces the old one).
 * O(n) over the log (n ≤ 5,000); see bench/hotpaths.bench.ts.
 */
export function deriveLearnedPhrases(
  entries: Iterable<{ text: string; at: number }>,
  opts: LearnOptions = DEFAULT_LEARN_OPTIONS,
): Phrase[] {
  const stats = new Map<string, { count: number; text: string; last: number }>();
  for (const e of entries) {
    const text = e.text.trim();
    if (!text || text.length > opts.maxLength) continue;
    const k = normalize(text);
    if (!k) continue;
    const s = stats.get(k);
    if (s) {
      s.count += 1;
      if (e.at >= s.last) { s.last = e.at; s.text = text; }
    } else {
      stats.set(k, { count: 1, text, last: e.at });
    }
  }
  return [...stats.values()]
    .filter((s) => s.count >= opts.minCount)
    .sort((a, b) => b.count - a.count || b.last - a.last)
    .slice(0, opts.limit)
    .map((s) => ({ id: `learned-${hashKey([normalize(s.text)])}`, text: s.text, category: '', pinned: false, source: 'learned' as const }));
}
