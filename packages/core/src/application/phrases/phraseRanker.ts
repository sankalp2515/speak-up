import { initialsMatchScore, initialsMatchWords, normalize } from '../../domain/text.js';
import type { Phrase } from '../../domain/types.js';

/**
 * Deterministic fallback ranker: the last rung of the ladder, so it must never fail and must be fast.
 * Scores phrases by intent (yes/no questions → answers, feelings questions → feelings, …),
 * keyword overlap with the partner's turn, initials match, pinning and recency of use.
 */
const INTENTS: Array<{ re: RegExp; categories: string[] }> = [
  { re: /^(do|does|did|are|is|was|were|can|could|would|will|should|have|has|shall|want)\b/, categories: ['answer'] },
  { re: /\b(how are you|how do you feel|feeling|pain|hurt|tired|okay|ok)\b/, categories: ['feelings'] },
  { re: /\b(need|want|thirsty|hungry|drink|eat|water|bathroom|toilet|cold|hot|blanket)\b/, categories: ['needs', 'answer'] },
  { re: /\b(sorry|what|pardon|repeat|understand)\b/, categories: ['repair'] },
  { re: /\b(thank|thanks|love|bye|night|morning|hello|hi)\b/, categories: ['social'] },
];

export interface RankInput {
  partnerTurn: string;
  phrases: readonly Phrase[];
  initials?: string[];
  usage?: ReadonlyMap<string, number>; // normalized text → times spoken (local only)
  limit: number;
}

/**
 * Per-phrase text analysis is memoized by object identity: phrase objects are stable between turns
 * (they change only when Firestore delivers a new snapshot), so each turn costs one pass of cheap lookups.
 */
const STOP = new Set(
  'a an the is are am was were be to of and or in on at for with you your i me my it this that do does did can could would will should what how why when where who are we us our'.split(' '),
);
interface Analysis { text: string; norm: string; words: string[]; kw: string[] }
const analysis = new WeakMap<Phrase, Analysis>();
function analyse(p: Phrase): Analysis {
  let a = analysis.get(p);
  if (!a || a.text !== p.text) {
    const norm = normalize(p.text);
    const words = norm.split(' ').filter(Boolean);
    a = { text: p.text, norm, words, kw: words.filter((w) => w.length > 2 && !STOP.has(w)) };
    analysis.set(p, a);
  }
  return a;
}

export function rankPhrases({ partnerTurn, phrases, initials = [], usage, limit }: RankInput): Phrase[] {
  const turn = normalize(partnerTurn);
  const turnKw = new Set(turn.split(' ').filter((w) => w.length > 2 && !STOP.has(w)));
  const wantedCats = new Set(INTENTS.filter((i) => i.re.test(turn)).flatMap((i) => i.categories));

  const scored = phrases.map((p, idx) => {
    const a = analyse(p);
    let score = 0;
    if (wantedCats.has(p.category)) score += 3;
    for (const k of a.kw) if (turnKw.has(k)) score += 2;
    if (initials.length) score += initialsMatchWords(a.words, initials) * 6;
    if (p.pinned) score += 1.5;
    const used = usage?.get(a.norm) ?? 0;
    score += Math.min(2, Math.log2(1 + used));
    return { p, score, idx, norm: a.norm };
  });

  scored.sort((a, b) => b.score - a.score || a.idx - b.idx);
  const out: Phrase[] = [];
  const seen = new Set<string>();
  for (const { p, norm: k } of scored) {
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(p);
    if (out.length >= limit) break;
  }
  return out;
}

/** Re-orders AI suggestions so those matching the typed initials come first (stable otherwise). */
export function reorderByInitials(texts: string[], initials: string[]): string[] {
  if (!initials.length) return texts;
  return texts
    .map((t, i) => ({ t, i, s: initialsMatchScore(t, initials) }))
    .sort((a, b) => b.s - a.s || a.i - b.i)
    .map((x) => x.t);
}
