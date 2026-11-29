import { LIMITS } from '../../domain/validation.js';
import { SpeakUpError } from '../../domain/errors.js';

/**
 * Small on-device models drift: they wrap JSON in code fences, add numbering, or return a bullet
 * list despite a schema. This parser is deliberately forgiving on *format* and strict on *content*.
 */
export function parseSuggestionList(raw: string, opts: { min: number; max: number; maxChars?: number }): string[] {
  const text = raw.trim();
  let items: unknown[] | null = null;

  // 1) JSON array (possibly fenced or with leading prose).
  const start = text.indexOf('[');
  const end = text.lastIndexOf(']');
  if (start !== -1 && end > start) {
    try {
      const parsed: unknown = JSON.parse(text.slice(start, end + 1));
      if (Array.isArray(parsed)) items = parsed;
    } catch {
      /* fall through to line parsing */
    }
  }
  // 2) Object with a list property ({"replies":[...]})
  if (!items && text.startsWith('{')) {
    try {
      const obj = JSON.parse(text) as Record<string, unknown>;
      const firstList = Object.values(obj).find(Array.isArray);
      if (firstList) items = firstList as unknown[];
    } catch {
      /* ignore */
    }
  }
  // 3) Line-based list.
  if (!items) items = text.split(/\r?\n/);

  const out: string[] = [];
  const seen = new Set<string>();
  for (const item of items) {
    const s = cleanSuggestion(typeof item === 'string' ? item : typeof item === 'object' && item ? String(Object.values(item)[0] ?? '') : '', opts.maxChars);
    if (!s) continue;
    const k = s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
    if (!k || seen.has(k)) continue;
    seen.add(k);
    out.push(s);
    if (out.length >= opts.max) break;
  }
  if (out.length < opts.min) {
    throw new SpeakUpError('INVALID_OUTPUT', `Expected ≥${opts.min} suggestions, got ${out.length}`, { retryable: true });
  }
  return out;
}

/** Parses a single sentence (initials expansion). */
export function parseSingleSentence(raw: string): string {
  const firstLine = raw.trim().split(/\r?\n/).find((l) => l.trim()) ?? '';
  let s = firstLine;
  if (s.startsWith('[') || s.startsWith('{')) {
    try {
      const v: unknown = JSON.parse(raw.trim());
      if (Array.isArray(v) && typeof v[0] === 'string') s = v[0];
      else if (v && typeof v === 'object') s = String(Object.values(v)[0] ?? '');
    } catch {
      /* use the raw line */
    }
  }
  const cleaned = cleanSuggestion(s);
  if (!cleaned) throw new SpeakUpError('INVALID_OUTPUT', 'Empty expansion', { retryable: true });
  return cleaned;
}

export function cleanSuggestion(s: string, maxChars: number = LIMITS.suggestion): string {
  let t = s
    .replace(/^```[a-z]*|```$/gi, '')
    .replace(/^\s*(?:[-*•]|\d+[.)])\s+/, '') // bullets / numbering
    .replace(/^["'“”‘’`]+|["'“”‘’`,]+$/g, '') // wrapping quotes / trailing commas
    .replace(/\*\*|__/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (t === '[' || t === ']' || t === '{' || t === '}') return '';
  if (t.length > maxChars) t = t.slice(0, maxChars).replace(/\s+\S*$/, '') + '…';
  return t;
}

/** JSON schema for N suggestions: shared by device (responseConstraint) and cloud (responseSchema). */
export function suggestionsSchema(n: number): Record<string, unknown> {
  return { type: 'array', items: { type: 'string' }, minItems: n, maxItems: n };
}

export const PROFILE_SCHEMA: Record<string, unknown> = {
  type: 'object',
  properties: {
    summary: { type: 'string' },
    people: { type: 'array', items: { type: 'object', properties: { name: { type: 'string' }, relation: { type: 'string' } }, required: ['name', 'relation'] } },
    interests: { type: 'array', items: { type: 'string' } },
    signaturePhrases: { type: 'array', items: { type: 'string' } },
    tone: { type: 'string' },
  },
  required: ['summary', 'people', 'interests', 'signaturePhrases', 'tone'],
};

export function parseJsonObject(raw: string): Record<string, unknown> {
  const start = raw.indexOf('{');
  const end = raw.lastIndexOf('}');
  if (start === -1 || end <= start) throw new SpeakUpError('INVALID_OUTPUT', 'No JSON object in output');
  try {
    return JSON.parse(raw.slice(start, end + 1)) as Record<string, unknown>;
  } catch (e) {
    throw new SpeakUpError('INVALID_OUTPUT', 'Malformed JSON object', { cause: e });
  }
}
