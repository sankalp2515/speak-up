import { keywords, normalize } from '../../domain/text.js';
import type { Utterance } from '../../domain/types.js';

/**
 * "Your words" memory (on-device, never synced). Grounds new drafts in lines the speaker has actually said,
 * so replies sound like them, and lets the UI mark a reply that reuses their own words.
 *
 * Retrieval is deliberately simple and explainable: keyword overlap between today's question and the questions
 * the speaker answered before (strong signal), plus overlap with the answer itself (weak signal), recency as a
 * tie-break. O(n) over the local log (≤ 5,000 lines).
 */
export interface OwnLineOptions {
  limit: number;
  maxLength: number;
}
const DEFAULTS: OwnLineOptions = { limit: 3, maxLength: 90 };

export function retrieveOwnLines(
  log: ReadonlyArray<Pick<Utterance, 'text' | 'partnerTurn' | 'origin' | 'at'>>,
  partnerTurn: string,
  opts: Partial<OwnLineOptions> = {},
): string[] {
  const { limit, maxLength } = { ...DEFAULTS, ...opts };
  const want = new Set(keywords(partnerTurn));
  if (!want.size) return [];
  const scored: Array<{ text: string; score: number; at: number }> = [];
  for (const u of log) {
    const text = u.text.trim();
    if (!text || text.length > maxLength) continue;
    let score = 0;
    for (const k of keywords(u.partnerTurn ?? '')) if (want.has(k)) score += 3;
    for (const k of keywords(text)) if (want.has(k)) score += 1;
    if (u.origin === 'typed' || u.origin === 'edited') score += 0.5; // the speaker's own composition
    if (score >= 1) scored.push({ text, score, at: u.at });
  }
  scored.sort((a, b) => b.score - a.score || b.at - a.at);
  const out: string[] = [];
  const seen = new Set<string>();
  for (const s of scored) {
    const k = normalize(s.text);
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(s.text);
    if (out.length >= limit) break;
  }
  return out;
}

const tokens = (t: string) => new Set(normalize(t).split(' ').filter((w) => w.length > 1));

/** A reply counts as the speaker's own words when it closely matches a line they have said before. */
export function isOwnWords(reply: string, ownLines: readonly string[]): boolean {
  const r = tokens(reply);
  if (!r.size) return false;
  const nr = normalize(reply);
  return ownLines.some((line) => {
    const nl = normalize(line);
    if (nl === nr || (nl.length > 8 && (nr.includes(nl) || nl.includes(nr)))) return true;
    const l = tokens(line);
    let inter = 0;
    for (const w of r) if (l.has(w)) inter++;
    return inter / (r.size + l.size - inter) >= 0.6;
  });
}

/**
 * Voice check for Prepare's "tighten": a rewrite is kept only when most of its key words come from what the speaker
 * actually said, so editing improves their answer instead of replacing it. `min` is lower for "add an example".
 */
export function keepsVoice(original: string, rewrite: string, min = 0.5): boolean {
  const mine = new Set(keywords(original));
  const theirs = keywords(rewrite);
  if (!theirs.length) return false;
  return theirs.filter((w) => mine.has(w)).length / theirs.length >= min;
}
