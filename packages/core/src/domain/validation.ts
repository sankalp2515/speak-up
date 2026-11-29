/**
 * Runtime contract validators shared by UI, adapters and rules tests.
 * Mirrors firebase/firestore.rules limits; keep both in sync (tests cover the boundary values).
 * Dependency-free by design: small, explicit and fast.
 */
import { DEFAULT_SETTINGS } from './defaults.js';
import { SpeakUpError } from './errors.js';
import type { Person, Settings, StyleProfile } from './types.js';

export const LIMITS = Object.freeze({
  displayName: 60,
  profileSummary: 600,
  profileListItems: 20,
  personName: 40,
  interest: 40,
  signaturePhrase: 80,
  tone: 80,
  intake: 8000,
  phraseText: 120,
  phraseCategory: 30,
  maxPhrases: 300,
  topicPackTitle: 60,
  topicPackContext: 500,
  topicPackPhrases: 30,
  partnerTurn: 300,
  suggestion: 80,
});

export type ValidationResult<T> = { ok: true; value: T } | { ok: false; errors: string[] };

function clampInt(v: unknown, lo: number, hi: number, fallback: number): number {
  const n = typeof v === 'number' && Number.isFinite(v) ? Math.round(v) : fallback;
  return Math.min(hi, Math.max(lo, n));
}

function str(v: unknown, max: number): string {
  return typeof v === 'string' ? v.trim().slice(0, max) : '';
}

function strList(v: unknown, maxItems: number, maxLen: number): string[] {
  if (!Array.isArray(v)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of v) {
    const s = str(item, maxLen);
    const k = s.toLowerCase();
    if (s && !seen.has(k)) {
      seen.add(k);
      out.push(s);
    }
    if (out.length >= maxItems) break;
  }
  return out;
}

/** Tolerant reader: coerces unknown/partial input into valid Settings (used when reading remote docs). */
export function coerceSettings(input: unknown): Settings {
  const s = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>;
  const rate = typeof s.rate === 'number' && Number.isFinite(s.rate) ? Math.min(2, Math.max(0.5, s.rate)) : DEFAULT_SETTINGS.rate;
  return {
    suggestionsEnabled: typeof s.suggestionsEnabled === 'boolean' ? s.suggestionsEnabled : DEFAULT_SETTINGS.suggestionsEnabled,
    allowCloud: typeof s.allowCloud === 'boolean' ? s.allowCloud : DEFAULT_SETTINGS.allowCloud,
    strictLocal: typeof s.strictLocal === 'boolean' ? s.strictLocal : DEFAULT_SETTINGS.strictLocal,
    replyCount: clampInt(s.replyCount, 2, 6, DEFAULT_SETTINGS.replyCount),
    voiceURI: str(s.voiceURI, 200),
    rate,
    accessMethod: s.accessMethod === 'switch' || s.accessMethod === 'dwell' || s.accessMethod === 'head' ? s.accessMethod : 'pointer',
    scanIntervalMs: clampInt(s.scanIntervalMs, 500, 5000, DEFAULT_SETTINGS.scanIntervalMs),
  };
}

/** Tolerant reader + normalizer for profiles (from cloud model output or Firestore). */
export function coerceProfile(input: unknown, version: number): StyleProfile {
  const p = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>;
  const people: Person[] = Array.isArray(p.people)
    ? p.people
        .map((x) => {
          const o = (x && typeof x === 'object' ? x : {}) as Record<string, unknown>;
          return { name: str(o.name, LIMITS.personName), relation: str(o.relation, LIMITS.personName) };
        })
        .filter((x) => x.name)
        .slice(0, LIMITS.profileListItems)
    : [];
  return {
    version,
    summary: str(p.summary, LIMITS.profileSummary),
    people,
    interests: strList(p.interests, LIMITS.profileListItems, LIMITS.interest),
    signaturePhrases: strList(p.signaturePhrases, LIMITS.profileListItems, LIMITS.signaturePhrase),
    tone: str(p.tone, LIMITS.tone),
  };
}

/** Strict validator for writes (fail loudly instead of silently truncating user input). */
export function validatePhraseText(text: string): ValidationResult<string> {
  const t = text.trim();
  if (t.length < 1) return { ok: false, errors: ['Phrase is empty'] };
  if (t.length > LIMITS.phraseText) return { ok: false, errors: [`Phrase exceeds ${LIMITS.phraseText} characters`] };
  return { ok: true, value: t };
}

export function validateIntake(text: string): ValidationResult<string> {
  const t = text.trim();
  if (t.length < 20) return { ok: false, errors: ['Intake is too short to build a profile (min 20 characters)'] };
  if (t.length > LIMITS.intake) return { ok: false, errors: [`Intake exceeds ${LIMITS.intake} characters`] };
  return { ok: true, value: t };
}

/** Crockford base32 without I, L, O, U: unambiguous when read aloud or typed by a caregiver. */
export const INVITE_ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
export const INVITE_CODE_LENGTH = 10;
const INVITE_RE = /^[0-9A-HJKMNP-TV-Z]{10}$/;

export function normalizeInviteCode(input: string): string {
  return input.toUpperCase().replace(/[\s-]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1');
}

export function isValidInviteCode(code: string): boolean {
  return INVITE_RE.test(code);
}

export function assertValid<T>(r: ValidationResult<T>): T {
  if (!r.ok) throw new SpeakUpError('VALIDATION_FAILED', r.errors.join('; '));
  return r.value;
}
