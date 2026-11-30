/** Text utilities shared by cache keys, ranking and validation. Pure and deterministic. */

/** Lowercase, strip punctuation, collapse whitespace. Used for cache keys and matching. */
export function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^\p{L}\p{N}\s']/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function truncate(text: string, max: number): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  const lastSpace = cut.lastIndexOf(' ');
  return (lastSpace > max * 0.6 ? cut.slice(0, lastSpace) : cut).trimEnd() + '…';
}

/** Parses "t b n g" / "tbng" / "T.B.N.G" into ['t','b','n','g']. */
export function parseInitials(input: string): string[] {
  const cleaned = input.toLowerCase().replace(/[^a-z\s]/g, ' ').trim();
  if (!cleaned) return [];
  const parts = cleaned.split(/\s+/);
  if (parts.length === 1 && parts[0]!.length > 1 && parts[0]!.length <= 8) return parts[0]!.split('');
  return parts.map((p) => p[0]!).slice(0, 12);
}

/** Fraction (0..1) of initials matched, in order, by the first letters of words in `text`. */
export function initialsMatchScore(text: string, initials: string[]): number {
  if (initials.length === 0) return 0;
  return initialsMatchWords(normalize(text).split(' ').filter(Boolean), initials);
}

/** Same as initialsMatchScore for pre-normalized words (lets hot paths memoize normalization). */
export function initialsMatchWords(words: readonly string[], initials: string[]): number {
  if (initials.length === 0) return 0;
  let i = 0;
  for (const w of words) {
    if (i < initials.length && w[0] === initials[i]) i++;
  }
  return i / initials.length;
}

const STOPWORDS = new Set(
  'a an the is are am was were be to of and or in on at for with you your i me my it this that do does did can could would will should what how why when where who are we us our'.split(' '),
);

export function keywords(text: string): string[] {
  return normalize(text)
    .split(' ')
    .filter((w) => w.length > 2 && !STOPWORDS.has(w));
}

/** FNV-1a 32-bit hash → base36. Stable, fast, non-cryptographic (cache keys only). */
export function hashKey(parts: ReadonlyArray<string | number | undefined>): string {
  let h = 0x811c9dc5;
  const s = parts.map((p) => (p === undefined ? '' : String(p))).join('␟');
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(36);
}

export function dayKey(epochMs: number): string {
  const d = new Date(epochMs);
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}

/** Light English stemmer for matching meaning across word forms ("calmly" ~ "calm", "fixed" ~ "fix"). */
export function stem(word: string): string {
  for (const suf of ['ingly', 'edly', 'ing', 'ly', 'ed', 'es', 's']) {
    if (word.length - suf.length >= 3 && word.endsWith(suf)) return word.slice(0, -suf.length);
  }
  return word;
}

/** Key words reduced to stems, for loose "did this idea come up" checks. */
export const keyStems = (text: string): string[] => keywords(text).map(stem);
