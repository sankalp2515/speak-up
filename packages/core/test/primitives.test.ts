import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  CircuitBreaker, CloudBudget, DEFAULT_CONFIG, DEFAULT_PHRASES, LruTtlCache, coerceProfile, coerceSettings,
  extractCompletedStrings, getPrompts, initialsMatchScore, isValidInviteCode, normalize, normalizeInviteCode,
  parseInitials, parseSingleSentence, parseSuggestionList, rankPhrases, renderProfile, validateIntake, validatePhraseText,
} from '../src/index.js';
import { FakeClock, profile } from './fakes.js';

describe('outputParser', () => {
  it('parses plain, fenced and prose-wrapped JSON arrays', () => {
    expect(parseSuggestionList('["A.","B."]', { min: 2, max: 4 })).toEqual(['A.', 'B.']);
    expect(parseSuggestionList('```json\n["A.", "B.", "C."]\n```', { min: 2, max: 4 })).toEqual(['A.', 'B.', 'C.']);
    expect(parseSuggestionList('Sure! ["One", "Two"] hope that helps', { min: 2, max: 4 })).toEqual(['One', 'Two']);
  });
  it('parses bullet / numbered lists and objects with a list', () => {
    expect(parseSuggestionList('1. Yes please\n2) No thanks\n- Maybe', { min: 2, max: 4 })).toEqual(['Yes please', 'No thanks', 'Maybe']);
    expect(parseSuggestionList('{"replies":["a","b"]}', { min: 2, max: 4 })).toEqual(['a', 'b']);
  });
  it('de-duplicates (case/punctuation-insensitive), caps count and length', () => {
    expect(parseSuggestionList('["Yes!","yes","No","Maybe","Later","Never"]', { min: 2, max: 3 })).toEqual(['Yes!', 'No', 'Maybe']);
    const long = 'word '.repeat(40);
    expect(parseSuggestionList(`["${long}","ok"]`, { min: 2, max: 4 })[0]!.length).toBeLessThanOrEqual(81);
  });
  it('throws INVALID_OUTPUT when too few items', () => {
    expect(() => parseSuggestionList('[]', { min: 2, max: 4 })).toThrow(/Expected/);
  });
  it('parseSingleSentence handles arrays and raw text', () => {
    expect(parseSingleSentence('["Tired, but good."]')).toBe('Tired, but good.');
    expect(parseSingleSentence('"No, just tired."\n')).toBe('No, just tired.');
  });
  it('extractCompletedStrings only returns closed strings', () => {
    expect(extractCompletedStrings('["Hello", "Wor')).toEqual(['Hello']);
    expect(extractCompletedStrings('["a\\"b"]')).toEqual(['a"b']);
  });
});

describe('text utils', () => {
  it('normalize strips case, accents, punctuation', () => {
    expect(normalize('  Café, PLEASE!! ')).toBe('cafe please');
  });
  it('parseInitials accepts spaced, dotted and joined forms', () => {
    expect(parseInitials('t b n g')).toEqual(['t', 'b', 'n', 'g']);
    expect(parseInitials('TBNG')).toEqual(['t', 'b', 'n', 'g']);
    expect(parseInitials('t.b.n.g')).toEqual(['t', 'b', 'n', 'g']);
    expect(parseInitials('')).toEqual([]);
  });
  it('initialsMatchScore measures in-order first-letter coverage', () => {
    expect(initialsMatchScore('Tired but not gone', ['t', 'b', 'n', 'g'])).toBe(1);
    expect(initialsMatchScore('Hello there', ['t', 'b'])).toBe(0.5);
  });
});

describe('phraseRanker', () => {
  it('answers yes/no questions with answer phrases', () => {
    const top = rankPhrases({ partnerTurn: 'Do you want some water?', phrases: DEFAULT_PHRASES, limit: 3 });
    expect(top.every((p) => p.category === 'answer' || p.category === 'needs')).toBe(true);
  });
  it('feelings questions surface feelings', () => {
    const top = rankPhrases({ partnerTurn: 'How are you feeling?', phrases: DEFAULT_PHRASES, limit: 3 });
    expect(top.some((p) => p.category === 'feelings')).toBe(true);
  });
  it('initials dominate when present; never returns duplicates', () => {
    const top = rankPhrases({ partnerTurn: '', phrases: [...DEFAULT_PHRASES, ...DEFAULT_PHRASES], initials: ['i', 'n', 't', 'b'], limit: 4 });
    expect(top[0]!.text).toBe('I need the bathroom.');
    expect(new Set(top.map((p) => p.text)).size).toBe(top.length);
  });
  it('works with an empty turn and empty list', () => {
    expect(rankPhrases({ partnerTurn: '', phrases: [], limit: 4 })).toEqual([]);
  });
});

describe('LruTtlCache', () => {
  it('evicts least-recently-used and expires by TTL', () => {
    const clock = new FakeClock();
    const c = new LruTtlCache<number>(2, 1000, clock);
    c.set('a', 1); c.set('b', 2); c.get('a'); c.set('c', 3);
    expect(c.get('b')).toBeUndefined();
    expect(c.get('a')).toBe(1);
    clock.advance(1001);
    expect(c.get('a')).toBeUndefined();
  });
});

describe('CircuitBreaker', () => {
  it('closed → open → half-open (single probe) → closed', () => {
    const clock = new FakeClock();
    const b = new CircuitBreaker(clock, 2, 1000);
    b.failure(); b.failure();
    expect(b.allow()).toBe(false);
    clock.advance(1000);
    expect(b.allow()).toBe(true); // probe
    expect(b.allow()).toBe(false); // only one probe
    b.success();
    expect(b.current()).toBe('closed');
  });
  it('failed probe re-opens', () => {
    const clock = new FakeClock();
    const b = new CircuitBreaker(clock, 1, 1000);
    b.failure(); clock.advance(1000); b.allow(); b.failure();
    expect(b.current()).toBe('open');
  });
});

describe('CloudBudget', () => {
  it('enforces per-minute burst, refills over time, and a daily cap', () => {
    const clock = new FakeClock();
    const b = new CloudBudget(clock, 2, 3);
    expect([b.take(), b.take(), b.take()]).toEqual([true, true, false]);
    clock.advance(30_000);
    expect(b.take()).toBe(true);
    clock.advance(60_000);
    expect(b.take()).toBe(false); // daily cap of 3 reached
  });
});

describe('validation', () => {
  it('coerceSettings clamps and defaults untrusted input', () => {
    const s = coerceSettings({ replyCount: 99, rate: 9, accessMethod: 'hack', strictLocal: 'yes' });
    expect(s).toMatchObject({ replyCount: 6, rate: 2, accessMethod: 'pointer', strictLocal: false });
  });
  it('coerceProfile enforces caps and drops empties/dupes', () => {
    const p = coerceProfile({ summary: 'x'.repeat(900), interests: ['Cricket', 'cricket', '', 5], people: [{ name: 'Priya', relation: 'wife' }, {}] }, 2);
    expect(p.summary).toHaveLength(600);
    expect(p.interests).toEqual(['Cricket']);
    expect(p.people).toEqual([{ name: 'Priya', relation: 'wife' }]);
    expect(p.version).toBe(2);
  });
  it('phrase and intake validators', () => {
    expect(validatePhraseText('  ').ok).toBe(false);
    expect(validatePhraseText('x'.repeat(121)).ok).toBe(false);
    expect(validateIntake('too short').ok).toBe(false);
  });
  it('invite codes: Crockford alphabet, normalization of look-alikes', () => {
    expect(isValidInviteCode('ABCDE12345')).toBe(true);
    expect(isValidInviteCode('ABCDEI2345')).toBe(false);
    expect(normalizeInviteCode('abcde-o2345')).toBe('ABCDE02345');
  });
});

describe('prompts', () => {
  it('profile rendering stays within the on-device token budget', () => {
    const big = profile({
      summary: 's'.repeat(600),
      people: Array.from({ length: 20 }, (_, i) => ({ name: `Name${i}`, relation: 'friend' })),
      interests: Array.from({ length: 20 }, (_, i) => `interest${i}`),
      signaturePhrases: Array.from({ length: 20 }, (_, i) => `phrase ${i}`),
      tone: 'dry',
    });
    expect(renderProfile(big).length).toBeLessThan(1100);
  });
  it('unknown version falls back to v1; partner turn is truncated', () => {
    const { version, t } = getPrompts('v999');
    expect(version).toBe('v1');
    const built = t.suggest({ partnerTurn: 'x '.repeat(400), profile: profile(), replyCount: 4 });
    expect(built.prompt.length).toBeLessThan(420);
    expect(built.prompt).toContain('exactly 4');
  });
});

describe('Remote Config template ↔ DEFAULT_CONFIG', () => {
  it('stay in sync', () => {
    const tpl = JSON.parse(readFileSync(new URL('../../../firebase/remoteconfig.template.json', import.meta.url), 'utf8')) as {
      parameters: Record<string, { defaultValue: { value: string } }>;
    };
    const v = (k: string) => tpl.parameters[k]!.defaultValue.value;
    expect(v('suggestions_enabled')).toBe(String(DEFAULT_CONFIG.suggestionsEnabled));
    expect(v('cloud_fallback_enabled')).toBe(String(DEFAULT_CONFIG.cloudFallbackEnabled));
    expect(v('prompt_version')).toBe(DEFAULT_CONFIG.promptVersion);
    expect(Number(v('reply_count'))).toBe(DEFAULT_CONFIG.replyCount);
    expect(Number(v('device_timeout_ms'))).toBe(DEFAULT_CONFIG.deviceTimeoutMs);
    expect(Number(v('cloud_timeout_ms'))).toBe(DEFAULT_CONFIG.cloudTimeoutMs);
    expect(Number(v('speculative_pause_ms'))).toBe(DEFAULT_CONFIG.speculativePauseMs);
    expect(v('cloud_model')).toBe(DEFAULT_CONFIG.cloudModel);
    expect(v('cloud_profile_model')).toBe(DEFAULT_CONFIG.cloudProfileModel);
    expect(Number(v('cloud_budget_per_minute'))).toBe(DEFAULT_CONFIG.cloudBudgetPerMinute);
    expect(Number(v('cloud_budget_per_day'))).toBe(DEFAULT_CONFIG.cloudBudgetPerDay);
  });
});
